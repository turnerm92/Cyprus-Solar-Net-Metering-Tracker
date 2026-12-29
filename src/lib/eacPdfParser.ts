import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedMeterRegister {
  kwh?: number;
  prevReading?: number;
  currReading?: number;
}

export interface ParsedEacPdfBill {
  fileName: string;
  pageCount: number;
  rawText: string;
  lines: string[];
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  importKwh?: number;
  exportKwh?: number;
  meterImportPrev?: number;
  meterImportCurr?: number;
  meterExportPrev?: number;
  meterExportCurr?: number;
  fuelAdjustmentRate?: number; // EUR/kWh
  vatRate?: number; // decimal e.g. 0.05
  actualBillPaidEur?: number;
  energyRate?: number; // EUR/kWh if found
  networkRate?: number; // EUR/kWh if found
  bankedCreditsHintKwh?: number;
  parsedFields: string[];
  warnings: string[];
  confidence: 'high' | 'partial' | 'low';
  isLikelyScanned: boolean;
}

/**
 * Parses numbers in either European (1.234,56 / 0,099308) or English (1,234.56 / 0.099308) format.
 */
export function parseLocalizedNumber(token: string): number | null {
  const cleaned = token
    .replace(/[€£$\s\u00A0]/g, '')
    .replace(/−/g, '-')
    .trim();
  if (!cleaned || !/^-?\d[\d.,]*$/.test(cleaned)) return null;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  let normalized = cleaned;
  if (hasComma && hasDot) {
    // Whichever separator appears last is the decimal separator
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    // Single comma with 1-6 decimal digits (not a 3-digit thousands group like 1,250)
    // Wait: on EAC bills, 1,250 could be thousands OR 1,250 kWh!
    // Heuristic: if parts.length > 2, commas are thousands separators.
    // If parts.length === 2: if digits after comma === 3 AND integer part !== '0' and <= 3 digits and not a rate, treat as thousands only when clearly integer,
    // EXCEPT rates like 0,099308 (6 digits) or 0,178 (3 digits starting with 0) are decimals.
    if (parts.length > 2) {
      normalized = cleaned.replace(/,/g, '');
    } else if (parts[1].length === 3 && parts[0] !== '0' && parts[0] !== '-0') {
      // Ambiguous like 1,250 — treat as thousands separator (1250) unless preceded by 0,
      normalized = cleaned.replace(/,/g, '');
    } else {
      normalized = cleaned.replace(',', '.');
    }
  } else if (hasDot) {
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function toIsoDate(day: number, month: number, year: number): string | null {
  const fullYear = year < 100 ? 2000 + year : year;
  if (fullYear < 2010 || fullYear > 2050 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(Date.UTC(fullYear, month - 1, day));
  if (
    d.getUTCFullYear() !== fullYear ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return `${fullYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysDiffIso(startIso: string, endIso: string): number {
  const s = Date.parse(`${startIso}T00:00:00Z`);
  const e = Date.parse(`${endIso}T00:00:00Z`);
  return Math.round((e - s) / (1000 * 60 * 60 * 24));
}

function findDateRangesInText(text: string): Array<{ startDate: string; endDate: string; days: number }> {
  const ranges: Array<{ startDate: string; endDate: string; days: number }> = [];

  // DD/MM/YYYY - DD/MM/YYYY (or . or -) with optional "to" / "έως" / "μέχρι"
  const dmyRangeRegex =
    /(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\s*(?:-|–|—|to|έως|εως|μέχρι|μεχρι)\s*(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/gi;
  let match: RegExpExecArray | null;
  while ((match = dmyRangeRegex.exec(text)) !== null) {
    const startDate = toIsoDate(Number(match[1]), Number(match[2]), Number(match[3]));
    const endDate = toIsoDate(Number(match[4]), Number(match[5]), Number(match[6]));
    if (startDate && endDate) {
      const days = daysDiffIso(startDate, endDate);
      if (days >= 10 && days <= 130) {
        ranges.push({ startDate, endDate, days });
      }
    }
  }

  // ISO YYYY-MM-DD - YYYY-MM-DD
  const isoRangeRegex =
    /(\d{4})-(\d{2})-(\d{2})\s*(?:-|–|—|to)\s*(\d{4})-(\d{2})-(\d{2})/gi;
  while ((match = isoRangeRegex.exec(text)) !== null) {
    const startDate = toIsoDate(Number(match[3]), Number(match[2]), Number(match[1]));
    const endDate = toIsoDate(Number(match[6]), Number(match[5]), Number(match[4]));
    if (startDate && endDate) {
      const days = daysDiffIso(startDate, endDate);
      if (days >= 10 && days <= 130) {
        ranges.push({ startDate, endDate, days });
      }
    }
  }

  return ranges;
}

function extractBillingPeriod(lines: string[], rawText: string): { startDate?: string; endDate?: string } {
  const periodKeywordRegex =
    /analysis\s+for\s+the\s+period|billing\s+period|consumption\s+period|period|περίοδος|περιοδος|ανάλυση\s+για\s+την\s+περίοδο|αναλυση\s+για\s+την\s+περιοδο/i;

  // Priority 1: line with period keyword (or combined with next line)
  for (let i = 0; i < lines.length; i++) {
    if (periodKeywordRegex.test(lines[i])) {
      const windowText = `${lines[i]} ${lines[i + 1] ?? ''}`;
      const found = findDateRangesInText(windowText);
      if (found.length > 0) {
        return { startDate: found[0].startDate, endDate: found[0].endDate };
      }
    }
  }

  // Priority 2: any plausible bi-monthly / monthly date range anywhere in bill
  const allRanges = findDateRangesInText(rawText);
  if (allRanges.length > 0) {
    // Prefer ~50-70 day bi-monthly ranges typical of EAC domestic bills
    const bimonthly = allRanges.find((r) => r.days >= 45 && r.days <= 75);
    const chosen = bimonthly ?? allRanges[0];
    return { startDate: chosen.startDate, endDate: chosen.endDate };
  }

  return {};
}

/**
 * Extracts numeric candidates from a meter reading line, stripping out register codes (1.8.0, 2.8.0),
 * dates, percentages, and 8+ digit meter serial numbers.
 */
function extractMeterLineNumbers(line: string): number[] {
  const stripped = line
    // Strip OBIS codes like 1.8.0, 2.8.0, 1.8.1
    .replace(/\b[12]\.8\.\d\b/g, ' ')
    // Strip dates
    .replace(/\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b/g, ' ')
    // Strip percentages like 100% or 100 %
    .replace(/\b\d+(?:[.,]\d+)?\s*%/g, ' ')
    // Strip tariff codes like "Tariff 01", "T01", "01 IMP"
    .replace(/\b(?:tariff|διατίμηση|διατιμηση)\s*0?\d\b/gi, ' ')
    .replace(/\b01(?=\s*(?:IMP|EXP|ΕΙΣ|ΕΞ))/gi, ' ')
    // Strip very long meter serial numbers (8+ continuous digits)
    .replace(/\b\d{8,}\b/g, ' ');

  const rawTokens = stripped.match(/\d[\d.,]*/g) ?? [];
  const nums: number[] = [];
  for (const tok of rawTokens) {
    // Skip leading-zero 2-digit tariff codes like "01", "02"
    if (/^0\d$/.test(tok)) continue;
    const val = parseLocalizedNumber(tok);
    if (val !== null && val >= 0 && val < 10_000_000) {
      nums.push(val);
    }
  }
  return nums;
}

function extractMeterRegister(
  lines: string[],
  kind: 'import' | 'export',
): ParsedMeterRegister {
  const pattern =
    kind === 'import'
      ? /\b(?:IMP|IMPORT|1\.8\.0)\b|εισαγωγ[ήη]|ΕΙΣΑΓΩΓ[ΗΉ]/i
      : /\b(?:EXP|EXPORT|2\.8\.0)\b|εξαγωγ[ήη]|ΕΞΑΓΩΓ[ΗΉ]/i;

  const oppositePattern =
    kind === 'import'
      ? /\b(?:EXP|EXPORT|2\.8\.0)\b|εξαγωγ[ήη]|ΕΞΑΓΩΓ[ΗΉ]/i
      : /\b(?:IMP|IMPORT|1\.8\.0)\b|εισαγωγ[ήη]|ΕΙΣΑΓΩΓ[ΗΉ]/i;

  // Exclude summary/explanatory prose lines that happen to mention import/export
  const candidates: Array<{ score: number; result: ParsedMeterRegister }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!pattern.test(line)) continue;
    // Skip lines that contain BOTH import and export headers (e.g. table titles or prose explanations)
    if (oppositePattern.test(line) && !/\d/.test(line)) continue;

    // If both appear on same line with numbers, slice only the relevant segment
    let segment = line;
    if (oppositePattern.test(line)) {
      const mSelf = pattern.exec(line);
      const mOpp = oppositePattern.exec(line);
      if (mSelf && mOpp) {
        if (mSelf.index < mOpp.index) {
          segment = line.slice(mSelf.index, mOpp.index);
        } else {
          segment = line.slice(mSelf.index);
        }
      }
    }

    let nums = extractMeterLineNumbers(segment);
    // Sometimes the numbers wrap onto the immediate next line
    if (nums.length === 0 && i + 1 < lines.length && !oppositePattern.test(lines[i + 1])) {
      nums = extractMeterLineNumbers(lines[i + 1]);
    }

    if (nums.length === 0) continue;

    // Check for triplet (Present, Previous, Consumption) or (Previous, Present, Consumption)
    if (nums.length >= 3) {
      let matchedTriplet: ParsedMeterRegister | null = null;
      for (let a = 0; a < nums.length; a++) {
        for (let b = 0; b < nums.length; b++) {
          if (a === b) continue;
          for (let c = 0; c < nums.length; c++) {
            if (c === a || c === b) continue;
            // Case: nums[a] (curr) - nums[b] (prev) === nums[c] (kwh)
            if (
              nums[a] >= nums[b] &&
              nums[c] <= 25000 &&
              Math.abs(nums[a] - nums[b] - nums[c]) <= 1.5
            ) {
              matchedTriplet = {
                currReading: nums[a],
                prevReading: nums[b],
                kwh: nums[c],
              };
              break;
            }
          }
          if (matchedTriplet) break;
        }
        if (matchedTriplet) break;
      }

      if (matchedTriplet) {
        candidates.push({ score: 100, result: matchedTriplet });
        continue;
      }
    }

    // Check for 2 numbers: could be (Present, Previous) readings
    if (nums.length === 2) {
      const [n1, n2] = nums;
      const hi = Math.max(n1, n2);
      const lo = Math.min(n1, n2);
      const diff = hi - lo;
      if (lo > 100 && diff >= 0 && diff <= 20000) {
        candidates.push({
          score: 65,
          result: { currReading: hi, prevReading: lo, kwh: Number(diff.toFixed(2)) },
        });
        continue;
      }
    }

    // Single kWh value on a clearly labelled line (e.g., "Import kWh: 842" or "Εισαγωγή: 842 kWh")
    const plausibleKwh = nums.find((n) => n >= 0 && n <= 25000);
    if (plausibleKwh !== undefined) {
      const hasKwhUnit = /kwh|μονάδ|μοναδ/i.test(segment);
      candidates.push({
        score: hasKwhUnit ? 80 : 45,
        result: { kwh: plausibleKwh },
      });
    }
  }

  if (candidates.length === 0) return {};
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].result;
}

function extractFuelAdjustmentRate(lines: string[]): number | undefined {
  const facRegex =
    /fuel\s+adjust|αναπροσαρμογ[ήη]\s*(?:τιμ[ήη]ς\s*)?καυσ[ίι]μ|\bfac\b/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!facRegex.test(line)) continue;
    const windowText = `${line} ${lines[i + 1] ?? ''}`;

    // Pattern 1: "{481 kWh x €0,099308}" or "x €0.0456" or "× 0,0521"
    const multMatch = windowText.match(/[x×*]\s*€?\s*(-?\d+[.,]\d{2,6})/i);
    if (multMatch) {
      const rate = parseLocalizedNumber(multMatch[1]);
      if (rate !== null && rate >= -0.1 && rate <= 0.4) {
        return Number(rate.toFixed(6));
      }
    }

    // Pattern 2: "€0,0485 / kWh" or "0.0485 EUR/kWh"
    const eurPerKwhMatch = windowText.match(/(?:€|eur)\s*(-?0[.,]\d{2,6})/i);
    if (eurPerKwhMatch) {
      const rate = parseLocalizedNumber(eurPerKwhMatch[1]);
      if (rate !== null && rate >= -0.1 && rate <= 0.4) {
        return Number(rate.toFixed(6));
      }
    }

    // Pattern 3: "4,85 c/kWh" or "4.85 cents/kWh"
    const centsMatch = windowText.match(/(-?\d+(?:[.,]\d{1,3})?)\s*(?:c|cents?|σεντ)\s*\/\s*kwh/i);
    if (centsMatch) {
      const cents = parseLocalizedNumber(centsMatch[1]);
      if (cents !== null && cents >= -10 && cents <= 40) {
        return Number((cents / 100).toFixed(6));
      }
    }
  }

  return undefined;
}

function extractCurrencyAmounts(text: string): number[] {
  const matches = text.match(/(?:€\s*)?\d[\d.,]*[.,]\d{2}(?:\s*€)?/g) ?? [];
  const results: number[] = [];
  for (const tok of matches) {
    const val = parseLocalizedNumber(tok);
    if (val !== null && val >= 0 && val < 50000) {
      results.push(Number(val.toFixed(2)));
    }
  }
  return results;
}

function extractSubtotalAndVatAmounts(lines: string[]): {
  subtotalBeforeVat?: number;
  vatAmount?: number;
} {
  let subtotalBeforeVat: number | undefined;
  let vatAmount: number | undefined;

  const subtotalRegex =
    /total\s+(?:subject\s+to\s+(?:v\.?a\.?t\.?|φ\.?π\.?α\.?)|before\s+(?:v\.?a\.?t\.?|φ\.?π\.?α\.?)|excl(?:uding)?\.?\s*(?:v\.?a\.?t\.?|φ\.?π\.?α\.?))|taxable\s+(?:amount|total|value)|sub-?total|σύνολο\s+(?:προ\s+φ\.?π\.?α\.?|υποκείμενο\s+σε\s+φ\.?π\.?α\.?)|συνολο\s+προ\s+φ\.?π\.?α\.?/i;

  const vatLineRegex =
    /\b(?:v\.?a\.?t\.?|value\s+added\s+tax)\b|φ\.?π\.?α\.?/i;

  for (const line of lines) {
    if (subtotalRegex.test(line)) {
      const m = subtotalRegex.exec(line);
      const after = m ? line.slice(m.index + m[0].length) : line;
      const amounts = extractCurrencyAmounts(after);
      if (amounts.length > 0 && subtotalBeforeVat === undefined) {
        subtotalBeforeVat = amounts[0];
      }
      continue;
    }

    if (
      vatLineRegex.test(line) &&
      !/total\s+(?:current\s+)?charges|amount\s+due|total\s+payable|before\s+vat|subject\s+to\s+vat|excl/i.test(
        line,
      )
    ) {
      const m = vatLineRegex.exec(line);
      const after = m ? line.slice(m.index + m[0].length) : line;
      // Strip percentages like 19.00% so they aren't confused with euro amounts
      const cleanedAfter = after.replace(/\d{1,2}(?:[.,]\d{1,2})?\s*%/g, ' ');
      const amounts = extractCurrencyAmounts(cleanedAfter);
      if (amounts.length > 0) {
        // On a VAT table row like "VAT 19%   €38.50   €7.32", the smallest non-zero amount (or last) is the VAT amount
        const lastAmt = amounts[amounts.length - 1];
        if (lastAmt > 0) {
          vatAmount = lastAmt;
          if (amounts.length >= 2 && subtotalBeforeVat === undefined && amounts[0] > lastAmt) {
            subtotalBeforeVat = amounts[0];
          }
        }
      }
    }
  }

  return { subtotalBeforeVat, vatAmount };
}

function extractVatRate(lines: string[], rawText: string): number | undefined {
  const vatKeyword = /\b(?:v\.?a\.?t\.?|v\s*a\s*t|value\s+added\s+tax)\b|φ\.?π\.?α\.?/i;
  const pctCandidates: Array<{ pct: number; priority: number }> = [];

  const recordPct = (rawPct: string, basePriority: number) => {
    const pct = parseLocalizedNumber(rawPct);
    if (pct === null || pct < 0 || pct > 30) return;
    // On Cyprus EAC bills, RES levy is 0% VAT while electricity is 5%, 9%, or 19%.
    // Strongly prefer non-zero standard Cyprus VAT rates over 0% exempt rows.
    const isStandardCyprus =
      Math.abs(pct - 19) < 0.05 || Math.abs(pct - 5) < 0.05 || Math.abs(pct - 9) < 0.05;
    const priority =
      pct === 0 ? basePriority - 50 : isStandardCyprus ? basePriority + 20 : basePriority;
    pctCandidates.push({ pct, priority });
  };

  // Pass 1: Any line mentioning VAT / V.A.T. / ΦΠΑ containing a percentage (supports 19%, 19.00%, 19,00%, @ 19 %, (19%))
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!vatKeyword.test(line)) continue;

    // Find all percentages on this VAT line (e.g. "VAT @ 19.00%", "Total Subject to VAT (19%)", "VAT 38.50 19% 7.32")
    const pctMatches = [...line.matchAll(/(\d{1,2}(?:[.,]\d{1,2})?)\s*%/g)];
    for (const m of pctMatches) {
      recordPct(m[1], 100);
    }

    // Pass 2: If this line is a VAT header without a % on the same line, inspect the next 1-3 rows
    if (pctMatches.length === 0) {
      for (let j = 1; j <= 3 && i + j < lines.length; j++) {
        const nextLine = lines[i + j];
        const nextPcts = [...nextLine.matchAll(/(\d{1,2}(?:[.,]\d{1,2})?)\s*%/g)];
        for (const m of nextPcts) {
          recordPct(m[1], 75 - j * 5);
        }
      }
    }
  }

  // Pass 3: Proximity match across rawText (handles PDF column breaks where VAT and 19% land on adjacent chunks)
  const nearForward = [
    ...rawText.matchAll(
      /(?:\bv\.?a\.?t\.?\b|value\s+added\s+tax|φ\.?π\.?α\.?)[\s\S]{0,45}?(\d{1,2}(?:[.,]\d{1,2})?)\s*%/gi,
    ),
  ];
  for (const m of nearForward) {
    recordPct(m[1], 70);
  }

  const nearBackward = [
    ...rawText.matchAll(
      /(\d{1,2}(?:[.,]\d{1,2})?)\s*%[\s\S]{0,25}?(?:\bv\.?a\.?t\.?\b|value\s+added\s+tax|φ\.?π\.?α\.?)/gi,
    ),
  ];
  for (const m of nearBackward) {
    recordPct(m[1], 70);
  }

  if (pctCandidates.length > 0) {
    pctCandidates.sort((a, b) => b.priority - a.priority);
    const best = pctCandidates[0];
    if (best.pct > 0 || pctCandidates.every((c) => c.pct === 0)) {
      return Number((best.pct / 100).toFixed(4));
    }
  }

  // Pass 4: Mathematical fallback using Subtotal Subject to VAT and VAT € amount
  const { subtotalBeforeVat, vatAmount } = extractSubtotalAndVatAmounts(lines);
  if (subtotalBeforeVat && vatAmount && subtotalBeforeVat > 0 && vatAmount > 0) {
    const impliedPct = (vatAmount / subtotalBeforeVat) * 100;
    for (const std of [19, 9, 5]) {
      if (Math.abs(impliedPct - std) <= 0.8) {
        return Number((std / 100).toFixed(4));
      }
    }
  }

  return undefined;
}

function extractBillTotal(lines: string[]): number | undefined {
  const { subtotalBeforeVat, vatAmount } = extractSubtotalAndVatAmounts(lines);

  // Exclude lines that are clearly subtotals before VAT, VAT-only lines, or previous balances
  const excludedLineRegex =
    /before\s+(?:v\.?a\.?t\.?|φ\.?π\.?α\.?)|subject\s+to\s+(?:v\.?a\.?t\.?|φ\.?π\.?α\.?)|excl(?:uding)?\.?\s*(?:v\.?a\.?t\.?|φ\.?π\.?α\.?)|sub-?total|total\s+(?:v\.?a\.?t\.?|φ\.?π\.?α\.?)|previous\s+balance|προ\s+φ\.?π\.?α\.?|υποκείμενο\s+σε\s+φ\.?π\.?α\.?|προηγούμενο\s+υπόλοιπο|σύνολο\s+φ\.?π\.?α\.?/i;

  const unsafeNextLineRegex =
    /\b(?:v\.?a\.?t\.?|value\s+added\s+tax|res\b|conservation\s+fund|previous\s+balance|before\s+vat|subject\s+to)\b|φ\.?π\.?α\.?|α\.?π\.?ε\.?|προηγούμενο/i;

  // Prefer current period total over cumulative account balance (which may include prior arrears)
  const prioritizedPatterns: Array<{ regex: RegExp; priority: number }> = [
    {
      regex:
        /total\s+(?:current\s+)?charges(?:\s+for\s+(?:the\s+)?period)?|total\s+charges\s+for\s+(?:the\s+)?period|total\s+for\s+(?:this\s+)?(?:bill|period)|total\s+electricity\s+charges|current\s+(?:bill|charges|account)|τρέχουσες\s+χρεώσεις|τρεχουσες\s+χρεωσεις|σύνολο\s+(?:τρέχοντος\s+)?λογαριασμού|συνολο\s+λογαριασμου|σύνολο\s+χρεώσεων\s+περιόδου/i,
      priority: 100,
    },
    {
      regex:
        /total\s+amount\s+(?:due|payable)|amount\s+(?:due|payable)|total\s+payable|total\s+due|balance\s+due|payable\s+amount|συνολικό\s+ποσό(?:\s+πληρωμ[ήη]ς)?|συνολικο\s+ποσο|ποσό\s+(?:προς\s+)?πληρωμ[ήη]ς|ποσο\s+πληρωμης/i,
      priority: 85,
    },
    {
      regex: /\btotal\s+(?:incl(?:uding)?\.?\s*(?:v\.?a\.?t\.?|tax)|bill|invoice)\b|σύνολο\s+με\s+φ\.?π\.?α\.?/i,
      priority: 75,
    },
    {
      regex: /^(?:grand\s+)?total\b|^σύνολο\b|^συνολο\b/i,
      priority: 45,
    },
  ];

  const matches: Array<{ priority: number; amount: number }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (excludedLineRegex.test(line)) continue;

    for (const p of prioritizedPatterns) {
      const m = p.regex.exec(line);
      if (!m) continue;

      // Slice only the portion AFTER the matched label, and stop before any unrelated trailing column (like VAT)
      let afterLabel = line.slice(m.index + m[0].length);
      const stopMatch = afterLabel.match(
        /\b(?:v\.?a\.?t\.?|payable\s+until|due\s+date|previous\s+balance)\b|φ\.?π\.?α\.?|πληρωτέο/i,
      );
      if (stopMatch && stopMatch.index !== undefined) {
        afterLabel = afterLabel.slice(0, stopMatch.index);
      }

      let amounts = extractCurrencyAmounts(afterLabel);

      // Only look at the immediate next line if the label line had NO euro amount AND next line isn't VAT/RES/etc.
      if (
        amounts.length === 0 &&
        i + 1 < lines.length &&
        !unsafeNextLineRegex.test(lines[i + 1]) &&
        !excludedLineRegex.test(lines[i + 1])
      ) {
        amounts = extractCurrencyAmounts(lines[i + 1]);
      }

      if (amounts.length > 0) {
        // Pick the first euro amount directly associated with the matched label
        const candidate = amounts[0];
        // Guard against accidentally selecting the VAT amount when a higher subtotal before VAT is known
        const looksLikeVatOnly =
          vatAmount !== undefined &&
          subtotalBeforeVat !== undefined &&
          Math.abs(candidate - vatAmount) < 0.02 &&
          subtotalBeforeVat > vatAmount;

        if (!looksLikeVatOnly) {
          // Slight bonus if candidate is >= subtotalBeforeVat (i.e. clearly inclusive of VAT)
          const inclVatBonus =
            subtotalBeforeVat !== undefined && candidate >= subtotalBeforeVat - 0.05 ? 10 : 0;
          matches.push({ priority: p.priority + inclVatBonus, amount: candidate });
        }
      }
      break;
    }
  }

  if (matches.length > 0) {
    matches.sort((a, b) => b.priority - a.priority);
    return matches[0].amount;
  }

  return undefined;
}

function extractBankedCreditsHint(lines: string[]): number | undefined {
  const creditRegex =
    /credit\s+balance|net\s+metering\s+credit|carried\s+forward|πιστωτικ[όο]\s+υπ[όο]λοιπο|μεταφερόμενες\s+μονάδες|υπόλοιπο\s+μονάδων/i;
  for (const line of lines) {
    if (!creditRegex.test(line)) continue;
    const m = line.match(/(\d[\d.,]*)\s*kwh/i);
    if (m) {
      const val = parseLocalizedNumber(m[1]);
      if (val !== null && val >= 0 && val <= 50000) {
        return val;
      }
    }
  }
  return undefined;
}

/**
 * Pure parser for Cyprus EAC (ΑΗΚ) bill text — works for both English and Greek PDFs.
 */
export function parseEacBillText(
  rawText: string,
  providedLines?: string[],
  fileName = 'EAC-Bill.pdf',
  pageCount = 1,
): ParsedEacPdfBill {
  const lines =
    providedLines && providedLines.length > 0
      ? providedLines.map((l) => l.trim()).filter(Boolean)
      : rawText
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);

  const isLikelyScanned = rawText.replace(/\s+/g, '').length < 25;
  const warnings: string[] = [];
  const parsedFields: string[] = [];

  if (isLikelyScanned) {
    warnings.push(
      'Very little text was found in this PDF. It may be a scanned image — please enter the values manually below.',
    );
  }

  const { startDate, endDate } = extractBillingPeriod(lines, rawText);
  if (startDate && endDate) {
    parsedFields.push('Billing Period');
  } else {
    warnings.push('Billing period dates were not detected automatically.');
  }

  const importReg = extractMeterRegister(lines, 'import');
  if (importReg.kwh !== undefined) {
    parsedFields.push('Import kWh');
  } else {
    warnings.push('Grid Import (1.8.0 / IMP) kWh was not detected automatically.');
  }

  const exportReg = extractMeterRegister(lines, 'export');
  if (exportReg.kwh !== undefined) {
    parsedFields.push('Export kWh');
  } else {
    warnings.push('Grid Export (2.8.0 / EXP) kWh was not detected automatically.');
  }

  const fuelAdjustmentRate = extractFuelAdjustmentRate(lines);
  if (fuelAdjustmentRate !== undefined) {
    parsedFields.push('Fuel Adjustment');
  }

  const vatRate = extractVatRate(lines, rawText);
  if (vatRate !== undefined) {
    parsedFields.push('VAT %');
  }

  const actualBillPaidEur = extractBillTotal(lines);
  if (actualBillPaidEur !== undefined) {
    parsedFields.push('Total Paid (€)');
  }

  const bankedCreditsHintKwh = extractBankedCreditsHint(lines);

  let confidence: ParsedEacPdfBill['confidence'] = 'low';
  if (
    startDate &&
    endDate &&
    importReg.kwh !== undefined &&
    exportReg.kwh !== undefined
  ) {
    confidence = 'high';
  } else if (
    importReg.kwh !== undefined ||
    exportReg.kwh !== undefined ||
    actualBillPaidEur !== undefined
  ) {
    confidence = 'partial';
  }

  return {
    fileName,
    pageCount,
    rawText,
    lines,
    startDate,
    endDate,
    importKwh: importReg.kwh,
    exportKwh: exportReg.kwh,
    meterImportPrev: importReg.prevReading,
    meterImportCurr: importReg.currReading,
    meterExportPrev: exportReg.prevReading,
    meterExportCurr: exportReg.currReading,
    fuelAdjustmentRate,
    vatRate,
    actualBillPaidEur,
    bankedCreditsHintKwh,
    parsedFields,
    warnings,
    confidence,
    isLikelyScanned,
  };
}

/**
 * Extracts layout-preserving text lines from a PDF File locally in the browser using pdf.js,
 * then parses Cyprus EAC Net Metering fields.
 */
export async function parseEacPdfFile(file: File): Promise<ParsedEacPdfBill> {
  const buffer = await file.arrayBuffer();
  const loadingTask = getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Group text items into visual rows by Y coordinate (within ~3.5px tolerance)
    const rows: Array<{ y: number; items: Array<{ x: number; str: string }> }> = [];

    for (const rawItem of textContent.items) {
      if (!('str' in rawItem) || !rawItem.str.trim()) continue;
      const transform = rawItem.transform as number[];
      const x = transform[4] ?? 0;
      const y = transform[5] ?? 0;

      let row = rows.find((r) => Math.abs(r.y - y) <= 3.5);
      if (!row) {
        row = { y, items: [] };
        rows.push(row);
      }
      row.items.push({ x, str: rawItem.str });
    }

    // Sort top-to-bottom (higher PDF Y is higher on page), and left-to-right within each row
    rows.sort((a, b) => b.y - a.y);
    for (const row of rows) {
      row.items.sort((a, b) => a.x - b.x);
      const lineText = row.items
        .map((it) => it.str.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (lineText) {
        allLines.push(lineText);
      }
    }
  }

  const rawText = allLines.join('\n');
  return parseEacBillText(rawText, allLines, file.name, pdf.numPages);
}

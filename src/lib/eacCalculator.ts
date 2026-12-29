import type {
  BillBreakdown,
  BillEntry,
  BreakEvenSummary,
  ComputedBill,
  ExtraExpense,
  ProjectionPoint,
  SystemConfig,
  TariffRates,
} from '../types';
import { lookupHistoricFac } from './eacHistoricFac';

/**
 * Default Electricity Authority of Cyprus (EAC) Tariff 01 (Single Rate Domestic)
 * Reflects CERA/EAC structure:
 * - Generation: 17.89 c/kWh
 * - Network usage: 3.93 c/kWh (charged on gross imported kWh under net metering)
 * - Ancillary: 0.00 c/kWh (restructured into tariff base)
 * - PSO: 0.051 c/kWh
 * - RES & Energy Conservation Fund: 0.50 c/kWh (exempt from VAT)
 * - Fuel Adjustment Clause (FAC): variable monthly, default 4.50 c/kWh
 * - Bi-monthly Fixed Supply (€8.00) + Meter Data Management (€0.94) = €8.94 before VAT
 * - Domestic VAT: 5% (reduced rate extended through March 2027; editable to 19%)
 */
export const DEFAULT_EAC_TARIFF_01: TariffRates = {
  energyRate: 0.1789,
  networkRate: 0.0393,
  ancillaryRate: 0.0,
  psoRate: 0.00051,
  resLevyRate: 0.005,
  fuelAdjustmentRate: 0.045,
  supplyFixedCharge: 8.0,
  meterDataCharge: 0.94,
  vatRate: 0.05,
};

/**
 * Cyprus grid carbon emission factor (kg CO2 per kWh).
 * Cyprus relies heavily on heavy fuel oil / diesel thermal generation (~0.642 kg CO2/kWh).
 */
export const CYPRUS_CO2_KG_PER_KWH = 0.642;

/**
 * Monthly share of annual PV generation in Cyprus (PVGIS typical horizontal/30deg tilt, sum = 1.000).
 * Used to season-adjust break-even projections so partial-year summer or winter logs don't skew forecasts.
 */
export const CYPRUS_MONTHLY_SOLAR_WEIGHTS = [
  0.049, // Jan
  0.060, // Feb
  0.081, // Mar
  0.092, // Apr
  0.107, // May
  0.115, // Jun
  0.119, // Jul
  0.112, // Aug
  0.094, // Sep
  0.075, // Oct
  0.054, // Nov
  0.042, // Dec
] as const;

export function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y || 2024, (m || 1) - 1, d || 1));
}

export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addMonthsUtc(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const targetMonth = d.getUTCMonth() + months;
  d.setUTCMonth(targetMonth);
  return d;
}

export function daysBetween(startStr: string, endStr: string): number {
  const start = parseIsoDate(startStr);
  const end = parseIsoDate(endStr);
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff);
}

export function formatPeriodLabel(startStr: string, endStr: string): string {
  const s = parseIsoDate(startStr);
  const e = parseIsoDate(endStr);
  const fmtMonth = new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    timeZone: 'UTC',
  });
  const sMonth = fmtMonth.format(s);
  const eMonth = fmtMonth.format(e);
  const sYear = s.getUTCFullYear();
  const eYear = e.getUTCFullYear();
  if (sYear === eYear && sMonth === eMonth) {
    return `${eMonth} ${eYear}`;
  }
  if (sYear === eYear) {
    return `${sMonth}–${eMonth} ${eYear}`;
  }
  return `${sMonth} ${String(sYear).slice(2)}–${eMonth} ${String(eYear).slice(2)}`;
}

export function formatShortMonthYear(dateStr: string): string {
  const d = parseIsoDate(dateStr);
  const mon = new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    timeZone: 'UTC',
  }).format(d);
  return `${mon} '${String(d.getUTCFullYear()).slice(2)}`;
}

export function formatMonthYear(dateStr: string): string {
  const d = parseIsoDate(dateStr);
  return new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

/**
 * Resolves effective TariffRates for a specific bill, scaling fixed charges if billing frequency is monthly
 * and automatically applying the official EAC Low Voltage historic FAC (and matching €300/€600/MT base generation era)
 * when `endDate` is provided and `config.autoApplyHistoricFac !== false`.
 */
export function resolveBillRates(
  config: SystemConfig,
  override?: Partial<TariffRates>,
  endDate?: string,
): TariffRates {
  const base = config.tariffDefaults;
  const fixedScale = config.billingFrequency === 'monthly' ? 0.5 : 1;

  const autoHistoric =
    endDate && config.autoApplyHistoricFac !== false
      ? lookupHistoricFac(endDate, config.billingFrequency, config.customHistoricFacCents)
      : null;

  // When a historic €300/MT-era period is matched (pre-May 2026 bimonthly / pre-Apr 2026 monthly),
  // pair it with EAC's €300/MT base energy rate (10.34 c/kWh) unless overridden on the bill,
  // avoiding double-counting the €300->€600/MT tariff restructuring.
  const effectiveEnergyRate =
    override?.energyRate ??
    (autoHistoric && autoHistoric.baseFuelEurMt === 300
      ? autoHistoric.recommendedEnergyRateEurPerKwh
      : base.energyRate);

  const effectiveFacRate =
    override?.fuelAdjustmentRate ??
    (autoHistoric ? autoHistoric.facEurPerKwh : base.fuelAdjustmentRate);

  return {
    energyRate: effectiveEnergyRate,
    networkRate: override?.networkRate ?? base.networkRate,
    ancillaryRate: override?.ancillaryRate ?? base.ancillaryRate,
    psoRate: override?.psoRate ?? base.psoRate,
    resLevyRate: override?.resLevyRate ?? base.resLevyRate,
    fuelAdjustmentRate: effectiveFacRate,
    supplyFixedCharge: override?.supplyFixedCharge ?? base.supplyFixedCharge * fixedScale,
    meterDataCharge: override?.meterDataCharge ?? base.meterDataCharge * fixedScale,
    vatRate: override?.vatRate ?? base.vatRate,
  };
}

/**
 * Computes an EAC Tariff 01 bill breakdown.
 * - `energyUnitsKwh`: net billable energy units (after net-metering credit offset; equals full consumption in counterfactual)
 * - `gridImportUnitsKwh`: gross units drawn from grid (network, ancillary, PSO, RES apply to gross imported kWh)
 */
export function computeEacBillBreakdown(
  energyUnitsKwh: number,
  gridImportUnitsKwh: number,
  rates: TariffRates,
): BillBreakdown {
  const safeEnergy = Math.max(0, energyUnitsKwh);
  const safeImport = Math.max(0, gridImportUnitsKwh);

  const energyCharge = safeEnergy * rates.energyRate;
  const fuelAdjustment = safeEnergy * rates.fuelAdjustmentRate;
  const networkCharge = safeImport * rates.networkRate;
  const ancillaryCharge = safeImport * rates.ancillaryRate;
  const psoCharge = safeImport * rates.psoRate;
  const fixedCharges = rates.supplyFixedCharge + rates.meterDataCharge;

  const vatableSubtotal =
    energyCharge + fuelAdjustment + networkCharge + ancillaryCharge + psoCharge + fixedCharges;
  const vatAmount = vatableSubtotal * rates.vatRate;
  // Cyprus RES & Energy Conservation Fund levy is VAT exempt
  const resLevy = safeImport * rates.resLevyRate;
  const total = vatableSubtotal + vatAmount + resLevy;

  return {
    energyCharge,
    fuelAdjustment,
    networkCharge,
    ancillaryCharge,
    psoCharge,
    fixedCharges,
    vatableSubtotal,
    vatAmount,
    resLevy,
    total,
  };
}

/**
 * Calculates how much of Cyprus's annual solar generation falls between startStr and endStr.
 */
export function getCyprusSeasonalWeightForRange(startStr: string, endStr: string): number {
  const start = parseIsoDate(startStr);
  const end = parseIsoDate(endStr);
  if (end <= start) return 1 / 6;

  let weight = 0;
  const cursor = new Date(start.getTime());
  while (cursor < end) {
    const month = cursor.getUTCMonth();
    const daysInMonth = new Date(
      Date.UTC(cursor.getUTCFullYear(), month + 1, 0),
    ).getUTCDate();
    weight += CYPRUS_MONTHLY_SOLAR_WEIGHTS[month] / daysInMonth;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return Math.max(0.01, weight);
}

/**
 * Determines which 36-month EAC Net Metering cycle a date falls into, anchored at connectionDate.
 */
export function getNetMeteringCycleIndex(connectionDateStr: string, dateStr: string): number {
  const conn = parseIsoDate(connectionDateStr);
  const d = parseIsoDate(dateStr);
  const monthsDiff =
    (d.getUTCFullYear() - conn.getUTCFullYear()) * 12 +
    (d.getUTCMonth() - conn.getUTCMonth()) +
    (d.getUTCDate() >= conn.getUTCDate() ? 0 : -1);
  return Math.max(0, Math.floor(Math.max(0, monthsDiff) / 36)) + 1;
}

/**
 * Processes all logged EAC bills chronologically, tracking rolling 36-month net metering credit banks,
 * counterfactual "Without Solar" bills, actual savings, expenses, and running break-even position.
 */
export function computeLedger(
  config: SystemConfig,
  bills: BillEntry[],
  expenses: ExtraExpense[],
): ComputedBill[] {
  const sortedBills = [...bills].sort((a, b) => a.endDate.localeCompare(b.endDate));
  const sortedExpenses = [...expenses].sort((a, b) => a.date.localeCompare(b.date));
  const netInstallCost = Math.max(0, config.grossInstallCost - config.governmentGrant);

  let bankedCredits = 0;
  let lastCycleNumber = 1;
  let cumulativeSavingsBeforeExpenses = 0;

  return sortedBills.map((entry, idx) => {
    const rates = resolveBillRates(config, entry.tariffOverride, entry.endDate);
    const daysInPeriod = daysBetween(entry.startDate, entry.endDate);
    const cycleNumber = getNetMeteringCycleIndex(config.connectionDate, entry.endDate);

    // If a 36-month EAC net metering cycle boundary has been crossed since the previous bill,
    // unused banked credits from the previous 36-month cycle expire automatically without compensation.
    let creditsExpiredKwh = 0;
    if (idx > 0 && cycleNumber > lastCycleNumber && bankedCredits > 0) {
      creditsExpiredKwh = bankedCredits;
      bankedCredits = 0;
    }
    lastCycleNumber = cycleNumber;

    const creditsOpeningKwh = bankedCredits;
    const availableCredits = creditsOpeningKwh + entry.exportKwh;
    const creditsUsedKwh = Math.min(entry.importKwh, availableCredits);
    const netBillableEnergyKwh = Math.max(0, entry.importKwh - availableCredits);
    const creditsClosingKwh = Math.max(0, availableCredits - entry.importKwh);
    bankedCredits = creditsClosingKwh;

    // Self-consumption calculation
    let selfConsumedKwh = 0;
    let selfConsumptionEstimated = false;
    let totalSolarProducedKwh = entry.exportKwh;

    if (typeof entry.solarProducedKwh === 'number' && !Number.isNaN(entry.solarProducedKwh)) {
      totalSolarProducedKwh = Math.max(entry.exportKwh, entry.solarProducedKwh);
      selfConsumedKwh = Math.max(0, totalSolarProducedKwh - entry.exportKwh);
    } else if (
      config.estimateSelfConsumptionWhenMissing &&
      config.defaultSelfConsumptionRatio > 0 &&
      config.defaultSelfConsumptionRatio < 0.95 &&
      entry.exportKwh > 0
    ) {
      // If self-consumption ratio is r = self / total, then export = (1-r)*total => self = export * r / (1-r)
      const r = config.defaultSelfConsumptionRatio;
      selfConsumedKwh = (entry.exportKwh * r) / (1 - r);
      totalSolarProducedKwh = entry.exportKwh + selfConsumedKwh;
      selfConsumptionEstimated = true;
    }

    const totalConsumptionKwh = entry.importKwh + selfConsumedKwh;

    // Calculated Net Metering bill (generation + FAC on net billable kWh; network/PSO/RES on gross imports)
    const calculatedNetMeteringBill = computeEacBillBreakdown(
      netBillableEnergyKwh,
      entry.importKwh,
      rates,
    );

    // Counterfactual "Without Solar" bill (household would have imported all totalConsumptionKwh)
    const counterfactualNoSolarBill = computeEacBillBreakdown(
      totalConsumptionKwh,
      totalConsumptionKwh,
      rates,
    );

    // Breakdown of savings between self-consumption (avoids full retail incl. network + RES + VAT)
    // and net-metering grid offset (avoids generation + FAC + VAT on offset units)
    const fullRetailPerKwh =
      (rates.energyRate +
        rates.fuelAdjustmentRate +
        rates.networkRate +
        rates.ancillaryRate +
        rates.psoRate) *
        (1 + rates.vatRate) +
      rates.resLevyRate;
    const netMeteringOffsetPerKwh =
      (rates.energyRate + rates.fuelAdjustmentRate) * (1 + rates.vatRate);

    const selfConsumptionSavingsEur = selfConsumedKwh * fullRetailPerKwh;
    const netMeteringOffsetSavingsEur = creditsUsedKwh * netMeteringOffsetPerKwh;

    const isActualPaidOverridden =
      typeof entry.actualBillPaidEur === 'number' && !Number.isNaN(entry.actualBillPaidEur);
    const effectivePaidEur = isActualPaidOverridden
      ? entry.actualBillPaidEur!
      : calculatedNetMeteringBill.total;

    const savingsEur = counterfactualNoSolarBill.total - effectivePaidEur;
    cumulativeSavingsBeforeExpenses += savingsEur;

    // Cumulative extra expenses up through this bill's endDate
    const cumulativeExpensesEur = sortedExpenses
      .filter((ex) => ex.date <= entry.endDate)
      .reduce((sum, ex) => sum + ex.amount, 0);

    const cumulativeNetSavingsEur = cumulativeSavingsBeforeExpenses - cumulativeExpensesEur;
    const netPositionEur = cumulativeNetSavingsEur - netInstallCost;
    const co2AvoidedKg = totalSolarProducedKwh * CYPRUS_CO2_KG_PER_KWH;

    return {
      entry,
      rates,
      daysInPeriod,
      periodLabel: formatPeriodLabel(entry.startDate, entry.endDate),
      selfConsumedKwh,
      selfConsumptionEstimated,
      totalSolarProducedKwh,
      totalConsumptionKwh,
      cycleNumber,
      creditsOpeningKwh,
      creditsUsedKwh,
      netBillableEnergyKwh,
      creditsExpiredKwh,
      creditsClosingKwh,
      calculatedNetMeteringBill,
      counterfactualNoSolarBill,
      effectivePaidEur,
      isActualPaidOverridden,
      savingsEur,
      selfConsumptionSavingsEur,
      netMeteringOffsetSavingsEur,
      cumulativeSavingsBeforeExpensesEur: cumulativeSavingsBeforeExpenses,
      cumulativeExpensesEur,
      cumulativeNetSavingsEur,
      netPositionEur,
      co2AvoidedKg,
    };
  });
}

/**
 * Computes full portfolio & break-even summary, including seasonally weighted Cyprus forecast trajectory.
 */
export function computeBreakEvenSummary(
  config: SystemConfig,
  computedBills: ComputedBill[],
  expenses: ExtraExpense[],
): BreakEvenSummary {
  const netInstallCost = Math.max(0, config.grossInstallCost - config.governmentGrant);
  const totalExtraExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalCostBasis = netInstallCost + totalExtraExpenses;

  const totalActualPaidEur = computedBills.reduce((s, b) => s + b.effectivePaidEur, 0);
  const totalCounterfactualEur = computedBills.reduce(
    (s, b) => s + b.counterfactualNoSolarBill.total,
    0,
  );
  const totalGrossSavingsEur = computedBills.reduce((s, b) => s + b.savingsEur, 0);
  const cumulativeNetSavingsEur = totalGrossSavingsEur - totalExtraExpenses;
  const remainingToBreakEvenEur = Math.max(0, netInstallCost - cumulativeNetSavingsEur);
  const progressPercent =
    netInstallCost > 0
      ? Math.min(100, Math.max(0, (cumulativeNetSavingsEur / netInstallCost) * 100))
      : 100;

  const totalImportKwh = computedBills.reduce((s, b) => s + b.entry.importKwh, 0);
  const totalExportKwh = computedBills.reduce((s, b) => s + b.entry.exportKwh, 0);
  const totalSelfConsumedKwh = computedBills.reduce((s, b) => s + b.selfConsumedKwh, 0);
  const totalSolarGeneratedKwh = computedBills.reduce((s, b) => s + b.totalSolarProducedKwh, 0);
  const totalConsumptionKwh = computedBills.reduce((s, b) => s + b.totalConsumptionKwh, 0);
  const totalCo2AvoidedKg = computedBills.reduce((s, b) => s + b.co2AvoidedKg, 0);
  const totalExpiredCreditsKwh = computedBills.reduce((s, b) => s + b.creditsExpiredKwh, 0);

  const lastBill = computedBills[computedBills.length - 1];
  const currentBankedCreditsKwh = lastBill ? lastBill.creditsClosingKwh : 0;

  // Next 36-month reset date anchored at connectionDate
  const referenceDateStr = lastBill ? lastBill.entry.endDate : formatIsoDate(new Date());
  const currentCycle = getNetMeteringCycleIndex(config.connectionDate, referenceDateStr);
  const nextResetDateObj = addMonthsUtc(parseIsoDate(config.connectionDate), currentCycle * 36);
  const nextCreditResetDate = formatIsoDate(nextResetDateObj);
  const daysUntilCreditReset = Math.max(
    0,
    Math.round(
      (nextResetDateObj.getTime() - parseIsoDate(referenceDateStr).getTime()) /
        (1000 * 60 * 60 * 24),
    ),
  );

  // Evaluate risk of losing unused credits at the 36-month zeroing reset
  let creditExpiryRisk: BreakEvenSummary['creditExpiryRisk'] = 'none';
  if (currentBankedCreditsKwh > 150) {
    if (daysUntilCreditReset <= 180 && currentBankedCreditsKwh > 500) {
      creditExpiryRisk = 'high';
    } else if (daysUntilCreditReset <= 365 && currentBankedCreditsKwh > 400) {
      creditExpiryRisk = 'medium';
    } else {
      creditExpiryRisk = 'low';
    }
  }

  // Annualized savings using Cyprus seasonal weights so partial years don't distort projections
  let annualizedSavingsEur = 0;
  if (computedBills.length > 0) {
    const totalSeasonalWeight = computedBills.reduce(
      (sum, b) => sum + getCyprusSeasonalWeightForRange(b.entry.startDate, b.entry.endDate),
      0,
    );
    annualizedSavingsEur = totalSeasonalWeight > 0 ? totalGrossSavingsEur / totalSeasonalWeight : 0;
  } else {
    // Baseline Cyprus estimate when no bills logged yet: ~1,650 kWh/kWp/yr * blended effective rate
    const rates = config.tariffDefaults;
    const blendedRate =
      (rates.energyRate + rates.fuelAdjustmentRate) * (1 + rates.vatRate) +
      (rates.networkRate * (1 + rates.vatRate) + rates.resLevyRate) * 0.3;
    annualizedSavingsEur = config.capacityKwp * 1650 * blendedRate;
  }

  const annualizedRoiPercent =
    netInstallCost > 0 ? (annualizedSavingsEur / netInstallCost) * 100 : 0;
  const effectiveSavingsPerKwh =
    totalSolarGeneratedKwh > 0 ? totalGrossSavingsEur / totalSolarGeneratedKwh : 0;
  const averageBillPaidEur =
    computedBills.length > 0 ? totalActualPaidEur / computedBills.length : 0;
  const averageCounterfactualBillEur =
    computedBills.length > 0 ? totalCounterfactualEur / computedBills.length : 0;

  // Check if break-even has already been achieved historically
  let hasBrokenEven = cumulativeNetSavingsEur >= netInstallCost && netInstallCost > 0;
  let breakEvenDate: string | null = null;
  if (hasBrokenEven) {
    for (let i = 0; i < computedBills.length; i++) {
      const b = computedBills[i];
      if (b.cumulativeNetSavingsEur >= netInstallCost) {
        const prevCum = i > 0 ? computedBills[i - 1].cumulativeNetSavingsEur : 0;
        const delta = b.cumulativeNetSavingsEur - prevCum;
        const frac = delta > 0 ? Math.min(1, Math.max(0, (netInstallCost - prevCum) / delta)) : 1;
        const startMs = parseIsoDate(b.entry.startDate).getTime();
        const endMs = parseIsoDate(b.entry.endDate).getTime();
        breakEvenDate = formatIsoDate(new Date(startMs + (endMs - startMs) * frac));
        break;
      }
    }
  }

  // Build trajectory series: historical actuals + seasonally weighted future forecast
  const projectionSeries: ProjectionPoint[] = [];

  // Origin point at installation / connection
  projectionSeries.push({
    date: config.connectionDate,
    label: formatShortMonthYear(config.connectionDate),
    actualCumulativeSavings: 0,
    projectedCumulativeSavings: computedBills.length === 0 ? 0 : undefined,
    targetCost: netInstallCost,
  });

  computedBills.forEach((b, i) => {
    const isLast = i === computedBills.length - 1;
    projectionSeries.push({
      date: b.entry.endDate,
      label: formatShortMonthYear(b.entry.endDate),
      actualCumulativeSavings: Number(b.cumulativeNetSavingsEur.toFixed(2)),
      projectedCumulativeSavings: isLast ? Number(b.cumulativeNetSavingsEur.toFixed(2)) : undefined,
      targetCost: netInstallCost,
    });
  });

  // Project forward bi-monthly until at least 6 months past break-even (capped at 12 years)
  let projectedBreakEvenDate: string | null = breakEvenDate;
  let estimatedMonthsRemaining: number | null = hasBrokenEven ? 0 : null;
  const startProjDate = lastBill
    ? parseIsoDate(lastBill.entry.endDate)
    : parseIsoDate(config.connectionDate);

  if (annualizedSavingsEur > 20) {
    let runningSavings = cumulativeNetSavingsEur;
    let cursor = new Date(startProjDate.getTime());
    let monthsAhead = 0;
    let passedBreakEvenSteps = hasBrokenEven ? 1 : 0;
    const stepMonths = config.billingFrequency === 'monthly' ? 1 : 2;
    const maxMonths = 144;

    while (monthsAhead < maxMonths && passedBreakEvenSteps < 4) {
      const nextCursor = addMonthsUtc(cursor, stepMonths);
      const stepWeight = getCyprusSeasonalWeightForRange(
        formatIsoDate(cursor),
        formatIsoDate(nextCursor),
      );
      const stepSavings = annualizedSavingsEur * stepWeight;
      const prevSavings = runningSavings;
      runningSavings += stepSavings;
      monthsAhead += stepMonths;

      let isBreakEvenPoint = false;
      if (!projectedBreakEvenDate && runningSavings >= netInstallCost && netInstallCost > 0) {
        const frac = stepSavings > 0 ? (netInstallCost - prevSavings) / stepSavings : 1;
        const exactMs =
          cursor.getTime() + (nextCursor.getTime() - cursor.getTime()) * Math.max(0, Math.min(1, frac));
        projectedBreakEvenDate = formatIsoDate(new Date(exactMs));
        estimatedMonthsRemaining = Math.max(
          1,
          Math.round(monthsAhead - stepMonths + stepMonths * frac),
        );
        isBreakEvenPoint = true;
      }

      if (runningSavings >= netInstallCost) {
        passedBreakEvenSteps += 1;
      }

      projectionSeries.push({
        date: formatIsoDate(nextCursor),
        label: formatShortMonthYear(formatIsoDate(nextCursor)),
        projectedCumulativeSavings: Number(runningSavings.toFixed(2)),
        targetCost: netInstallCost,
        isBreakEvenPoint,
      });

      cursor = nextCursor;
    }
  }

  let estimatedTotalPaybackYears: number | null = null;
  const finalBeDate = breakEvenDate ?? projectedBreakEvenDate;
  if (finalBeDate) {
    const totalDays = daysBetween(config.connectionDate, finalBeDate);
    estimatedTotalPaybackYears = Number((totalDays / 365.25).toFixed(1));
  }

  return {
    netInstallCost,
    totalExtraExpenses,
    totalCostBasis,
    totalActualPaidEur,
    totalCounterfactualEur,
    totalGrossSavingsEur,
    cumulativeNetSavingsEur,
    remainingToBreakEvenEur,
    progressPercent,
    hasBrokenEven,
    breakEvenDate,
    projectedBreakEvenDate,
    estimatedMonthsRemaining,
    estimatedTotalPaybackYears,
    annualizedSavingsEur,
    annualizedRoiPercent,
    effectiveSavingsPerKwh,
    averageBillPaidEur,
    averageCounterfactualBillEur,
    totalImportKwh,
    totalExportKwh,
    totalSelfConsumedKwh,
    totalSolarGeneratedKwh,
    totalConsumptionKwh,
    totalCo2AvoidedKg,
    currentBankedCreditsKwh,
    totalExpiredCreditsKwh,
    nextCreditResetDate,
    daysUntilCreditReset,
    creditExpiryRisk,
    projectionSeries,
  };
}

/**
 * Generates CSV content for all computed EAC bills.
 */
export function exportBillsToCsv(computedBills: ComputedBill[]): string {
  const headers = [
    'Start Date',
    'End Date',
    'Period',
    'Import kWh',
    'Export kWh',
    'Self-Consumed kWh',
    'Solar Produced kWh',
    'Total Consumption kWh',
    'Opening Credits kWh',
    'Credits Used kWh',
    'Net Billable kWh',
    'Expired Credits kWh',
    'Closing Credits kWh',
    'FAC (EUR/kWh)',
    'VAT (%)',
    'Actual/Net Bill (EUR)',
    'Without Solar Est. (EUR)',
    'Period Savings (EUR)',
    'Cumulative Net Savings (EUR)',
    'Notes',
  ];

  const rows = computedBills.map((b) => [
    b.entry.startDate,
    b.entry.endDate,
    `"${b.periodLabel}"`,
    b.entry.importKwh.toFixed(1),
    b.entry.exportKwh.toFixed(1),
    b.selfConsumedKwh.toFixed(1),
    b.totalSolarProducedKwh.toFixed(1),
    b.totalConsumptionKwh.toFixed(1),
    b.creditsOpeningKwh.toFixed(1),
    b.creditsUsedKwh.toFixed(1),
    b.netBillableEnergyKwh.toFixed(1),
    b.creditsExpiredKwh.toFixed(1),
    b.creditsClosingKwh.toFixed(1),
    b.rates.fuelAdjustmentRate.toFixed(4),
    (b.rates.vatRate * 100).toFixed(1),
    b.effectivePaidEur.toFixed(2),
    b.counterfactualNoSolarBill.total.toFixed(2),
    b.savingsEur.toFixed(2),
    b.cumulativeNetSavingsEur.toFixed(2),
    `"${(b.entry.notes ?? '').replace(/"/g, '""')}"`,
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

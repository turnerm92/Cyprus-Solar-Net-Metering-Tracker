import { describe, expect, it } from 'vitest';
import { parseEacBillText, parseLocalizedNumber } from './eacPdfParser';

describe('Cyprus EAC PDF Bill Parser', () => {
  it('parses localized European and English numbers cleanly', () => {
    expect(parseLocalizedNumber('€0,099308')).toBeCloseTo(0.099308, 6);
    expect(parseLocalizedNumber('1.234,56')).toBeCloseTo(1234.56, 2);
    expect(parseLocalizedNumber('1,234.56')).toBeCloseTo(1234.56, 2);
    expect(parseLocalizedNumber('€54,82')).toBeCloseTo(54.82, 2);
    expect(parseLocalizedNumber('1,250')).toBe(1250);
  });

  it('parses an English EAC Net Metering bill layout', () => {
    const sampleEnglishEacBill = `
      ELECTRICITY AUTHORITY OF CYPRUS
      ACCOUNT NUMBER: 1029384756
      ANALYSIS FOR THE PERIOD 15/11/2025 - 16/01/2026
      METER READINGS (kWh)
      Tariff   Present   Previous   %    kWh Consumption
      01 IMP   14520     13670     100%  850
      01 EXP   19210     18590     100%  620
      Electricity Generation
      Network Usage 850 kWh x €0,039300 €33,41
      Fuel Adjustment {0 kWh x €0,048500} €0,00
      Fixed Charges €8,94
      VAT 5% €2,12
      RES & Energy Conservation Fund €4,25
      TOTAL CURRENT CHARGES €48,72
      TOTAL AMOUNT DUE €48,72
      Net Metering Credit Balance: 410 kWh
    `;

    const parsed = parseEacBillText(sampleEnglishEacBill, undefined, 'EAC_Jan2026.pdf');

    expect(parsed.confidence).toBe('high');
    expect(parsed.startDate).toBe('2025-11-15');
    expect(parsed.endDate).toBe('2026-01-16');
    expect(parsed.importKwh).toBe(850);
    expect(parsed.meterImportPrev).toBe(13670);
    expect(parsed.meterImportCurr).toBe(14520);
    expect(parsed.exportKwh).toBe(620);
    expect(parsed.meterExportPrev).toBe(18590);
    expect(parsed.meterExportCurr).toBe(19210);
    expect(parsed.fuelAdjustmentRate).toBeCloseTo(0.0485, 4);
    expect(parsed.vatRate).toBeCloseTo(0.05, 4);
    expect(parsed.actualBillPaidEur).toBeCloseTo(48.72, 2);
    expect(parsed.bankedCreditsHintKwh).toBe(410);
  });

  it('parses a Greek ΑΗΚ Net Metering bill layout', () => {
    const sampleGreekAhkBill = `
      ΑΡΧΗ ΗΛΕΚΤΡΙΣΜΟΥ ΚΥΠΡΟΥ
      ΑΝΑΛΥΣΗ ΓΙΑ ΤΗΝ ΠΕΡΙΟΔΟ 15/04/2026 - 15/06/2026
      ΕΝΔΕΙΞΕΙΣ ΜΕΤΡΗΤΗ (kWh)
      1.8.0 ΕΙΣΑΓΩΓΗ 16210 15430 780
      2.8.0 ΕΞΑΓΩΓΗ 22890 21590 1300
      Αναπροσαρμογή Καυσίμων 0 kWh × €0,051200 €0,00
      ΦΠΑ (19%) €7,52
      ΤΡΕΧΟΥΣΕΣ ΧΡΕΩΣΕΙΣ €51,05
    `;

    const parsed = parseEacBillText(sampleGreekAhkBill, undefined, 'AHK_Jun2026.pdf');

    expect(parsed.confidence).toBe('high');
    expect(parsed.startDate).toBe('2026-04-15');
    expect(parsed.endDate).toBe('2026-06-15');
    expect(parsed.importKwh).toBe(780);
    expect(parsed.exportKwh).toBe(1300);
    expect(parsed.fuelAdjustmentRate).toBeCloseTo(0.0512, 4);
    expect(parsed.vatRate).toBeCloseTo(0.19, 4);
    expect(parsed.actualBillPaidEur).toBeCloseTo(51.05, 2);
  });

  it('correctly extracts 19% VAT (including 19.00% and 0% exempt rows) and does not confuse Total with VAT amount', () => {
    const sample19VatEacBill = `
      ELECTRICITY AUTHORITY OF CYPRUS
      ANALYSIS FOR THE PERIOD 10/01/2025 - 12/03/2025
      METER READINGS (kWh)
      01 IMP 10950 10000 100% 950
      01 EXP 14500 13900 100% 600
      Total Subject to VAT (19.00%) €46,76
      VAT @ 19.00% €8,88
      RES & Energy Conservation Fund (VAT 0.00%) €4,75
      Total Charges for the Period €60,39
      Amount Due €60,39
    `;

    const parsed = parseEacBillText(sample19VatEacBill, undefined, 'EAC_Mar2025_19VAT.pdf');

    expect(parsed.vatRate).toBeCloseTo(0.19, 4);
    expect(parsed.actualBillPaidEur).toBeCloseTo(60.39, 2);
    expect(parsed.importKwh).toBe(950);
    expect(parsed.exportKwh).toBe(600);
  });

  it('infers 19% VAT from Subtotal + VAT amounts when % sign is omitted and skips VAT on next line after Total', () => {
    const sampleImplicitVat = `
      ANALYSIS FOR THE PERIOD 12/03/2025 - 14/05/2025
      01 IMP 11700 10950 750
      01 EXP 15600 14500 1100
      Total Before VAT €38,85
      V.A.T. €7,38
      Total Current Charges €49,98
      V.A.T. €7,38
    `;

    const parsed = parseEacBillText(sampleImplicitVat, undefined, 'EAC_May2025.pdf');

    expect(parsed.vatRate).toBeCloseTo(0.19, 4);
    expect(parsed.actualBillPaidEur).toBeCloseTo(49.98, 2);
  });

  it('flags scanned image PDFs gracefully', () => {
    const parsed = parseEacBillText('   ', [], 'scanned.pdf');
    expect(parsed.isLikelyScanned).toBe(true);
    expect(parsed.confidence).toBe('low');
    expect(parsed.warnings.length).toBeGreaterThan(0);
  });
});

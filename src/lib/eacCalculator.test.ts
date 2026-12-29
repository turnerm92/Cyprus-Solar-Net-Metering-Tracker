import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EAC_TARIFF_01,
  computeBreakEvenSummary,
  computeEacBillBreakdown,
  computeLedger,
} from './eacCalculator';
import type { BillEntry, SystemConfig } from '../types';

const TEST_CONFIG: SystemConfig = {
  systemName: 'Test 5kWp',
  district: 'Nicosia',
  capacityKwp: 5,
  connectionDate: '2024-01-01',
  billingFrequency: 'bimonthly',
  grossInstallCost: 7000,
  governmentGrant: 1500,
  estimateSelfConsumptionWhenMissing: false,
  defaultSelfConsumptionRatio: 0.25,
  tariffDefaults: { ...DEFAULT_EAC_TARIFF_01 },
};

describe('Cyprus EAC Net Metering Calculator', () => {
  it('excludes RES levy from VAT and applies network fees to gross imports', () => {
    // Net billable energy = 0 kWh (covered by export credits), Gross import = 1000 kWh
    const bill = computeEacBillBreakdown(0, 1000, DEFAULT_EAC_TARIFF_01);

    expect(bill.energyCharge).toBe(0);
    expect(bill.fuelAdjustment).toBe(0);
    expect(bill.networkCharge).toBeCloseTo(39.3, 4);
    expect(bill.psoCharge).toBeCloseTo(0.51, 4);
    expect(bill.fixedCharges).toBeCloseTo(8.94, 4);

    const expectedVatable = 39.3 + 0.51 + 8.94;
    expect(bill.vatableSubtotal).toBeCloseTo(expectedVatable, 4);
    expect(bill.vatAmount).toBeCloseTo(expectedVatable * 0.05, 4);
    // RES levy is 1000 * 0.005 = €5.00, exempt from VAT
    expect(bill.resLevy).toBeCloseTo(5.0, 4);
    expect(bill.total).toBeCloseTo(expectedVatable * 1.05 + 5.0, 4);
  });

  it('banks surplus credits and resets unused credits at the 36-month cycle boundary', () => {
    const bills: BillEntry[] = [
      {
        id: '1',
        startDate: '2024-01-01',
        endDate: '2024-03-01',
        importKwh: 500,
        exportKwh: 900, // +400 surplus banked
      },
      {
        id: '2',
        startDate: '2024-03-01',
        endDate: '2024-05-01',
        importKwh: 700,
        exportKwh: 500, // needs 200 from bank -> 200 remaining
      },
      {
        id: '3',
        startDate: '2027-01-01',
        endDate: '2027-03-01', // Cycle 2 (> 36 months after 2024-01-01) -> 200 banked expires
        importKwh: 600,
        exportKwh: 400, // 200 net billable since banked expired!
      },
    ];

    const ledger = computeLedger(TEST_CONFIG, bills, []);

    expect(ledger[0].creditsClosingKwh).toBe(400);
    expect(ledger[0].netBillableEnergyKwh).toBe(0);

    expect(ledger[1].creditsOpeningKwh).toBe(400);
    expect(ledger[1].creditsUsedKwh).toBe(700);
    expect(ledger[1].creditsClosingKwh).toBe(200);
    expect(ledger[1].netBillableEnergyKwh).toBe(0);

    expect(ledger[2].cycleNumber).toBe(2);
    expect(ledger[2].creditsExpiredKwh).toBe(200);
    expect(ledger[2].creditsOpeningKwh).toBe(0);
    expect(ledger[2].netBillableEnergyKwh).toBe(200);
  });

  it('computes self-consumption from inverter total production and tracks break-even', () => {
    const bills: BillEntry[] = [
      {
        id: '1',
        startDate: '2024-04-01',
        endDate: '2024-06-01',
        importKwh: 800,
        exportKwh: 1200,
        solarProducedKwh: 1700, // 500 kWh self-consumed
      },
    ];

    const ledger = computeLedger(TEST_CONFIG, bills, []);
    expect(ledger[0].selfConsumedKwh).toBe(500);
    expect(ledger[0].totalConsumptionKwh).toBe(1300);
    expect(ledger[0].savingsEur).toBeGreaterThan(300);

    const summary = computeBreakEvenSummary(TEST_CONFIG, ledger, []);
    expect(summary.netInstallCost).toBe(5500);
    expect(summary.progressPercent).toBeGreaterThan(0);
    expect(summary.projectedBreakEvenDate).not.toBeNull();
  });
});

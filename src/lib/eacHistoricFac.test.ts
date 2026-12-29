import { describe, expect, it } from 'vitest';
import {
  EAC_ENERGY_RATE_BASE_300,
  EAC_ENERGY_RATE_BASE_600,
  lookupHistoricFac,
} from './eacHistoricFac';

describe('Official EAC Historic Low Voltage FAC Lookup', () => {
  it('applies the official 1-month offset for Bimonthly vs Monthly consumers', () => {
    // Official EAC sheet: Monthly Dec 2025 = Bimonthly Jan 2026 = 9.9308 c/kWh (Revised)
    const bimonthlyJan2026 = lookupHistoricFac('2026-01-16', 'bimonthly');
    expect(bimonthlyJan2026).not.toBeNull();
    expect(bimonthlyJan2026!.facCentsPerKwh).toBeCloseTo(9.9308, 4);
    expect(bimonthlyJan2026!.facEurPerKwh).toBeCloseTo(0.099308, 6);
    expect(bimonthlyJan2026!.isRevised).toBe(true);
    expect(bimonthlyJan2026!.baseFuelEurMt).toBe(300);
    expect(bimonthlyJan2026!.recommendedEnergyRateEurPerKwh).toBe(EAC_ENERGY_RATE_BASE_300);

    // Monthly Jan 2026 = 9.1808 c/kWh (Revised)
    const monthlyJan2026 = lookupHistoricFac('2026-01-31', 'monthly');
    expect(monthlyJan2026).not.toBeNull();
    expect(monthlyJan2026!.facCentsPerKwh).toBeCloseTo(9.1808, 4);
  });

  it('switches base energy regime cleanly at the April/May 2026 €300→€600/MT transition', () => {
    // Bimonthly April 2026 uses Monthly March 2026 -> €300/MT base, 7.4165 c/kWh
    const bimonthlyApr2026 = lookupHistoricFac('2026-04-15', 'bimonthly');
    expect(bimonthlyApr2026!.facCentsPerKwh).toBeCloseTo(7.4165, 4);
    expect(bimonthlyApr2026!.baseFuelEurMt).toBe(300);
    expect(bimonthlyApr2026!.recommendedEnergyRateEurPerKwh).toBe(EAC_ENERGY_RATE_BASE_300);

    // Bimonthly May 2026 uses Monthly April 2026 -> €600/MT base, 2.3796 c/kWh
    const bimonthlyMay2026 = lookupHistoricFac('2026-05-15', 'bimonthly');
    expect(bimonthlyMay2026!.facCentsPerKwh).toBeCloseTo(2.3796, 4);
    expect(bimonthlyMay2026!.baseFuelEurMt).toBe(600);
    expect(bimonthlyMay2026!.recommendedEnergyRateEurPerKwh).toBe(EAC_ENERGY_RATE_BASE_600);

    // Bimonthly Dec 2026 uses Monthly Nov 2026 -> €600/MT base, 9.6314 c/kWh
    const bimonthlyDec2026 = lookupHistoricFac('2026-12-15', 'bimonthly');
    expect(bimonthlyDec2026!.facCentsPerKwh).toBeCloseTo(9.6314, 4);
    expect(bimonthlyDec2026!.baseFuelEurMt).toBe(600);
  });

  it('supports pre-2023 unrevised Total FAC (including negative 2016 FACs) and custom future months', () => {
    // Bimonthly Apr 2016 = Monthly Mar 2016 = -2.8854 c/kWh
    const neg2016 = lookupHistoricFac('2016-04-10', 'bimonthly');
    expect(neg2016!.facCentsPerKwh).toBeCloseTo(-2.8854, 4);
    expect(neg2016!.isRevised).toBe(false);

    // Custom future 2027-01 entry
    const custom2027 = lookupHistoricFac('2027-01-15', 'bimonthly', { '2027-01': 8.45 });
    expect(custom2027!.facCentsPerKwh).toBeCloseTo(8.45, 4);
    expect(custom2027!.isCustom).toBe(true);
    expect(custom2027!.baseFuelEurMt).toBe(600);
  });
});

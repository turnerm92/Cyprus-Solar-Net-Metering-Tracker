import type { BillingFrequency } from '../types';

export interface HistoricFacRecord {
  /** Monthly consumer month (YYYY-MM) as published by EAC. Bimonthly consumers use the following month (M+1). */
  monthlyKey: string;
  /** Weighted average fuel price (€/MT) */
  fuelPriceEurMt: number;
  /** Low Voltage Total FAC (c/kWh) */
  totalCents: number;
  /** Low Voltage Revised Fuel Price (c/kWh) — billed on EAC domestic accounts from June 2023 onward */
  revisedCents?: number;
  /** Base fuel price reference (€300/MT through Mar 2026 monthly / Apr 2026 bimonthly; €600/MT from Apr 2026 monthly / May 2026 bimonthly) */
  baseFuelEurMt: 300 | 600;
}

export interface HistoricFacMatch {
  /** Effective FAC in €/kWh (uses Revised Fuel Price when present, otherwise Total) */
  facEurPerKwh: number;
  /** Effective FAC in c/kWh */
  facCentsPerKwh: number;
  /** Unrevised Total FAC in c/kWh */
  totalCentsPerKwh: number;
  /** True when the EAC Revised Fuel Price column is used (June 2023 monthly / July 2023 bimonthly onward) */
  isRevised: boolean;
  /** True if matched from user-added custom future months */
  isCustom: boolean;
  /** Base fuel price era (€300/MT vs €600/MT) */
  baseFuelEurMt: 300 | 600;
  /** Corresponding EAC Tariff 01 base Energy Generation rate (€/kWh): €0.1034 for €300/MT era, €0.1789 for €600/MT era */
  recommendedEnergyRateEurPerKwh: number;
  /** Matched EAC schedule month key (Monthly Consumers YYYY-MM) */
  sourceMonthKey: string;
  /** Human-readable billing month label, e.g. "Jan 2026 (Bimonthly)" */
  billingMonthLabel: string;
  /** Weighted average fuel price (€/MT) if available */
  fuelPriceEurMt?: number;
}

/** Pre-restructuring (€300/MT fuel baseline) EAC Tariff 01 Energy Generation charge (€/kWh) */
export const EAC_ENERGY_RATE_BASE_300 = 0.1034;
/** Post-April/May 2026 (€600/MT fuel baseline) EAC Tariff 01 Energy Generation charge (€/kWh) */
export const EAC_ENERGY_RATE_BASE_600 = 0.1789;

/**
 * Official EAC Cyprus Low Voltage Fuel Price Adjustment (FAC) history (2013–2026).
 * Indexed by Monthly Consumers month (`YYYY-MM`).
 * Per official EAC schedule, Bimonthly Consumers (standard domestic Tariff 01) for billing month M
 * use the Monthly Consumers entry for month M−1 (e.g. Bimonthly Jan 2026 = Monthly Dec 2025 = 9.9308 c/kWh).
 */
export const EAC_HISTORIC_FAC_LOW_VOLTAGE: readonly HistoricFacRecord[] = [
  // Dec 2012 -> Bimonthly Jan 2013
  { monthlyKey: '2012-12', fuelPriceEurMt: 562.10, totalCents: 6.9719, baseFuelEurMt: 300 },
  // 2013
  { monthlyKey: '2013-01', fuelPriceEurMt: 562.10, totalCents: 6.9719, baseFuelEurMt: 300 },
  { monthlyKey: '2013-02', fuelPriceEurMt: 591.60, totalCents: 6.9401, baseFuelEurMt: 300 },
  { monthlyKey: '2013-03', fuelPriceEurMt: 602.85, totalCents: 7.2078, baseFuelEurMt: 300 },
  { monthlyKey: '2013-04', fuelPriceEurMt: 603.95, totalCents: 7.2340, baseFuelEurMt: 300 },
  { monthlyKey: '2013-05', fuelPriceEurMt: 594.90, totalCents: 7.0186, baseFuelEurMt: 300 },
  { monthlyKey: '2013-06', fuelPriceEurMt: 577.30, totalCents: 6.5997, baseFuelEurMt: 300 },
  { monthlyKey: '2013-07', fuelPriceEurMt: 561.90, totalCents: 6.2332, baseFuelEurMt: 300 },
  { monthlyKey: '2013-08', fuelPriceEurMt: 546.75, totalCents: 5.8727, baseFuelEurMt: 300 },
  { monthlyKey: '2013-09', fuelPriceEurMt: 542.15, totalCents: 5.7632, baseFuelEurMt: 300 },
  { monthlyKey: '2013-10', fuelPriceEurMt: 537.35, totalCents: 5.6489, baseFuelEurMt: 300 },
  { monthlyKey: '2013-11', fuelPriceEurMt: 494.95, totalCents: 4.6398, baseFuelEurMt: 300 },
  { monthlyKey: '2013-12', fuelPriceEurMt: 489.20, totalCents: 4.5030, baseFuelEurMt: 300 },
  // 2014
  { monthlyKey: '2014-01', fuelPriceEurMt: 503.30, totalCents: 4.8385, baseFuelEurMt: 300 },
  { monthlyKey: '2014-02', fuelPriceEurMt: 494.15, totalCents: 4.6208, baseFuelEurMt: 300 },
  { monthlyKey: '2014-03', fuelPriceEurMt: 506.00, totalCents: 4.9028, baseFuelEurMt: 300 },
  { monthlyKey: '2014-04', fuelPriceEurMt: 493.05, totalCents: 4.5946, baseFuelEurMt: 300 },
  { monthlyKey: '2014-05', fuelPriceEurMt: 497.10, totalCents: 4.6910, baseFuelEurMt: 300 },
  { monthlyKey: '2014-06', fuelPriceEurMt: 515.75, totalCents: 5.1349, baseFuelEurMt: 300 },
  { monthlyKey: '2014-07', fuelPriceEurMt: 532.90, totalCents: 5.5430, baseFuelEurMt: 300 },
  { monthlyKey: '2014-08', fuelPriceEurMt: 527.60, totalCents: 5.4169, baseFuelEurMt: 300 },
  { monthlyKey: '2014-09', fuelPriceEurMt: 517.05, totalCents: 5.1658, baseFuelEurMt: 300 },
  { monthlyKey: '2014-10', fuelPriceEurMt: 512.80, totalCents: 5.0646, baseFuelEurMt: 300 },
  { monthlyKey: '2014-11', fuelPriceEurMt: 458.45, totalCents: 3.7711, baseFuelEurMt: 300 },
  { monthlyKey: '2014-12', fuelPriceEurMt: 458.10, totalCents: 3.7628, baseFuelEurMt: 300 },
  // 2015
  { monthlyKey: '2015-01', fuelPriceEurMt: 405.95, totalCents: 2.5216, baseFuelEurMt: 300 },
  { monthlyKey: '2015-02', fuelPriceEurMt: 348.65, totalCents: 1.1579, baseFuelEurMt: 300 },
  { monthlyKey: '2015-03', fuelPriceEurMt: 340.50, totalCents: 0.9639, baseFuelEurMt: 300 },
  { monthlyKey: '2015-04', fuelPriceEurMt: 327.35, totalCents: 0.6509, baseFuelEurMt: 300 },
  { monthlyKey: '2015-05', fuelPriceEurMt: 320.20, totalCents: 0.4808, baseFuelEurMt: 300 },
  { monthlyKey: '2015-06', fuelPriceEurMt: 333.40, totalCents: 0.8350, baseFuelEurMt: 300 },
  { monthlyKey: '2015-07', fuelPriceEurMt: 329.80, totalCents: 0.7450, baseFuelEurMt: 300 },
  { monthlyKey: '2015-08', fuelPriceEurMt: 355.95, totalCents: 1.4099, baseFuelEurMt: 300 },
  { monthlyKey: '2015-09', fuelPriceEurMt: 310.90, totalCents: 0.2747, baseFuelEurMt: 300 },
  { monthlyKey: '2015-10', fuelPriceEurMt: 306.95, totalCents: 0.1751, baseFuelEurMt: 300 },
  { monthlyKey: '2015-11', fuelPriceEurMt: 279.25, totalCents: -0.5229, baseFuelEurMt: 300 },
  { monthlyKey: '2015-12', fuelPriceEurMt: 279.60, totalCents: -0.5141, baseFuelEurMt: 300 },
  // 2016
  { monthlyKey: '2016-01', fuelPriceEurMt: 237.75, totalCents: -1.5687, baseFuelEurMt: 300 },
  { monthlyKey: '2016-02', fuelPriceEurMt: 227.20, totalCents: -1.8346, baseFuelEurMt: 300 },
  { monthlyKey: '2016-03', fuelPriceEurMt: 185.50, totalCents: -2.8854, baseFuelEurMt: 300 },
  { monthlyKey: '2016-04', fuelPriceEurMt: 206.40, totalCents: -2.3587, baseFuelEurMt: 300 },
  { monthlyKey: '2016-05', fuelPriceEurMt: 196.95, totalCents: -2.5969, baseFuelEurMt: 300 },
  { monthlyKey: '2016-06', fuelPriceEurMt: 213.70, totalCents: -2.1748, baseFuelEurMt: 300 },
  { monthlyKey: '2016-07', fuelPriceEurMt: 260.75, totalCents: -0.9891, baseFuelEurMt: 300 },
  { monthlyKey: '2016-08', fuelPriceEurMt: 263.75, totalCents: -0.9135, baseFuelEurMt: 300 },
  { monthlyKey: '2016-09', fuelPriceEurMt: 271.00, totalCents: -0.7308, baseFuelEurMt: 300 },
  { monthlyKey: '2016-10', fuelPriceEurMt: 276.05, totalCents: -0.6035, baseFuelEurMt: 300 },
  { monthlyKey: '2016-11', fuelPriceEurMt: 301.35, totalCents: 0.0340, baseFuelEurMt: 300 },
  { monthlyKey: '2016-12', fuelPriceEurMt: 297.75, totalCents: -0.0567, baseFuelEurMt: 300 },
  // 2017
  { monthlyKey: '2017-01', fuelPriceEurMt: 324.75, totalCents: 0.6237, baseFuelEurMt: 300 },
  { monthlyKey: '2017-02', fuelPriceEurMt: 356.85, totalCents: 1.4554, baseFuelEurMt: 300 },
  { monthlyKey: '2017-03', fuelPriceEurMt: 362.05, totalCents: 1.5885, baseFuelEurMt: 300 },
  { monthlyKey: '2017-04', fuelPriceEurMt: 339.05, totalCents: 0.9997, baseFuelEurMt: 300 },
  { monthlyKey: '2017-05', fuelPriceEurMt: 340.20, totalCents: 1.0291, baseFuelEurMt: 300 },
  { monthlyKey: '2017-06', fuelPriceEurMt: 319.55, totalCents: 0.5005, baseFuelEurMt: 300 },
  { monthlyKey: '2017-07', fuelPriceEurMt: 324.85, totalCents: 0.6362, baseFuelEurMt: 300 },
  { monthlyKey: '2017-08', fuelPriceEurMt: 318.20, totalCents: 0.4186, baseFuelEurMt: 300 },
  { monthlyKey: '2017-09', fuelPriceEurMt: 314.70, totalCents: 0.3381, baseFuelEurMt: 300 },
  { monthlyKey: '2017-10', fuelPriceEurMt: 327.00, totalCents: 0.6210, baseFuelEurMt: 300 },
  { monthlyKey: '2017-11', fuelPriceEurMt: 318.20, totalCents: 0.4186, baseFuelEurMt: 300 },
  { monthlyKey: '2017-12', fuelPriceEurMt: 332.95, totalCents: 0.7579, baseFuelEurMt: 300 },
  // 2018
  { monthlyKey: '2018-01', fuelPriceEurMt: 347.75, totalCents: 1.0983, baseFuelEurMt: 300 },
  { monthlyKey: '2018-02', fuelPriceEurMt: 347.88, totalCents: 1.1701, baseFuelEurMt: 300 },
  { monthlyKey: '2018-03', fuelPriceEurMt: 356.29, totalCents: 1.3756, baseFuelEurMt: 300 },
  { monthlyKey: '2018-04', fuelPriceEurMt: 363.31, totalCents: 1.5472, baseFuelEurMt: 300 },
  { monthlyKey: '2018-05', fuelPriceEurMt: 391.92, totalCents: 2.2463, baseFuelEurMt: 300 },
  { monthlyKey: '2018-06', fuelPriceEurMt: 394.42, totalCents: 2.3074, baseFuelEurMt: 300 },
  { monthlyKey: '2018-07', fuelPriceEurMt: 409.36, totalCents: 2.7949, baseFuelEurMt: 300 },
  { monthlyKey: '2018-08', fuelPriceEurMt: 460.37, totalCents: 4.0986, baseFuelEurMt: 300 },
  { monthlyKey: '2018-09', fuelPriceEurMt: 455.47, totalCents: 3.9733, baseFuelEurMt: 300 },
  { monthlyKey: '2018-10', fuelPriceEurMt: 484.29, totalCents: 4.7099, baseFuelEurMt: 300 },
  { monthlyKey: '2018-11', fuelPriceEurMt: 505.47, totalCents: 5.2512, baseFuelEurMt: 300 },
  { monthlyKey: '2018-12', fuelPriceEurMt: 496.81, totalCents: 5.0299, baseFuelEurMt: 300 },
  // 2019
  { monthlyKey: '2019-01', fuelPriceEurMt: 439.15, totalCents: 3.4321, baseFuelEurMt: 300 },
  { monthlyKey: '2019-02', fuelPriceEurMt: 433.24, totalCents: 3.2864, baseFuelEurMt: 300 },
  { monthlyKey: '2019-03', fuelPriceEurMt: 420.39, totalCents: 2.9694, baseFuelEurMt: 300 },
  { monthlyKey: '2019-04', fuelPriceEurMt: 429.60, totalCents: 3.1966, baseFuelEurMt: 300 },
  { monthlyKey: '2019-05', fuelPriceEurMt: 467.97, totalCents: 4.1430, baseFuelEurMt: 300 },
  { monthlyKey: '2019-06', fuelPriceEurMt: 471.41, totalCents: 4.2278, baseFuelEurMt: 300 },
  { monthlyKey: '2019-07', fuelPriceEurMt: 433.97, totalCents: 3.1775, baseFuelEurMt: 300 },
  { monthlyKey: '2019-08', fuelPriceEurMt: 457.92, totalCents: 3.7455, baseFuelEurMt: 300 },
  { monthlyKey: '2019-09', fuelPriceEurMt: 479.40, totalCents: 4.2550, baseFuelEurMt: 300 },
  { monthlyKey: '2019-10', fuelPriceEurMt: 497.16, totalCents: 4.6762, baseFuelEurMt: 300 },
  { monthlyKey: '2019-11', fuelPriceEurMt: 485.64, totalCents: 4.4030, baseFuelEurMt: 300 },
  { monthlyKey: '2019-12', fuelPriceEurMt: 487.54, totalCents: 4.4481, baseFuelEurMt: 300 },
  // 2020
  { monthlyKey: '2020-01', fuelPriceEurMt: 481.63, totalCents: 4.2916, baseFuelEurMt: 300 },
  { monthlyKey: '2020-02', fuelPriceEurMt: 505.02, totalCents: 4.8442, baseFuelEurMt: 300 },
  { monthlyKey: '2020-03', fuelPriceEurMt: 501.73, totalCents: 4.7665, baseFuelEurMt: 300 },
  { monthlyKey: '2020-04', fuelPriceEurMt: 479.04, totalCents: 4.2304, baseFuelEurMt: 300 },
  { monthlyKey: '2020-05', fuelPriceEurMt: 449.12, totalCents: 3.5234, baseFuelEurMt: 300 },
  { monthlyKey: '2020-06', fuelPriceEurMt: 367.01, totalCents: 1.5833, baseFuelEurMt: 300 },
  { monthlyKey: '2020-07', fuelPriceEurMt: 335.41, totalCents: 0.8035, baseFuelEurMt: 300 },
  { monthlyKey: '2020-08', fuelPriceEurMt: 329.81, totalCents: 0.6764, baseFuelEurMt: 300 },
  { monthlyKey: '2020-09', fuelPriceEurMt: 334.59, totalCents: 0.7848, baseFuelEurMt: 300 },
  { monthlyKey: '2020-10', fuelPriceEurMt: 365.10, totalCents: 1.4771, baseFuelEurMt: 300 },
  { monthlyKey: '2020-11', fuelPriceEurMt: 383.66, totalCents: 1.8982, baseFuelEurMt: 300 },
  { monthlyKey: '2020-12', fuelPriceEurMt: 393.35, totalCents: 2.1181, baseFuelEurMt: 300 },
  // 2021
  { monthlyKey: '2021-01', fuelPriceEurMt: 376.47, totalCents: 1.7351, baseFuelEurMt: 300 },
  { monthlyKey: '2021-02', fuelPriceEurMt: 394.22, totalCents: 2.1379, baseFuelEurMt: 300 },
  { monthlyKey: '2021-03', fuelPriceEurMt: 463.24, totalCents: 3.7039, baseFuelEurMt: 300 },
  { monthlyKey: '2021-04', fuelPriceEurMt: 472.31, totalCents: 3.9097, baseFuelEurMt: 300 },
  { monthlyKey: '2021-05', fuelPriceEurMt: 511.12, totalCents: 4.7903, baseFuelEurMt: 300 },
  { monthlyKey: '2021-06', fuelPriceEurMt: 521.31, totalCents: 5.0215, baseFuelEurMt: 300 },
  { monthlyKey: '2021-07', fuelPriceEurMt: 510.42, totalCents: 4.8531, baseFuelEurMt: 300 },
  { monthlyKey: '2021-08', fuelPriceEurMt: 501.69, totalCents: 4.6518, baseFuelEurMt: 300 },
  { monthlyKey: '2021-09', fuelPriceEurMt: 549.06, totalCents: 5.7443, baseFuelEurMt: 300 },
  { monthlyKey: '2021-10', fuelPriceEurMt: 705.16, totalCents: 9.3446, baseFuelEurMt: 300 },
  { monthlyKey: '2021-11', fuelPriceEurMt: 784.59, totalCents: 11.1766, baseFuelEurMt: 300 },
  { monthlyKey: '2021-12', fuelPriceEurMt: 762.96, totalCents: 10.6777, baseFuelEurMt: 300 },
  // 2022
  { monthlyKey: '2022-01', fuelPriceEurMt: 716.93, totalCents: 9.3738, baseFuelEurMt: 300 },
  { monthlyKey: '2022-02', fuelPriceEurMt: 687.06, totalCents: 8.7023, baseFuelEurMt: 300 },
  { monthlyKey: '2022-03', fuelPriceEurMt: 845.40, totalCents: 12.2622, baseFuelEurMt: 300 },
  { monthlyKey: '2022-04', fuelPriceEurMt: 873.58, totalCents: 12.8958, baseFuelEurMt: 300 },
  { monthlyKey: '2022-05', fuelPriceEurMt: 930.29, totalCents: 14.1708, baseFuelEurMt: 300 },
  { monthlyKey: '2022-06', fuelPriceEurMt: 1061.50, totalCents: 18.5128, baseFuelEurMt: 300 },
  { monthlyKey: '2022-07', fuelPriceEurMt: 1050.80, totalCents: 18.2527, baseFuelEurMt: 300 },
  { monthlyKey: '2022-08', fuelPriceEurMt: 1049.47, totalCents: 18.2204, baseFuelEurMt: 300 },
  { monthlyKey: '2022-09', fuelPriceEurMt: 997.33, totalCents: 16.9528, baseFuelEurMt: 300 },
  { monthlyKey: '2022-10', fuelPriceEurMt: 980.80, totalCents: 16.5509, baseFuelEurMt: 300 },
  { monthlyKey: '2022-11', fuelPriceEurMt: 974.54, totalCents: 16.3987, baseFuelEurMt: 300 },
  { monthlyKey: '2022-12', fuelPriceEurMt: 975.02, totalCents: 16.4104, baseFuelEurMt: 300 },
  // 2023 (Revised Fuel Price begins June 2023 monthly / July 2023 bimonthly)
  { monthlyKey: '2023-01', fuelPriceEurMt: 910.36, totalCents: 16.1440, baseFuelEurMt: 300 },
  { monthlyKey: '2023-02', fuelPriceEurMt: 931.11, totalCents: 16.6929, baseFuelEurMt: 300 },
  { monthlyKey: '2023-03', fuelPriceEurMt: 869.06, totalCents: 15.0516, baseFuelEurMt: 300 },
  { monthlyKey: '2023-04', fuelPriceEurMt: 889.71, totalCents: 15.5978, baseFuelEurMt: 300 },
  { monthlyKey: '2023-05', fuelPriceEurMt: 835.80, totalCents: 14.1719, baseFuelEurMt: 300 },
  { monthlyKey: '2023-06', fuelPriceEurMt: 837.94, totalCents: 14.2285, revisedCents: 13.1683, baseFuelEurMt: 300 },
  { monthlyKey: '2023-07', fuelPriceEurMt: 830.29, totalCents: 13.5033, revisedCents: 12.6639, baseFuelEurMt: 300 },
  { monthlyKey: '2023-08', fuelPriceEurMt: 849.72, totalCents: 13.9981, revisedCents: 12.9785, baseFuelEurMt: 300 },
  { monthlyKey: '2023-09', fuelPriceEurMt: 877.44, totalCents: 14.7039, revisedCents: 13.9408, baseFuelEurMt: 300 },
  { monthlyKey: '2023-10', fuelPriceEurMt: 931.84, totalCents: 16.0892, revisedCents: 15.1222, baseFuelEurMt: 300 },
  { monthlyKey: '2023-11', fuelPriceEurMt: 879.87, totalCents: 14.7658, revisedCents: 13.7878, baseFuelEurMt: 300 },
  { monthlyKey: '2023-12', fuelPriceEurMt: 846.42, totalCents: 13.9140, revisedCents: 12.5110, baseFuelEurMt: 300 },
  // 2024
  { monthlyKey: '2024-01', fuelPriceEurMt: 813.57, totalCents: 12.7540, revisedCents: 11.7044, baseFuelEurMt: 300 },
  { monthlyKey: '2024-02', fuelPriceEurMt: 777.45, totalCents: 11.8570, revisedCents: 10.6918, baseFuelEurMt: 300 },
  { monthlyKey: '2024-03', fuelPriceEurMt: 795.31, totalCents: 12.3005, revisedCents: 11.3613, baseFuelEurMt: 300 },
  { monthlyKey: '2024-04', fuelPriceEurMt: 805.95, totalCents: 12.5648, revisedCents: 11.5393, baseFuelEurMt: 300 },
  { monthlyKey: '2024-05', fuelPriceEurMt: 820.90, totalCents: 12.9360, revisedCents: 11.9931, baseFuelEurMt: 300 },
  { monthlyKey: '2024-06', fuelPriceEurMt: 821.68, totalCents: 12.9554, revisedCents: 12.0617, baseFuelEurMt: 300 },
  { monthlyKey: '2024-07', fuelPriceEurMt: 810.67, totalCents: 12.6171, revisedCents: 11.9031, baseFuelEurMt: 300 },
  { monthlyKey: '2024-08', fuelPriceEurMt: 816.57, totalCents: 12.7629, revisedCents: 11.9689, baseFuelEurMt: 300 },
  { monthlyKey: '2024-09', fuelPriceEurMt: 782.16, totalCents: 11.9127, revisedCents: 11.4339, baseFuelEurMt: 300 },
  { monthlyKey: '2024-10', fuelPriceEurMt: 751.87, totalCents: 11.1644, revisedCents: 10.6607, baseFuelEurMt: 300 },
  { monthlyKey: '2024-11', fuelPriceEurMt: 760.08, totalCents: 11.3672, revisedCents: 10.7888, baseFuelEurMt: 300 },
  { monthlyKey: '2024-12', fuelPriceEurMt: 753.39, totalCents: 11.2019, revisedCents: 10.2736, baseFuelEurMt: 300 },
  // 2025
  { monthlyKey: '2025-01', fuelPriceEurMt: 792.65, totalCents: 11.5980, revisedCents: 10.4065, baseFuelEurMt: 300 },
  { monthlyKey: '2025-02', fuelPriceEurMt: 804.36, totalCents: 11.8736, revisedCents: 10.4070, baseFuelEurMt: 300 },
  { monthlyKey: '2025-03', fuelPriceEurMt: 787.15, totalCents: 11.4685, revisedCents: 10.3813, baseFuelEurMt: 300 },
  { monthlyKey: '2025-04', fuelPriceEurMt: 754.06, totalCents: 11.8092, revisedCents: 10.6249, baseFuelEurMt: 300 },
  { monthlyKey: '2025-05', fuelPriceEurMt: 746.36, totalCents: 11.6089, revisedCents: 10.5918, baseFuelEurMt: 300 },
  { monthlyKey: '2025-06', fuelPriceEurMt: 720.89, totalCents: 10.9465, revisedCents: 10.1488, baseFuelEurMt: 300 },
  { monthlyKey: '2025-07', fuelPriceEurMt: 694.67, totalCents: 10.1233, revisedCents: 9.4893, baseFuelEurMt: 300 },
  { monthlyKey: '2025-08', fuelPriceEurMt: 707.39, totalCents: 10.4496, revisedCents: 9.7579, baseFuelEurMt: 300 },
  { monthlyKey: '2025-09', fuelPriceEurMt: 721.25, totalCents: 10.8051, revisedCents: 10.2498, baseFuelEurMt: 300 },
  { monthlyKey: '2025-10', fuelPriceEurMt: 720.93, totalCents: 10.7969, revisedCents: 10.1962, baseFuelEurMt: 300 },
  { monthlyKey: '2025-11', fuelPriceEurMt: 713.43, totalCents: 10.6045, revisedCents: 9.9074, baseFuelEurMt: 300 },
  { monthlyKey: '2025-12', fuelPriceEurMt: 727.89, totalCents: 10.9754, revisedCents: 9.9308, baseFuelEurMt: 300 },
  // 2026 (Base fuel price shifted from €300/MT to €600/MT starting Apr 2026 monthly / May 2026 bimonthly)
  { monthlyKey: '2026-01', fuelPriceEurMt: 695.56, totalCents: 10.1461, revisedCents: 9.1808, baseFuelEurMt: 300 },
  { monthlyKey: '2026-02', fuelPriceEurMt: 641.16, totalCents: 8.7508, revisedCents: 8.0159, baseFuelEurMt: 300 },
  { monthlyKey: '2026-03', fuelPriceEurMt: 621.39, totalCents: 8.2437, revisedCents: 7.4165, baseFuelEurMt: 300 },
  { monthlyKey: '2026-04', fuelPriceEurMt: 701.74, totalCents: 2.6701, revisedCents: 2.3796, baseFuelEurMt: 600 },
  { monthlyKey: '2026-05', fuelPriceEurMt: 751.90, totalCents: 3.9865, revisedCents: 3.6074, baseFuelEurMt: 600 },
  { monthlyKey: '2026-06', fuelPriceEurMt: 818.65, totalCents: 5.7383, revisedCents: 5.2465, baseFuelEurMt: 600 },
  { monthlyKey: '2026-07', fuelPriceEurMt: 795.83, totalCents: 5.2007, revisedCents: 4.8543, baseFuelEurMt: 600 },
  { monthlyKey: '2026-08', fuelPriceEurMt: 868.63, totalCents: 7.1340, revisedCents: 6.7552, baseFuelEurMt: 600 },
  { monthlyKey: '2026-09', fuelPriceEurMt: 915.50, totalCents: 8.3787, revisedCents: 8.0151, baseFuelEurMt: 600 },
  { monthlyKey: '2026-10', fuelPriceEurMt: 991.36, totalCents: 10.3933, revisedCents: 9.7312, baseFuelEurMt: 600 },
  { monthlyKey: '2026-11', fuelPriceEurMt: 983.33, totalCents: 10.1801, revisedCents: 9.6314, baseFuelEurMt: 600 },
];

const FAC_BY_MONTHLY_KEY = new Map<string, HistoricFacRecord>(
  EAC_HISTORIC_FAC_LOW_VOLTAGE.map((r) => [r.monthlyKey, r]),
);

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const d = new Date(Date.UTC(y || 2026, (m || 1) - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatYearMonthShort(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const d = new Date(Date.UTC(y || 2026, (m || 1) - 1, 1));
  return new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

/**
 * Looks up the official EAC Low Voltage FAC for a bill ending on `endDate` (YYYY-MM-DD).
 * - Bimonthly consumers (standard EAC domestic): billing month M uses Monthly Consumers entry for M−1.
 * - Monthly consumers: billing month M uses Monthly Consumers entry for M.
 * - Custom overrides (stored as cents/kWh keyed by billing month YYYY-MM) take precedence so users can add 2027+ months.
 */
export function lookupHistoricFac(
  endDate: string,
  billingFrequency: BillingFrequency,
  customFacCentsByMonth?: Record<string, number>,
): HistoricFacMatch | null {
  if (!endDate || !/^\d{4}-\d{2}/.test(endDate)) return null;
  const billingMonthKey = endDate.slice(0, 7);
  const freqLabel = billingFrequency === 'monthly' ? 'Monthly' : 'Bimonthly';

  // 1. Check user-added custom months (keyed by billing month YYYY-MM)
  if (customFacCentsByMonth && typeof customFacCentsByMonth[billingMonthKey] === 'number') {
    const cents = customFacCentsByMonth[billingMonthKey];
    const isBase600 =
      billingFrequency === 'bimonthly'
        ? billingMonthKey >= '2026-05'
        : billingMonthKey >= '2026-04';
    return {
      facEurPerKwh: Number((cents / 100).toFixed(6)),
      facCentsPerKwh: Number(cents.toFixed(4)),
      totalCentsPerKwh: Number(cents.toFixed(4)),
      isRevised: true,
      isCustom: true,
      baseFuelEurMt: isBase600 ? 600 : 300,
      recommendedEnergyRateEurPerKwh: isBase600
        ? EAC_ENERGY_RATE_BASE_600
        : EAC_ENERGY_RATE_BASE_300,
      sourceMonthKey: billingMonthKey,
      billingMonthLabel: `${formatYearMonthShort(billingMonthKey)} (${freqLabel})`,
    };
  }

  // 2. Map billing month to EAC Monthly Consumers key
  const sourceMonthKey =
    billingFrequency === 'bimonthly'
      ? shiftYearMonth(billingMonthKey, -1)
      : billingMonthKey;

  const rec = FAC_BY_MONTHLY_KEY.get(sourceMonthKey);
  if (!rec) return null;

  const effectiveCents = rec.revisedCents ?? rec.totalCents;
  return {
    facEurPerKwh: Number((effectiveCents / 100).toFixed(6)),
    facCentsPerKwh: Number(effectiveCents.toFixed(4)),
    totalCentsPerKwh: rec.totalCents,
    isRevised: rec.revisedCents !== undefined,
    isCustom: false,
    baseFuelEurMt: rec.baseFuelEurMt,
    recommendedEnergyRateEurPerKwh:
      rec.baseFuelEurMt === 600 ? EAC_ENERGY_RATE_BASE_600 : EAC_ENERGY_RATE_BASE_300,
    sourceMonthKey,
    billingMonthLabel: `${formatYearMonthShort(billingMonthKey)} (${freqLabel})`,
    fuelPriceEurMt: rec.fuelPriceEurMt,
  };
}

/**
 * Returns rows for a given year (e.g. 2026) formatted for display in Settings.
 */
export function getHistoricFacRowsForYear(year: number): Array<{
  monthlyKey: string;
  bimonthlyKey: string;
  monthlyLabel: string;
  bimonthlyLabel: string;
  fuelPriceEurMt: number;
  totalCents: number;
  revisedCents?: number;
  effectiveCents: number;
  baseFuelEurMt: 300 | 600;
}> {
  const prefix = `${year}-`;
  return EAC_HISTORIC_FAC_LOW_VOLTAGE.filter(
    (r) => r.monthlyKey.startsWith(prefix) || shiftYearMonth(r.monthlyKey, 1).startsWith(prefix),
  )
    .filter((r) => shiftYearMonth(r.monthlyKey, 1).startsWith(prefix))
    .map((r) => {
      const bimonthlyKey = shiftYearMonth(r.monthlyKey, 1);
      return {
        monthlyKey: r.monthlyKey,
        bimonthlyKey,
        monthlyLabel: formatYearMonthShort(r.monthlyKey),
        bimonthlyLabel: formatYearMonthShort(bimonthlyKey),
        fuelPriceEurMt: r.fuelPriceEurMt,
        totalCents: r.totalCents,
        revisedCents: r.revisedCents,
        effectiveCents: r.revisedCents ?? r.totalCents,
        baseFuelEurMt: r.baseFuelEurMt,
      };
    });
}

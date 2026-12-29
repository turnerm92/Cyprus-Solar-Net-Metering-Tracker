export type CyprusDistrict = 'Nicosia' | 'Limassol' | 'Larnaca' | 'Paphos' | 'Famagusta';

export type BillingFrequency = 'bimonthly' | 'monthly';

export interface TariffRates {
  /** EAC Tariff 01 base energy generation charge (€/kWh) */
  energyRate: number;
  /** EAC Network usage charge applied to gross imported kWh (€/kWh) */
  networkRate: number;
  /** EAC Ancillary services charge applied to gross imported kWh (€/kWh) */
  ancillaryRate: number;
  /** Public Service Obligations (€/kWh) */
  psoRate: number;
  /** RES & Energy Conservation Fund levy (€/kWh) — VAT exempt in Cyprus */
  resLevyRate: number;
  /** Monthly variable Fuel Adjustment Clause (€/kWh) */
  fuelAdjustmentRate: number;
  /** Fixed electricity supply charge per billing period (€) */
  supplyFixedCharge: number;
  /** Fixed meter data management charge per billing period (€) */
  meterDataCharge: number;
  /** VAT rate as decimal (e.g. 0.05 for 5%, 0.19 for 19%) */
  vatRate: number;
}

export interface SystemConfig {
  systemName: string;
  district: CyprusDistrict;
  capacityKwp: number;
  /** Date EAC connected the bidirectional meter (anchors 36-month net metering credit cycles) */
  connectionDate: string; // YYYY-MM-DD
  billingFrequency: BillingFrequency;
  grossInstallCost: number;
  /** Cyprus RES Fund grant / subsidy received (€) */
  governmentGrant: number;
  /** Whether to estimate self-consumption when inverter production isn't entered */
  estimateSelfConsumptionWhenMissing: boolean;
  /** Estimated share of total solar production consumed directly on-site (0..0.8), used only if inverter kWh is omitted */
  defaultSelfConsumptionRatio: number;
  /** Optional notes (inverter model, installer, warranty) */
  notes?: string;
  /** Automatically apply official EAC Low Voltage historic FAC (2013-2026) based on bill period */
  autoApplyHistoricFac?: boolean;
  /** User-added custom/future monthly FAC overrides in c/kWh keyed by billing month YYYY-MM */
  customHistoricFacCents?: Record<string, number>;
  tariffDefaults: TariffRates;
}

export interface ExtraExpense {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number;
  category: 'maintenance' | 'hardware' | 'fees' | 'other';
}

export interface BillEntry {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  /** Gross kWh imported from EAC grid (register 1.8.0) */
  importKwh: number;
  /** Gross kWh exported to EAC grid (register 2.8.0) */
  exportKwh: number;
  /** Optional cumulative smart meter readings */
  meterImportPrev?: number;
  meterImportCurr?: number;
  meterExportPrev?: number;
  meterExportCurr?: number;
  /** Optional total inverter generation kWh for this period */
  solarProducedKwh?: number;
  /** Optional actual EAC invoice amount paid (€) */
  actualBillPaidEur?: number;
  /** Per-bill overrides (e.g. that period's exact Fuel Adjustment Clause or VAT %) */
  tariffOverride?: Partial<TariffRates>;
  notes?: string;
}

export interface BillBreakdown {
  energyCharge: number;
  fuelAdjustment: number;
  networkCharge: number;
  ancillaryCharge: number;
  psoCharge: number;
  fixedCharges: number;
  vatableSubtotal: number;
  vatAmount: number;
  resLevy: number;
  total: number;
}

export interface ComputedBill {
  entry: BillEntry;
  rates: TariffRates;
  daysInPeriod: number;
  periodLabel: string;
  selfConsumedKwh: number;
  selfConsumptionEstimated: boolean;
  totalSolarProducedKwh: number;
  totalConsumptionKwh: number;
  /** 1-indexed 36-month net metering cycle */
  cycleNumber: number;
  creditsOpeningKwh: number;
  creditsUsedKwh: number;
  netBillableEnergyKwh: number;
  creditsExpiredKwh: number;
  creditsClosingKwh: number;
  calculatedNetMeteringBill: BillBreakdown;
  counterfactualNoSolarBill: BillBreakdown;
  effectivePaidEur: number;
  isActualPaidOverridden: boolean;
  savingsEur: number;
  selfConsumptionSavingsEur: number;
  netMeteringOffsetSavingsEur: number;
  cumulativeSavingsBeforeExpensesEur: number;
  cumulativeExpensesEur: number;
  cumulativeNetSavingsEur: number;
  /** Cumulative net savings minus net installation cost (€0 = break-even) */
  netPositionEur: number;
  co2AvoidedKg: number;
}

export interface ProjectionPoint {
  date: string;
  label: string;
  actualCumulativeSavings?: number;
  projectedCumulativeSavings?: number;
  targetCost: number;
  isBreakEvenPoint?: boolean;
}

export interface BreakEvenSummary {
  netInstallCost: number;
  totalExtraExpenses: number;
  totalCostBasis: number;
  totalActualPaidEur: number;
  totalCounterfactualEur: number;
  totalGrossSavingsEur: number;
  cumulativeNetSavingsEur: number;
  remainingToBreakEvenEur: number;
  progressPercent: number;
  hasBrokenEven: boolean;
  breakEvenDate: string | null;
  projectedBreakEvenDate: string | null;
  estimatedMonthsRemaining: number | null;
  estimatedTotalPaybackYears: number | null;
  annualizedSavingsEur: number;
  annualizedRoiPercent: number;
  effectiveSavingsPerKwh: number;
  averageBillPaidEur: number;
  averageCounterfactualBillEur: number;
  totalImportKwh: number;
  totalExportKwh: number;
  totalSelfConsumedKwh: number;
  totalSolarGeneratedKwh: number;
  totalConsumptionKwh: number;
  totalCo2AvoidedKg: number;
  currentBankedCreditsKwh: number;
  totalExpiredCreditsKwh: number;
  nextCreditResetDate: string;
  daysUntilCreditReset: number;
  creditExpiryRisk: 'none' | 'low' | 'medium' | 'high';
  projectionSeries: ProjectionPoint[];
}

export interface AppState {
  config: SystemConfig;
  bills: BillEntry[];
  expenses: ExtraExpense[];
  isDemoMode: boolean;
}

import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calculator, RotateCcw, Sliders, Sparkles } from 'lucide-react';
import type { BreakEvenSummary, SystemConfig } from '../types';
import {
  addMonthsUtc,
  computeEacBillBreakdown,
  formatIsoDate,
  formatMonthYear,
  parseIsoDate,
} from '../lib/eacCalculator';
import { formatEur, formatKwh, formatNumber } from '../lib/formatters';

interface SimulatorViewProps {
  config: SystemConfig;
  summary: BreakEvenSummary;
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({ config, summary }) => {
  // What-If Break-Even Lab Controls
  const [simVatPercent, setSimVatPercent] = useState<number>(
    Number((config.tariffDefaults.vatRate * 100).toFixed(1)),
  );
  const [simFacCents, setSimFacCents] = useState<number>(
    Number((config.tariffDefaults.fuelAdjustmentRate * 100).toFixed(2)),
  );
  const [annualTariffInflation, setAnnualTariffInflation] = useState<number>(2.5);
  const [selfConsumptionBoostPct, setSelfConsumptionBoostPct] = useState<number>(0);

  // Quick Standalone EAC Bill Estimator Controls
  const [estImport, setEstImport] = useState<number>(950);
  const [estExport, setEstExport] = useState<number>(1150);
  const [estBanked, setEstBanked] = useState<number>(Math.round(summary.currentBankedCreditsKwh));
  const [estSolarProduced, setEstSolarProduced] = useState<number>(1600);
  const [estFacCents, setEstFacCents] = useState<number>(
    Number((config.tariffDefaults.fuelAdjustmentRate * 100).toFixed(2)),
  );
  const [estVatPct, setEstVatPct] = useState<number>(
    Number((config.tariffDefaults.vatRate * 100).toFixed(1)),
  );

  // Compute What-If Break-Even & 25-year lifetime cashflow
  const whatIf = useMemo(() => {
    const baseRates = config.tariffDefaults;
    const baseNetMeteringRate =
      (baseRates.energyRate + baseRates.fuelAdjustmentRate) * (1 + baseRates.vatRate);
    const simNetMeteringRate =
      (baseRates.energyRate + simFacCents / 100) * (1 + simVatPercent / 100);

    const rateMultiplier =
      baseNetMeteringRate > 0 ? simNetMeteringRate / baseNetMeteringRate : 1;

    // Self-consumption boost saves the avoided network + RES + VAT (~4.7c/kWh extra per shifted kWh)
    const networkAvoidedBonus = 1 + (selfConsumptionBoostPct / 100) * 0.18;

    const adjustedAnnualSavings =
      Math.max(100, summary.annualizedSavingsEur) * rateMultiplier * networkAvoidedBonus;

    // Project 25 years forward from today (or from remaining balance)
    const startYear = new Date().getUTCFullYear();
    const netCost = summary.netInstallCost;
    let cumulative = summary.cumulativeNetSavingsEur;
    let breakEvenDate: string | null = summary.hasBrokenEven ? summary.breakEvenDate : null;
    let yearsToBreakEvenFromNow: number | null = summary.hasBrokenEven ? 0 : null;

    const yearlyPoints: Array<{
      year: string;
      cumulativeNetProfit: number;
      cumulativeSavings: number;
    }> = [
      {
        year: 'Now',
        cumulativeSavings: Math.round(cumulative),
        cumulativeNetProfit: Math.round(cumulative - netCost),
      },
    ];

    const nowDate = new Date();
    let profitAt10Y = 0;
    let profitAt25Y = 0;

    for (let yr = 1; yr <= 25; yr++) {
      // Factor in annual tariff inflation and modest 0.45%/yr solar panel degradation
      const inflationFactor = Math.pow(1 + annualTariffInflation / 100, yr);
      const degradationFactor = Math.pow(0.9955, yr);
      const yearSavings = adjustedAnnualSavings * inflationFactor * degradationFactor;
      const prevCum = cumulative;
      cumulative += yearSavings;

      if (!breakEvenDate && cumulative >= netCost && netCost > 0) {
        const frac = yearSavings > 0 ? (netCost - prevCum) / yearSavings : 1;
        const monthsTotal = Math.max(1, Math.round((yr - 1 + frac) * 12));
        yearsToBreakEvenFromNow = Number((monthsTotal / 12).toFixed(1));
        breakEvenDate = formatIsoDate(addMonthsUtc(parseIsoDate(formatIsoDate(nowDate)), monthsTotal));
      }

      if (yr === 10) profitAt10Y = cumulative - netCost;
      if (yr === 25) profitAt25Y = cumulative - netCost;

      yearlyPoints.push({
        year: String(startYear + yr),
        cumulativeSavings: Math.round(cumulative),
        cumulativeNetProfit: Math.round(cumulative - netCost),
      });
    }

    return {
      adjustedAnnualSavings,
      breakEvenDate,
      yearsToBreakEvenFromNow,
      profitAt10Y,
      profitAt25Y,
      yearlyPoints,
    };
  }, [config, summary, simVatPercent, simFacCents, annualTariffInflation, selfConsumptionBoostPct]);

  // Quick Standalone EAC Bill Estimator calculation
  const quickBill = useMemo(() => {
    const rates = {
      ...config.tariffDefaults,
      fuelAdjustmentRate: estFacCents / 100,
      vatRate: estVatPct / 100,
    };
    const availableCredits = Math.max(0, estBanked) + Math.max(0, estExport);
    const netBillable = Math.max(0, estImport - availableCredits);
    const closingCredits = Math.max(0, availableCredits - estImport);
    const selfConsumed = Math.max(0, estSolarProduced - estExport);
    const totalConsumption = estImport + selfConsumed;

    const withSolar = computeEacBillBreakdown(netBillable, estImport, rates);
    const withoutSolar = computeEacBillBreakdown(totalConsumption, totalConsumption, rates);

    return {
      netBillable,
      closingCredits,
      selfConsumed,
      totalConsumption,
      withSolar,
      withoutSolar,
      savings: withoutSolar.total - withSolar.total,
    };
  }, [config.tariffDefaults, estImport, estExport, estBanked, estSolarProduced, estFacCents, estVatPct]);

  const handleResetWhatIf = () => {
    setSimVatPercent(Number((config.tariffDefaults.vatRate * 100).toFixed(1)));
    setSimFacCents(Number((config.tariffDefaults.fuelAdjustmentRate * 100).toFixed(2)));
    setAnnualTariffInflation(2.5);
    setSelfConsumptionBoostPct(0);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#14232A]">
          Break-Even What-If Lab &amp; EAC Tariff 01 Calculator
        </h2>
        <p className="text-sm text-slate-500">
          Test how Cyprus VAT changes (e.g. 5% → 19% after March 2027), oil-driven Fuel Adjustment
          swings, or higher daytime self-consumption affect your solar payback and 25-year profit.
        </p>
      </div>

      {/* Section 1: Break-Even What-If Sensitivity Lab */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Sliders */}
        <div className="space-y-5 rounded-3xl border border-[#E7E0D3] bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-[#14232A]">
              <Sliders className="h-4 w-4 text-teal-600" />
              Cyprus Scenario Assumptions
            </div>
            <button
              onClick={handleResetWhatIf}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#14232A] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          {/* VAT quick preset */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Cyprus Domestic VAT Rate</span>
              <span className="font-mono-num text-teal-700">{simVatPercent}%</span>
            </div>
            <div className="mt-2 flex gap-2">
              {[
                { label: '5% (Current Reduced)', val: 5 },
                { label: '9% (Intermediate)', val: 9 },
                { label: '19% (Standard VAT)', val: 19 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  onClick={() => setSimVatPercent(opt.val)}
                  className={`flex-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition cursor-pointer ${
                    simVatPercent === opt.val
                      ? 'bg-[#132A33] text-white'
                      : 'bg-[#F5F1E9] text-slate-700 hover:bg-[#EAE3D5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Higher VAT increases EAC retail bills — which actually accelerates your solar
              break-even!
            </p>
          </div>

          {/* FAC slider */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Fuel Adjustment Clause (FAC)</span>
              <span className="font-mono-num text-teal-700">{simFacCents.toFixed(2)} c/kWh</span>
            </div>
            <input
              type="range"
              min="0"
              max="12"
              step="0.25"
              value={simFacCents}
              onChange={(e) => setSimFacCents(parseFloat(e.target.value))}
              className="mt-2 w-full accent-teal-600 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>0c (Low oil)</span>
              <span>4.5c (Typical)</span>
              <span>12c (Fuel spike)</span>
            </div>
          </div>

          {/* Annual tariff inflation */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Annual EAC Tariff Escalation</span>
              <span className="font-mono-num text-teal-700">
                {annualTariffInflation.toFixed(1)}% / yr
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="8"
              step="0.5"
              value={annualTariffInflation}
              onChange={(e) => setAnnualTariffInflation(parseFloat(e.target.value))}
              className="mt-2 w-full accent-teal-600 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>0% flat</span>
              <span>2.5% moderate</span>
              <span>8% high inflation</span>
            </div>
          </div>

          {/* Self-consumption shift */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Daytime Self-Consumption Shift</span>
              <span className="font-mono-num text-amber-600">+{selfConsumptionBoostPct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="50"
              step="5"
              value={selfConsumptionBoostPct}
              onChange={(e) => setSelfConsumptionBoostPct(parseFloat(e.target.value))}
              className="mt-2 w-full accent-amber-500 cursor-pointer"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Running dishwasher, pool pump, A/C, or EV charging during sunny hours avoids EAC’s
              3.93c/kWh network fee + RES levy on grid imports.
            </p>
          </div>
        </div>

        {/* Simulated Outputs & 25-Year Chart */}
        <div className="flex flex-col justify-between space-y-5 rounded-3xl border border-[#E7E0D3] bg-white p-6 shadow-xs lg:col-span-7">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#132A33] p-4 text-white">
              <span className="text-[11px] font-medium text-slate-300">Simulated Break-Even</span>
              <p className="mt-1 font-display text-xl font-semibold text-amber-300">
                {whatIf.breakEvenDate ? formatMonthYear(whatIf.breakEvenDate) : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-300 tabular-nums">
                {whatIf.yearsToBreakEvenFromNow === 0
                  ? 'Already achieved'
                  : whatIf.yearsToBreakEvenFromNow !== null
                    ? `${whatIf.yearsToBreakEvenFromNow} yrs from now`
                    : '—'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FAF7F2] p-4 ring-1 ring-[#E7E0D3]">
              <span className="text-[11px] font-semibold text-slate-500">10-Year Net Profit</span>
              <p className="mt-1 font-display text-xl font-semibold text-emerald-700 tabular-nums">
                +{formatEur(whatIf.profitAt10Y, 0)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">After paying off system</p>
            </div>
            <div className="rounded-2xl bg-[#FAF7F2] p-4 ring-1 ring-[#E7E0D3]">
              <span className="text-[11px] font-semibold text-slate-500">25-Year Net Profit</span>
              <p className="mt-1 font-display text-xl font-semibold text-[#14232A] tabular-nums">
                +{formatEur(whatIf.profitAt25Y, 0)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">Incl. 0.45%/yr degradation</p>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                25-Year Cumulative Net Position (€0 = Break-Even)
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                <Sparkles className="h-3.5 w-3.5" />
                {formatEur(whatIf.adjustedAnnualSavings, 0)}/yr initial pace
              </span>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={whatIf.yearlyPoints}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="simProfitGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" vertical={false} />
                  <XAxis
                    dataKey="year"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E7E0D3' }}
                    tickLine={false}
                    interval={3}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `€${v >= 1000 || v <= -1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#132A33',
                      border: 'none',
                      borderRadius: '12px',
                      color: '#F8F5EE',
                      fontSize: '12px',
                    }}
                    formatter={(val: number | string) => [
                      formatEur(Number(val), 0),
                      'Cumulative Net Profit / Loss',
                    ]}
                  />
                  <ReferenceLine y={0} stroke="#E11D48" strokeDasharray="5 4" strokeWidth={1.5} />
                  <Area
                    type="monotone"
                    dataKey="cumulativeNetProfit"
                    stroke="#059669"
                    strokeWidth={2.5}
                    fill="url(#simProfitGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Quick Standalone Cyprus EAC Net Metering Bill Estimator */}
      <section className="rounded-3xl border border-[#E7E0D3] bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-2">
          <Calculator className="h-5 w-5 text-amber-600" />
          <div>
            <h3 className="font-display text-lg font-semibold text-[#14232A]">
              Quick EAC Tariff 01 Net Metering Bill Estimator
            </h3>
            <p className="text-xs text-slate-500">
              Preview any upcoming bi-monthly EAC bill before it arrives by entering your smart
              meter readings.
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-7">
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Grid Import (kWh)
              </label>
              <input
                type="number"
                min="0"
                value={estImport}
                onChange={(e) => setEstImport(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Grid Export (kWh)
              </label>
              <input
                type="number"
                min="0"
                value={estExport}
                onChange={(e) => setEstExport(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Opening Credits (kWh)
              </label>
              <input
                type="number"
                min="0"
                value={estBanked}
                onChange={(e) => setEstBanked(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Inverter Produced (kWh)
              </label>
              <input
                type="number"
                min="0"
                value={estSolarProduced}
                onChange={(e) => setEstSolarProduced(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">FAC (c/kWh)</label>
              <input
                type="number"
                step="0.1"
                value={estFacCents}
                onChange={(e) => setEstFacCents(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">VAT (%)</label>
              <input
                type="number"
                step="1"
                min="0"
                max="30"
                value={estVatPct}
                onChange={(e) => setEstVatPct(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] p-4 ring-1 ring-[#E7E0D3] lg:col-span-5">
            <div className="grid grid-cols-2 gap-3 border-b border-[#E7E0D3] pb-3">
              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-500">
                  Est. EAC Bill
                </span>
                <p className="font-display text-2xl font-semibold text-[#14232A] tabular-nums">
                  {formatEur(quickBill.withSolar.total)}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase text-emerald-700">
                  Period Savings
                </span>
                <p className="font-display text-2xl font-semibold text-emerald-700 tabular-nums">
                  +{formatEur(quickBill.savings)}
                </p>
              </div>
            </div>
            <div className="mt-3 space-y-1 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Without Solar ({formatKwh(quickBill.totalConsumption, 0)})</span>
                <span className="font-mono-num line-through">
                  {formatEur(quickBill.withoutSolar.total)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Net Billable Energy Units</span>
                <span className="font-mono-num">{formatNumber(quickBill.netBillable, 0)} kWh</span>
              </div>
              <div className="flex justify-between">
                <span>New Closing Credit Bank</span>
                <span className="font-mono-num font-semibold text-amber-700">
                  {formatNumber(quickBill.closingCredits, 0)} kWh
                </span>
              </div>
              <div className="flex justify-between">
                <span>Self-Consumed Daytime Solar</span>
                <span className="font-mono-num text-teal-700">
                  {formatNumber(quickBill.selfConsumed, 0)} kWh
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

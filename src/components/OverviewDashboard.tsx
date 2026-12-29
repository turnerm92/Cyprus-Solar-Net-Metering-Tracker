import React from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Coins,
  Leaf,
  Plus,
  Sparkles,
  Sun,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type { BreakEvenSummary, ComputedBill, SystemConfig } from '../types';
import {
  formatDateShort,
  formatEur,
  formatKwh,
  formatNumber,
  formatPercent,
} from '../lib/formatters';
import { formatMonthYear, formatShortMonthYear } from '../lib/eacCalculator';

interface OverviewDashboardProps {
  config: SystemConfig;
  computedBills: ComputedBill[];
  summary: BreakEvenSummary;
  onAddBill: () => void;
  onNavigate: (tab: 'overview' | 'bills' | 'simulator' | 'settings') => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  config,
  computedBills,
  summary,
  onAddBill,
  onNavigate,
}) => {
  const billChartData = computedBills.map((b) => ({
    period: formatShortMonthYear(b.entry.endDate),
    fullPeriod: b.periodLabel,
    withoutSolar: Number(b.counterfactualNoSolarBill.total.toFixed(2)),
    actualPaid: Number(b.effectivePaidEur.toFixed(2)),
    savings: Number(b.savingsEur.toFixed(2)),
  }));

  const energyChartData = computedBills.map((b) => ({
    period: formatShortMonthYear(b.entry.endDate),
    fullPeriod: b.periodLabel,
    imported: Math.round(b.entry.importKwh),
    exported: Math.round(b.entry.exportKwh),
    selfConsumed: Math.round(b.selfConsumedKwh),
    creditBank: Math.round(b.creditsClosingKwh),
  }));

  const savingsPct =
    summary.totalCounterfactualEur > 0
      ? (summary.totalGrossSavingsEur / summary.totalCounterfactualEur) * 100
      : 0;

  return (
    <div className="space-y-6">
      {/* Hero Break-Even Tracker Card */}
      <section className="relative overflow-hidden rounded-3xl bg-[#132A33] text-[#F8F5EE] shadow-lg shadow-[#132A33]/10">
        {/* Decorative warm sun glow */}
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
          style={{
            background: 'radial-gradient(circle, #F59E0B 0%, rgba(245,158,11,0) 70%)',
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full opacity-15 blur-3xl"
          style={{
            background: 'radial-gradient(circle, #14B8A6 0%, rgba(20,184,166,0) 70%)',
          }}
        />

        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold tracking-wide text-amber-300 ring-1 ring-amber-400/30">
                <Sun className="h-3.5 w-3.5" />
                {config.capacityKwp} kWp · {config.district} · EAC Net Metering
              </span>
              {summary.hasBrokenEven ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Break-Even Achieved!
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">
                  Connected {formatDateShort(config.connectionDate)}
                </span>
              )}
            </div>

            <div>
              <p className="text-sm font-medium text-slate-300">
                Solar Investment Payback Progress
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h2 className="font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl tabular-nums">
                  {formatPercent(summary.progressPercent, 1)}
                </h2>
                <span className="text-base text-slate-300 tabular-nums">
                  {formatEur(summary.cumulativeNetSavingsEur, 0)}{' '}
                  <span className="text-slate-400">
                    of {formatEur(summary.netInstallCost, 0)} net cost recovered
                  </span>
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-white/10 p-0.5 ring-1 ring-white/10">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.max(2, Math.min(100, summary.progressPercent))}%`,
                    background: summary.hasBrokenEven
                      ? 'linear-gradient(90deg, #10B981 0%, #34D399 100%)'
                      : 'linear-gradient(90deg, #F59E0B 0%, #FBBF24 65%, #34D399 100%)',
                  }}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-300 tabular-nums">
                <span>
                  Gross install {formatEur(config.grossInstallCost, 0)}
                  {config.governmentGrant > 0
                    ? ` − ${formatEur(config.governmentGrant, 0)} RES grant`
                    : ''}
                  {summary.totalExtraExpenses > 0
                    ? ` · ${formatEur(summary.totalExtraExpenses, 0)} upkeep deducted`
                    : ''}
                </span>
                <span className="font-medium text-amber-200">
                  {summary.hasBrokenEven
                    ? `Net profit: +${formatEur(summary.cumulativeNetSavingsEur - summary.netInstallCost, 0)}`
                    : `${formatEur(summary.remainingToBreakEvenEur, 0)} left to break even`}
                </span>
              </div>
            </div>
          </div>

          {/* Right Milestone Box */}
          <div className="grid grid-cols-2 gap-3.5 lg:col-span-5">
            <div className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <CalendarClock className="h-3.5 w-3.5 text-amber-300" />
                {summary.hasBrokenEven ? 'Broke Even On' : 'Projected Break-Even'}
              </div>
              <p className="mt-2 font-display text-2xl font-semibold text-white">
                {summary.hasBrokenEven && summary.breakEvenDate
                  ? formatMonthYear(summary.breakEvenDate)
                  : summary.projectedBreakEvenDate
                    ? formatMonthYear(summary.projectedBreakEvenDate)
                    : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-300 tabular-nums">
                {summary.hasBrokenEven
                  ? 'System is now generating pure profit'
                  : summary.estimatedMonthsRemaining !== null
                    ? `~${summary.estimatedMonthsRemaining} months left`
                    : 'Log bills to project'}
              </p>
            </div>

            <div className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
                Est. Total Payback
              </div>
              <p className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
                {summary.estimatedTotalPaybackYears !== null
                  ? `${summary.estimatedTotalPaybackYears} yrs`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-emerald-300 tabular-nums">
                {formatPercent(summary.annualizedRoiPercent, 1)} annual ROI
              </p>
            </div>

            <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/[0.06] px-4 py-3 ring-1 ring-white/10">
              <div>
                <p className="text-xs text-slate-300">Season-Adjusted Savings Rate</p>
                <p className="text-lg font-semibold text-white tabular-nums">
                  {formatEur(summary.annualizedSavingsEur, 0)}
                  <span className="text-xs font-normal text-slate-300"> / year</span>
                </p>
              </div>
              <button
                onClick={onAddBill}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-[#132A33] shadow-sm transition hover:bg-amber-300 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Log EAC Bill
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 36-Month Credit Reset Alert Banner (shown when credits exist and reset is approaching) */}
      {summary.creditExpiryRisk !== 'none' && (
        <div
          className={`flex flex-col gap-3 rounded-2xl border px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
            summary.creditExpiryRisk === 'high'
              ? 'border-amber-300 bg-amber-50/90 text-amber-950'
              : 'border-teal-200 bg-teal-50/70 text-teal-950'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                summary.creditExpiryRisk === 'high' ? 'text-amber-600' : 'text-teal-600'
              }`}
            />
            <div className="text-sm">
              <p className="font-semibold">
                EAC 36-Month Net Metering Credit Bank:{' '}
                <span className="font-mono-num">
                  {formatKwh(summary.currentBankedCreditsKwh, 0)}
                </span>{' '}
                banked · Resets {formatDateShort(summary.nextCreditResetDate)} (
                {summary.daysUntilCreditReset} days)
              </p>
              <p className="mt-0.5 text-xs opacity-85">
                {summary.creditExpiryRisk === 'high'
                  ? 'Unused net metering credits expire at zero value on your 36-month reset date. Consider shifting heating, A/C, or EV charging to draw down this surplus before it clears.'
                  : 'Surplus kWh roll over across bills and offset future winter or peak summer consumption until your next 36-month cycle clearing.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('simulator')}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#132A33] ring-1 ring-black/10 transition hover:bg-white cursor-pointer"
          >
            Simulate Scenarios
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 4 Key KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#E7E0D3] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Bill Savings
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Coins className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-3xl font-semibold text-[#14232A] tabular-nums">
            {formatEur(summary.totalGrossSavingsEur, 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            <span className="font-semibold text-emerald-700">
              {formatPercent(savingsPct, 0)} saved
            </span>{' '}
            vs {formatEur(summary.totalCounterfactualEur, 0)} without solar
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E0D3] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Banked EAC Credits
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Zap className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-3xl font-semibold text-[#14232A] tabular-nums">
            {formatNumber(summary.currentBankedCreditsKwh, 0)}{' '}
            <span className="font-sans text-base font-medium text-slate-400">kWh</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Resets {formatDateShort(summary.nextCreditResetDate)}
            {summary.totalExpiredCreditsKwh > 0
              ? ` · ${formatNumber(summary.totalExpiredCreditsKwh, 0)} expired`
              : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E0D3] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Solar Value &amp; CO₂
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Leaf className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-3xl font-semibold text-[#14232A] tabular-nums">
            {formatNumber(summary.totalSolarGeneratedKwh, 0)}{' '}
            <span className="font-sans text-base font-medium text-slate-400">kWh</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            <span className="font-semibold text-teal-700">
              {formatNumber(summary.totalCo2AvoidedKg / 1000, 2)} t CO₂
            </span>{' '}
            avoided · {formatEur(summary.effectiveSavingsPerKwh, 3)}/kWh
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E0D3] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Avg. {config.billingFrequency === 'monthly' ? 'Monthly' : 'Bi-Monthly'} Bill
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Sparkles className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-3xl font-semibold text-[#14232A] tabular-nums">
            {formatEur(summary.averageBillPaidEur, 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Down from{' '}
            <span className="line-through">{formatEur(summary.averageCounterfactualBillEur, 0)}</span>{' '}
            avg. without solar
          </p>
        </div>
      </section>

      {/* Main Break-Even Trajectory Chart */}
      <section className="rounded-3xl border border-[#E7E0D3] bg-white p-5 sm:p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#14232A]">
              Cumulative Net Savings vs. Break-Even Target
            </h3>
            <p className="mt-0.5 text-sm text-slate-500">
              Solid teal tracks actual savings logged; dashed amber projects future payback using
              Cyprus seasonal irradiance weights.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
              Actual Saved
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-500" />
              Projected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-rose-500" />
              Break-Even ({formatEur(summary.netInstallCost, 0)})
            </span>
          </div>
        </div>

        <div className="h-72 w-full sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={summary.projectionSeries}
              margin={{ top: 14, right: 28, left: 4, bottom: 8 }}
            >
              <defs>
                <linearGradient id="actualSavingsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0D9488" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#0D9488" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#E7E0D3' }}
                tickLine={false}
                padding={{ left: 8, right: 12 }}
                minTickGap={20}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `€${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#132A33',
                  border: 'none',
                  borderRadius: '14px',
                  color: '#F8F5EE',
                  fontSize: '12px',
                  boxShadow: '0 10px 25px rgba(19, 42, 51, 0.2)',
                }}
                formatter={(value: number | string, name: string) => [
                  formatEur(Number(value), 2),
                  name === 'actualCumulativeSavings'
                    ? 'Actual Cumulative Savings'
                    : name === 'projectedCumulativeSavings'
                      ? 'Projected Cumulative Savings'
                      : 'Net Install Target',
                ]}
              />
              <ReferenceLine
                y={summary.netInstallCost}
                stroke="#E11D48"
                strokeDasharray="6 4"
                strokeWidth={1.75}
                label={{
                  value: `Break-Even ${formatEur(summary.netInstallCost, 0)}`,
                  position: 'insideTopRight',
                  fill: '#E11D48',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              />
              <Area
                type="monotone"
                dataKey="actualCumulativeSavings"
                stroke="#0D9488"
                strokeWidth={2.5}
                fill="url(#actualSavingsGrad)"
                dot={{ r: 3, fill: '#0D9488', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="projectedCumulativeSavings"
                stroke="#F59E0B"
                strokeWidth={2.5}
                strokeDasharray="6 5"
                dot={false}
                activeDot={{ r: 5, fill: '#F59E0B' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Secondary Charts Grid */}
      {computedBills.length > 0 ? (
        <section className="grid gap-6 lg:grid-cols-2">
          {/* Actual EAC Bill vs Counterfactual Without Solar */}
          <div className="rounded-3xl border border-[#E7E0D3] bg-white p-5 sm:p-6 shadow-xs">
            <div className="mb-4">
              <h3 className="font-display text-lg font-semibold text-[#14232A]">
                EAC Bills: Paid vs. Without Solar
              </h3>
              <p className="text-xs text-slate-500">
                Includes Tariff 01 generation, variable FAC, network fees on gross imports, fixed
                charges, VAT &amp; VAT-exempt RES levy.
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={billChartData} margin={{ top: 8, right: 20, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" vertical={false} />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E7E0D3' }}
                    tickLine={false}
                    minTickGap={16}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `€${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#132A33',
                      border: 'none',
                      borderRadius: '12px',
                      color: '#F8F5EE',
                      fontSize: '12px',
                    }}
                    formatter={(val: number | string, name: string) => [
                      formatEur(Number(val), 2),
                      name === 'withoutSolar' ? 'Est. Without Solar' : 'Actual EAC Bill',
                    ]}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                    formatter={(v) => (v === 'withoutSolar' ? 'Est. Without Solar' : 'Actual Paid')}
                  />
                  <Bar
                    dataKey="withoutSolar"
                    fill="#CBD5E1"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="actualPaid"
                    fill="#0F766E"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Energy Flow: Imported, Exported, Self-Consumed & Credit Bank */}
          <div className="rounded-3xl border border-[#E7E0D3] bg-white p-5 sm:p-6 shadow-xs">
            <div className="mb-4">
              <h3 className="font-display text-lg font-semibold text-[#14232A]">
                Grid Import, Export &amp; Banked Credits (kWh)
              </h3>
              <p className="text-xs text-slate-500">
                Summer surpluses build your EAC credit bank (amber line) to cover winter grid
                imports.
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={energyChartData}
                  margin={{ top: 8, right: 20, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" vertical={false} />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E7E0D3' }}
                    tickLine={false}
                    minTickGap={16}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#132A33',
                      border: 'none',
                      borderRadius: '12px',
                      color: '#F8F5EE',
                      fontSize: '12px',
                    }}
                    formatter={(val: number | string, name: string) => [
                      `${formatNumber(Number(val), 0)} kWh`,
                      name === 'imported'
                        ? 'Grid Import (1.8.0)'
                        : name === 'exported'
                          ? 'Grid Export (2.8.0)'
                          : name === 'selfConsumed'
                            ? 'Self-Consumed Solar'
                            : 'Banked Credits',
                    ]}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                    formatter={(v) =>
                      v === 'imported'
                        ? 'Import'
                        : v === 'exported'
                          ? 'Export'
                          : v === 'selfConsumed'
                            ? 'Self-Used'
                            : 'Banked Credits'
                    }
                  />
                  <Bar dataKey="imported" fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="exported" fill="#0D9488" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="selfConsumed" fill="#FCD34D" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Line
                    type="monotone"
                    dataKey="creditBank"
                    stroke="#D97706"
                    strokeWidth={2.25}
                    dot={{ r: 2.5, fill: '#D97706' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-dashed border-[#D6CFC2] bg-white/80 p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Sun className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-display text-xl font-semibold text-[#14232A]">
            No EAC bills logged yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Enter your first bi-monthly or monthly EAC meter bill (Import &amp; Export kWh) to start
            tracking your net metering credits, savings, and exact break-even timeline.
          </p>
          <button
            onClick={onAddBill}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#132A33] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1C3D4A] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Log Your First EAC Bill
          </button>
        </section>
      )}
    </div>
  );
};

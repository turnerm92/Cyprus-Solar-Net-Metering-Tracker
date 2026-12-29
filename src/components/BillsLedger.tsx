import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  FileUp,
  Plus,
  ReceiptText,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { ComputedBill } from '../types';
import { exportBillsToCsv } from '../lib/eacCalculator';
import { downloadTextFile } from '../lib/storage';
import { formatDateShort, formatEur, formatKwh, formatNumber } from '../lib/formatters';

interface BillsLedgerProps {
  computedBills: ComputedBill[];
  onAddBill: () => void;
  onImportPdf: () => void;
  onSyncHistoricFac: () => number;
  onEditBill: (bill: ComputedBill) => void;
  onDeleteBill: (id: string) => void;
}

export const BillsLedger: React.FC<BillsLedgerProps> = ({
  computedBills,
  onAddBill,
  onImportPdf,
  onSyncHistoricFac,
  onEditBill,
  onDeleteBill,
}) => {
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const handleSyncFacClick = () => {
    const updatedCount = onSyncHistoricFac();
    setSyncNotice(
      updatedCount > 0
        ? `Synced official EAC historic FAC to ${updatedCount} bill${updatedCount === 1 ? '' : 's'}.`
        : 'All logged bills already match the official 2013–2026 EAC historic FAC table.',
    );
    setTimeout(() => setSyncNotice(null), 4000);
  };

  const years = useMemo(() => {
    const set = new Set<string>();
    computedBills.forEach((b) => set.add(b.entry.endDate.slice(0, 4)));
    return Array.from(set).sort().reverse();
  }, [computedBills]);

  const filtered = useMemo(() => {
    const list =
      selectedYear === 'all'
        ? computedBills
        : computedBills.filter((b) => b.entry.endDate.slice(0, 4) === selectedYear);
    return [...list].reverse(); // newest first for easy review
  }, [computedBills, selectedYear]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, b) => ({
        imp: acc.imp + b.entry.importKwh,
        exp: acc.exp + b.entry.exportKwh,
        self: acc.self + b.selfConsumedKwh,
        paid: acc.paid + b.effectivePaidEur,
        counterfactual: acc.counterfactual + b.counterfactualNoSolarBill.total,
        savings: acc.savings + b.savingsEur,
      }),
      { imp: 0, exp: 0, self: 0, paid: 0, counterfactual: 0, savings: 0 },
    );
  }, [filtered]);

  const handleExportCsv = () => {
    const csv = exportBillsToCsv(computedBills);
    downloadTextFile(
      `helioscy-eac-bills-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#14232A]">
            EAC Bills &amp; Meter Readings
          </h2>
          <p className="text-sm text-slate-500">
            Click any billing period to inspect its exact EAC Tariff 01 line-item breakdown and
            36-month net metering credit flow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {years.length > 0 && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-semibold text-[#14232A] focus:border-teal-600 focus:outline-none"
            >
              <option value="all">All Years ({computedBills.length} bills)</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
          )}

          {computedBills.length > 0 && (
            <button
              onClick={handleSyncFacClick}
              title="Apply official 2013–2026 EAC Low Voltage FAC to all logged bills"
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900 transition hover:bg-teal-100 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-teal-700" />
              Sync Historic FAC
            </button>
          )}

          {computedBills.length > 0 && (
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C7] bg-white px-3.5 py-2 text-xs font-semibold text-[#14232A] transition hover:bg-[#F3EFE7] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          )}

          <button
            onClick={onImportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 cursor-pointer"
          >
            <FileUp className="h-3.5 w-3.5 text-amber-700" />
            Import EAC PDF
          </button>

          <button
            onClick={onAddBill}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#132A33] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1C3D4A] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add EAC Bill
          </button>
        </div>
      </div>

      {/* Sync confirmation notice */}
      {syncNotice && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {syncNotice}
        </div>
      )}

      {/* Summary strip for filtered view */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-2xl border border-[#E7E0D3] bg-white px-4 py-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Imported
            </span>
            <p className="mt-0.5 font-mono-num text-base font-semibold text-[#14232A]">
              {formatKwh(totals.imp, 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E0D3] bg-white px-4 py-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Exported
            </span>
            <p className="mt-0.5 font-mono-num text-base font-semibold text-teal-700">
              {formatKwh(totals.exp, 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E0D3] bg-white px-4 py-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Self-Consumed
            </span>
            <p className="mt-0.5 font-mono-num text-base font-semibold text-amber-600">
              {formatKwh(totals.self, 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E0D3] bg-white px-4 py-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              EAC Bills Paid
            </span>
            <p className="mt-0.5 font-mono-num text-base font-semibold text-[#14232A]">
              {formatEur(totals.paid)}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 sm:col-span-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Total Saved
            </span>
            <p className="mt-0.5 font-mono-num text-base font-bold text-emerald-800">
              +{formatEur(totals.savings)}
            </p>
          </div>
        </div>
      )}

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#D6CFC2] bg-white p-12 text-center">
          <ReceiptText className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 font-display text-lg font-semibold text-[#14232A]">
            No bills recorded yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Add your first Cyprus EAC bill to calculate net metering credits and track your solar
            payback.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <button
              onClick={onImportPdf}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
            >
              <FileUp className="h-4 w-4 text-amber-700" />
              Import EAC PDF Bill(s)
            </button>
            <button
              onClick={onAddBill}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#132A33] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1C3D4A] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Enter Manually
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#E7E0D3] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#EFEAE0] bg-[#FAF7F2] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="w-8 py-3.5 pl-4" />
                  <th className="py-3.5 pr-4">Period</th>
                  <th className="px-3 py-3.5 text-right">Import (1.8.0)</th>
                  <th className="px-3 py-3.5 text-right">Export (2.8.0)</th>
                  <th className="px-3 py-3.5 text-right">Self-Used</th>
                  <th className="px-3 py-3.5 text-right">Credit Bank</th>
                  <th className="px-3 py-3.5 text-right">EAC Paid</th>
                  <th className="px-3 py-3.5 text-right">No-Solar Est.</th>
                  <th className="px-3 py-3.5 text-right">Saved</th>
                  <th className="py-3.5 pl-2 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1ECE2]">
                {filtered.map((b) => {
                  const isOpen = expandedId === b.entry.id;
                  return (
                    <React.Fragment key={b.entry.id}>
                      <tr
                        onClick={() => setExpandedId(isOpen ? null : b.entry.id)}
                        className="cursor-pointer transition hover:bg-[#FBF9F5]"
                      >
                        <td className="py-3.5 pl-4 text-slate-400">
                          {isOpen ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-[#14232A]">{b.periodLabel}</div>
                          <div className="text-[11px] text-slate-400">
                            {formatDateShort(b.entry.startDate)} → {formatDateShort(b.entry.endDate)}
                            {b.creditsExpiredKwh > 0 && (
                              <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                36m Reset: {formatNumber(b.creditsExpiredKwh, 0)} kWh expired
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono-num text-slate-700">
                          {formatNumber(b.entry.importKwh, 0)}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono-num font-medium text-teal-700">
                          {formatNumber(b.entry.exportKwh, 0)}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono-num text-amber-700">
                          {b.selfConsumedKwh > 0 ? (
                            <span>
                              {formatNumber(b.selfConsumedKwh, 0)}
                              {b.selfConsumptionEstimated && (
                                <span className="ml-0.5 text-[10px] text-slate-400">*</span>
                              )}
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono-num">
                          <span className="inline-flex rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                            {formatNumber(b.creditsClosingKwh, 0)} kWh
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono-num font-semibold text-[#14232A]">
                          {formatEur(b.effectivePaidEur)}
                          {b.isActualPaidOverridden && (
                            <span
                              title="Entered from actual EAC invoice"
                              className="ml-1 text-[10px] font-normal text-teal-600"
                            >
                              ●
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono-num text-slate-400 line-through">
                          {formatEur(b.counterfactualNoSolarBill.total)}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono-num font-bold text-emerald-700">
                          +{formatEur(b.savingsEur)}
                        </td>
                        <td
                          className="py-3.5 pl-2 pr-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => onEditBill(b)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#EFEAE0] hover:text-[#14232A] cursor-pointer"
                              title="Edit bill"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => onDeleteBill(b.entry.id)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              title="Delete bill"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded EAC Line-Item Audit */}
                      {isOpen && (
                        <tr className="bg-[#FAF7F2]">
                          <td colSpan={10} className="px-6 py-4">
                            <div className="grid gap-4 md:grid-cols-3">
                              {/* Column 1: EAC Net Metering Invoice Breakdown */}
                              <div className="rounded-2xl border border-[#E7E0D3] bg-white p-4 text-xs">
                                <h4 className="font-semibold text-[#14232A]">
                                  EAC Net Metering Breakdown (Cycle #{b.cycleNumber})
                                </h4>
                                <div className="mt-2.5 space-y-1.5 text-slate-600">
                                  <div className="flex justify-between">
                                    <span>
                                      Energy ({formatNumber(b.netBillableEnergyKwh, 0)} net kWh ×{' '}
                                      {(b.rates.energyRate * 100).toFixed(2)}c)
                                    </span>
                                    <span className="font-mono-num">
                                      {formatEur(b.calculatedNetMeteringBill.energyCharge)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>
                                      Fuel Adj. ({(b.rates.fuelAdjustmentRate * 100).toFixed(2)}
                                      c/kWh)
                                    </span>
                                    <span className="font-mono-num">
                                      {formatEur(b.calculatedNetMeteringBill.fuelAdjustment)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>
                                      Network + PSO ({formatNumber(b.entry.importKwh, 0)} gross
                                      imp.)
                                    </span>
                                    <span className="font-mono-num">
                                      {formatEur(
                                        b.calculatedNetMeteringBill.networkCharge +
                                          b.calculatedNetMeteringBill.ancillaryCharge +
                                          b.calculatedNetMeteringBill.psoCharge,
                                      )}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Fixed Supply &amp; Meter Data</span>
                                    <span className="font-mono-num">
                                      {formatEur(b.calculatedNetMeteringBill.fixedCharges)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>VAT ({(b.rates.vatRate * 100).toFixed(1)}%)</span>
                                    <span className="font-mono-num">
                                      {formatEur(b.calculatedNetMeteringBill.vatAmount)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>RES Fund Levy (VAT exempt)</span>
                                    <span className="font-mono-num">
                                      {formatEur(b.calculatedNetMeteringBill.resLevy)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between border-t border-[#EFEAE0] pt-1.5 font-semibold text-[#14232A]">
                                    <span>Calculated EAC Total</span>
                                    <span className="font-mono-num">
                                      {formatEur(b.calculatedNetMeteringBill.total)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Column 2: Counterfactual & Savings Attribution */}
                              <div className="rounded-2xl border border-[#E7E0D3] bg-white p-4 text-xs">
                                <h4 className="font-semibold text-[#14232A]">
                                  Without-Solar Comparison
                                </h4>
                                <div className="mt-2.5 space-y-1.5 text-slate-600">
                                  <div className="flex justify-between">
                                    <span>Total Household Usage</span>
                                    <span className="font-mono-num font-medium">
                                      {formatKwh(b.totalConsumptionKwh, 0)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Est. Bill Without Solar</span>
                                    <span className="font-mono-num">
                                      {formatEur(b.counterfactualNoSolarBill.total)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>
                                      {b.isActualPaidOverridden
                                        ? 'Actual Paid (Entered)'
                                        : 'Net Metering Bill'}
                                    </span>
                                    <span className="font-mono-num">
                                      −{formatEur(b.effectivePaidEur)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between border-t border-[#EFEAE0] pt-1.5 font-semibold text-emerald-700">
                                    <span>Period Savings</span>
                                    <span className="font-mono-num">+{formatEur(b.savingsEur)}</span>
                                  </div>
                                  <div className="pt-1 text-[11px] text-slate-500 space-y-0.5">
                                    <div className="flex justify-between">
                                      <span>↳ Grid Export Offset Value</span>
                                      <span className="font-mono-num">
                                        {formatEur(b.netMeteringOffsetSavingsEur)}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>↳ Direct Self-Consumption Value</span>
                                      <span className="font-mono-num">
                                        {formatEur(b.selfConsumptionSavingsEur)}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Column 3: Credit Rollover & Payback Position */}
                              <div className="rounded-2xl border border-[#E7E0D3] bg-white p-4 text-xs">
                                <h4 className="font-semibold text-[#14232A]">
                                  Credits &amp; Break-Even Status
                                </h4>
                                <div className="mt-2.5 space-y-1.5 text-slate-600">
                                  <div className="flex justify-between">
                                    <span>Opening Banked Credits</span>
                                    <span className="font-mono-num">
                                      {formatKwh(b.creditsOpeningKwh, 0)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Credits Applied to Bill</span>
                                    <span className="font-mono-num text-teal-700">
                                      {formatKwh(b.creditsUsedKwh, 0)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Closing Credit Bank</span>
                                    <span className="font-mono-num font-semibold text-amber-700">
                                      {formatKwh(b.creditsClosingKwh, 0)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between border-t border-[#EFEAE0] pt-1.5">
                                    <span>Cumulative Net Savings</span>
                                    <span className="font-mono-num font-semibold text-[#14232A]">
                                      {formatEur(b.cumulativeNetSavingsEur)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Position vs. Break-Even</span>
                                    <span
                                      className={`font-mono-num font-semibold ${
                                        b.netPositionEur >= 0 ? 'text-emerald-700' : 'text-slate-600'
                                      }`}
                                    >
                                      {b.netPositionEur >= 0 ? '+' : ''}
                                      {formatEur(b.netPositionEur)}
                                    </span>
                                  </div>
                                  {b.entry.notes && (
                                    <p className="mt-2 rounded-lg bg-[#FAF7F2] px-2.5 py-1.5 text-[11px] italic text-slate-600">
                                      “{b.entry.notes}”
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

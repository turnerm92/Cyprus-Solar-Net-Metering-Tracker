import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, ChevronDown, ChevronUp, FileUp, Info, Loader2, X } from 'lucide-react';
import type { BillEntry, SystemConfig } from '../types';
import {
  addMonthsUtc,
  computeEacBillBreakdown,
  formatIsoDate,
  parseIsoDate,
  resolveBillRates,
} from '../lib/eacCalculator';
import { lookupHistoricFac } from '../lib/eacHistoricFac';
import { parseEacPdfFile } from '../lib/eacPdfParser';
import { formatEur, formatKwh } from '../lib/formatters';

interface BillModalProps {
  config: SystemConfig;
  initialBill?: BillEntry | null;
  lastBill?: BillEntry | null;
  openingCreditsKwh: number;
  onSave: (bill: BillEntry) => void;
  onClose: () => void;
}

export const BillModal: React.FC<BillModalProps> = ({
  config,
  initialBill,
  lastBill,
  openingCreditsKwh,
  onSave,
  onClose,
}) => {
  const stepMonths = config.billingFrequency === 'monthly' ? 1 : 2;

  const defaultStart = initialBill
    ? initialBill.startDate
    : lastBill
      ? lastBill.endDate
      : config.connectionDate;
  const defaultEnd = initialBill
    ? initialBill.endDate
    : formatIsoDate(addMonthsUtc(parseIsoDate(defaultStart), stepMonths));

  const [inputMode, setInputMode] = useState<'kwh' | 'meter'>(
    initialBill?.meterImportCurr !== undefined ? 'meter' : 'kwh',
  );
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);

  const [importKwh, setImportKwh] = useState(initialBill ? String(initialBill.importKwh) : '');
  const [exportKwh, setExportKwh] = useState(initialBill ? String(initialBill.exportKwh) : '');

  const [meterImportPrev, setMeterImportPrev] = useState(
    initialBill?.meterImportPrev !== undefined
      ? String(initialBill.meterImportPrev)
      : lastBill?.meterImportCurr !== undefined
        ? String(lastBill.meterImportCurr)
        : '',
  );
  const [meterImportCurr, setMeterImportCurr] = useState(
    initialBill?.meterImportCurr !== undefined ? String(initialBill.meterImportCurr) : '',
  );
  const [meterExportPrev, setMeterExportPrev] = useState(
    initialBill?.meterExportPrev !== undefined
      ? String(initialBill.meterExportPrev)
      : lastBill?.meterExportCurr !== undefined
        ? String(lastBill.meterExportCurr)
        : '',
  );
  const [meterExportCurr, setMeterExportCurr] = useState(
    initialBill?.meterExportCurr !== undefined ? String(initialBill.meterExportCurr) : '',
  );

  const [solarProducedKwh, setSolarProducedKwh] = useState(
    initialBill?.solarProducedKwh !== undefined ? String(initialBill.solarProducedKwh) : '',
  );
  const [actualBillPaidEur, setActualBillPaidEur] = useState(
    initialBill?.actualBillPaidEur !== undefined ? String(initialBill.actualBillPaidEur) : '',
  );

  const defaultRates = resolveBillRates(config, initialBill?.tariffOverride, defaultEnd);
  const [facCents, setFacCents] = useState(
    String(Number((defaultRates.fuelAdjustmentRate * 100).toFixed(4))),
  );
  const [facManuallyEdited, setFacManuallyEdited] = useState(Boolean(initialBill));
  const [vatPercent, setVatPercent] = useState(
    String(Number((defaultRates.vatRate * 100).toFixed(1))),
  );

  const [showAdvancedRates, setShowAdvancedRates] = useState(false);
  const [energyCents, setEnergyCents] = useState(
    String(Number((defaultRates.energyRate * 100).toFixed(3))),
  );
  const [energyManuallyEdited, setEnergyManuallyEdited] = useState(
    Boolean(initialBill?.tariffOverride?.energyRate !== undefined),
  );
  const [networkCents, setNetworkCents] = useState(
    String(Number((defaultRates.networkRate * 100).toFixed(3))),
  );
  const [fixedTotalEur, setFixedTotalEur] = useState(
    String(Number((defaultRates.supplyFixedCharge + defaultRates.meterDataCharge).toFixed(2))),
  );
  const [notes, setNotes] = useState(initialBill?.notes ?? '');

  const historicFacMatch = useMemo(
    () =>
      config.autoApplyHistoricFac !== false
        ? lookupHistoricFac(endDate, config.billingFrequency, config.customHistoricFacCents)
        : null,
    [endDate, config.autoApplyHistoricFac, config.billingFrequency, config.customHistoricFacCents],
  );

  // Automatically sync FAC and €300/€600/MT base generation era when End Date changes on a new bill
  useEffect(() => {
    if (!historicFacMatch) return;
    if (!facManuallyEdited) {
      setFacCents(String(Number(historicFacMatch.facCentsPerKwh.toFixed(4))));
    }
    if (!energyManuallyEdited) {
      const targetEnergy =
        historicFacMatch.baseFuelEurMt === 300
          ? historicFacMatch.recommendedEnergyRateEurPerKwh
          : config.tariffDefaults.energyRate;
      setEnergyCents(String(Number((targetEnergy * 100).toFixed(3))));
    }
  }, [historicFacMatch, facManuallyEdited, energyManuallyEdited, config.tariffDefaults.energyRate]);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const [pdfStatus, setPdfStatus] = useState<{
    loading: boolean;
    message?: string;
    isError?: boolean;
  }>({ loading: false });

  const handleQuickPdfFill = async (file: File) => {
    setPdfStatus({ loading: true });
    try {
      const parsed = await parseEacPdfFile(file);
      if (parsed.startDate) setStartDate(parsed.startDate);
      if (parsed.endDate) setEndDate(parsed.endDate);
      if (parsed.meterImportPrev !== undefined && parsed.meterImportCurr !== undefined && parsed.meterExportPrev !== undefined && parsed.meterExportCurr !== undefined) {
        setInputMode('meter');
        setMeterImportPrev(String(parsed.meterImportPrev));
        setMeterImportCurr(String(parsed.meterImportCurr));
        setMeterExportPrev(String(parsed.meterExportPrev));
        setMeterExportCurr(String(parsed.meterExportCurr));
      } else {
        setInputMode('kwh');
      }
      if (parsed.importKwh !== undefined) setImportKwh(String(parsed.importKwh));
      if (parsed.exportKwh !== undefined) setExportKwh(String(parsed.exportKwh));
      if (parsed.fuelAdjustmentRate !== undefined) {
        setFacCents(String(Number((parsed.fuelAdjustmentRate * 100).toFixed(4))));
        setFacManuallyEdited(true);
      } else if (parsed.endDate && config.autoApplyHistoricFac !== false) {
        const hist = lookupHistoricFac(
          parsed.endDate,
          config.billingFrequency,
          config.customHistoricFacCents,
        );
        if (hist) {
          setFacCents(String(Number(hist.facCentsPerKwh.toFixed(4))));
          setFacManuallyEdited(false);
        }
      }
      if (parsed.vatRate !== undefined) {
        setVatPercent(String(Number((parsed.vatRate * 100).toFixed(1))));
      }
      if (parsed.actualBillPaidEur !== undefined) {
        setActualBillPaidEur(String(parsed.actualBillPaidEur));
      }
      if (!notes) {
        setNotes(`Imported from ${file.name}`);
      }

      setPdfStatus({
        loading: false,
        message:
          parsed.parsedFields.length > 0
            ? `Auto-filled from ${file.name}: ${parsed.parsedFields.join(', ')}. Verify values below.`
            : parsed.warnings[0] ?? 'Could not auto-detect fields; please fill manually.',
        isError: parsed.parsedFields.length === 0,
      });
    } catch (err) {
      setPdfStatus({
        loading: false,
        message: err instanceof Error ? err.message : 'Failed to parse PDF.',
        isError: true,
      });
    }
  };

  // Effective kWh based on input mode
  const resolvedImport = useMemo(() => {
    if (inputMode === 'meter') {
      const prev = parseFloat(meterImportPrev);
      const curr = parseFloat(meterImportCurr);
      if (!Number.isNaN(prev) && !Number.isNaN(curr) && curr >= prev) {
        return curr - prev;
      }
      return 0;
    }
    return Math.max(0, parseFloat(importKwh) || 0);
  }, [inputMode, importKwh, meterImportPrev, meterImportCurr]);

  const resolvedExport = useMemo(() => {
    if (inputMode === 'meter') {
      const prev = parseFloat(meterExportPrev);
      const curr = parseFloat(meterExportCurr);
      if (!Number.isNaN(prev) && !Number.isNaN(curr) && curr >= prev) {
        return curr - prev;
      }
      return 0;
    }
    return Math.max(0, parseFloat(exportKwh) || 0);
  }, [inputMode, exportKwh, meterExportPrev, meterExportCurr]);

  const resolvedProduced = useMemo(() => {
    const val = parseFloat(solarProducedKwh);
    return !Number.isNaN(val) && val > 0 ? val : undefined;
  }, [solarProducedKwh]);

  const preview = useMemo(() => {
    const fixedCombined = Math.max(0, parseFloat(fixedTotalEur) || 0);
    const rates = {
      ...defaultRates,
      energyRate: Math.max(0, (parseFloat(energyCents) || 0) / 100),
      networkRate: Math.max(0, (parseFloat(networkCents) || 0) / 100),
      fuelAdjustmentRate: (parseFloat(facCents) || 0) / 100,
      vatRate: Math.max(0, (parseFloat(vatPercent) || 0) / 100),
      supplyFixedCharge: fixedCombined,
      meterDataCharge: 0,
    };

    const availableCredits = openingCreditsKwh + resolvedExport;
    const netBillable = Math.max(0, resolvedImport - availableCredits);
    const closingCredits = Math.max(0, availableCredits - resolvedImport);

    let selfConsumed = 0;
    if (resolvedProduced !== undefined) {
      selfConsumed = Math.max(0, resolvedProduced - resolvedExport);
    } else if (
      config.estimateSelfConsumptionWhenMissing &&
      config.defaultSelfConsumptionRatio > 0 &&
      resolvedExport > 0
    ) {
      const r = config.defaultSelfConsumptionRatio;
      selfConsumed = (resolvedExport * r) / (1 - r);
    }

    const totalConsumption = resolvedImport + selfConsumed;
    const netBill = computeEacBillBreakdown(netBillable, resolvedImport, rates);
    const noSolarBill = computeEacBillBreakdown(totalConsumption, totalConsumption, rates);
    const paidOverride = parseFloat(actualBillPaidEur);
    const effectivePaid = !Number.isNaN(paidOverride) ? paidOverride : netBill.total;
    const savings = noSolarBill.total - effectivePaid;

    return {
      rates,
      netBillable,
      closingCredits,
      selfConsumed,
      totalConsumption,
      netBill,
      noSolarBill,
      effectivePaid,
      savings,
    };
  }, [
    defaultRates,
    fixedTotalEur,
    energyCents,
    networkCents,
    facCents,
    vatPercent,
    openingCreditsKwh,
    resolvedImport,
    resolvedExport,
    resolvedProduced,
    config.estimateSelfConsumptionWhenMissing,
    config.defaultSelfConsumptionRatio,
    actualBillPaidEur,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) return;

    const paidNum = parseFloat(actualBillPaidEur);
    const fixedCombined = Math.max(0, parseFloat(fixedTotalEur) || 0);

    const entry: BillEntry = {
      id: initialBill?.id ?? `bill-${Date.now()}`,
      startDate,
      endDate,
      importKwh: Number(resolvedImport.toFixed(2)),
      exportKwh: Number(resolvedExport.toFixed(2)),
      ...(inputMode === 'meter'
        ? {
            meterImportPrev: parseFloat(meterImportPrev) || undefined,
            meterImportCurr: parseFloat(meterImportCurr) || undefined,
            meterExportPrev: parseFloat(meterExportPrev) || undefined,
            meterExportCurr: parseFloat(meterExportCurr) || undefined,
          }
        : {}),
      solarProducedKwh: resolvedProduced,
      actualBillPaidEur: !Number.isNaN(paidNum) ? Number(paidNum.toFixed(2)) : undefined,
      tariffOverride: {
        energyRate: Math.max(0, (parseFloat(energyCents) || 0) / 100),
        networkRate: Math.max(0, (parseFloat(networkCents) || 0) / 100),
        fuelAdjustmentRate: (parseFloat(facCents) || 0) / 100,
        vatRate: Math.max(0, (parseFloat(vatPercent) || 0) / 100),
        supplyFixedCharge: fixedCombined,
        meterDataCharge: 0,
      },
      notes: notes.trim() || undefined,
    };

    onSave(entry);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#132A33]/50 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={initialBill ? 'Edit EAC Electricity Bill' : 'Log EAC Electricity Bill'}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[#FBF9F5] shadow-2xl ring-1 ring-black/10"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E7E0D3] bg-white px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#14232A]">
              {initialBill ? 'Edit EAC Electricity Bill' : 'Log EAC Electricity Bill'}
            </h2>
            <p className="text-xs text-slate-500">
              Enter your bidirectional smart meter readings (1.8.0 Import &amp; 2.8.0 Export) from
              your EAC bill.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6">
          {/* Quick Single-PDF Auto-Fill Strip */}
          {!initialBill && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3">
              <div className="flex items-center gap-2.5 text-xs text-amber-950">
                {pdfStatus.loading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-amber-700" />
                ) : (
                  <FileUp className="h-4 w-4 text-amber-700" />
                )}
                <span>
                  {pdfStatus.message ? (
                    <span className={pdfStatus.isError ? 'text-rose-700 font-medium' : 'font-medium'}>
                      {pdfStatus.message}
                    </span>
                  ) : (
                    <>
                      <strong>Have an EAC PDF e-bill?</strong> Auto-fill dates, 1.8.0/2.8.0 kWh,
                      FAC, VAT &amp; total locally in your browser.
                    </>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                disabled={pdfStatus.loading}
                className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-[#132A33] ring-1 ring-amber-300 transition hover:bg-amber-100/60 cursor-pointer"
              >
                Choose EAC PDF
              </button>
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleQuickPdfFill(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left inputs */}
            <div className="space-y-4 lg:col-span-7">
              {/* Dates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Period Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#14232A] focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Period End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#14232A] focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Input mode toggle */}
              <div className="flex rounded-xl bg-[#EFEAE0] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setInputMode('kwh')}
                  className={`flex-1 whitespace-nowrap rounded-lg px-2 py-1.5 transition cursor-pointer ${
                    inputMode === 'kwh'
                      ? 'bg-white text-[#14232A] shadow-xs'
                      : 'text-slate-600 hover:text-[#14232A]'
                  }`}
                >
                  Period kWh Totals
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('meter')}
                  className={`flex-1 whitespace-nowrap rounded-lg px-2 py-1.5 transition cursor-pointer ${
                    inputMode === 'meter'
                      ? 'bg-white text-[#14232A] shadow-xs'
                      : 'text-slate-600 hover:text-[#14232A]'
                  }`}
                >
                  Meter Readings (1.8.0 / 2.8.0)
                </button>
              </div>

              {inputMode === 'kwh' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600">
                      Imported from Grid (kWh)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      required
                      placeholder="e.g. 850"
                      value={importKwh}
                      onChange={(e) => setImportKwh(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono-num text-[#14232A] focus:border-teal-600 focus:outline-none"
                    />
                    <span className="mt-0.5 block text-[11px] text-slate-400">
                      EAC register 1.8.0 (IMP)
                    </span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600">
                      Exported to Grid (kWh)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      required
                      placeholder="e.g. 1120"
                      value={exportKwh}
                      onChange={(e) => setExportKwh(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono-num text-[#14232A] focus:border-teal-600 focus:outline-none"
                    />
                    <span className="mt-0.5 block text-[11px] text-slate-400">
                      EAC register 2.8.0 (EXP)
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-[#E7E0D3] bg-white p-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        1.8.0 Import Prev
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="Previous reading"
                        value={meterImportPrev}
                        onChange={(e) => setMeterImportPrev(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-1.5 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        1.8.0 Import Curr
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="Current reading"
                        value={meterImportCurr}
                        onChange={(e) => setMeterImportCurr(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-1.5 text-sm font-mono-num"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        2.8.0 Export Prev
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="Previous reading"
                        value={meterExportPrev}
                        onChange={(e) => setMeterExportPrev(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-1.5 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        2.8.0 Export Curr
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="Current reading"
                        value={meterExportCurr}
                        onChange={(e) => setMeterExportCurr(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-1.5 text-sm font-mono-num"
                      />
                    </div>
                  </div>
                  <div className="flex justify-between rounded-lg bg-[#FBF9F5] px-3 py-1.5 text-xs text-slate-600 font-mono-num">
                    <span>Delta Import: {formatKwh(resolvedImport, 1)}</span>
                    <span>Delta Export: {formatKwh(resolvedExport, 1)}</span>
                  </div>
                </div>
              )}

              {/* Inverter Production (optional) + Actual EAC Bill Paid (optional) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Inverter Total Produced (kWh){' '}
                    <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="From inverter app"
                    value={solarProducedKwh}
                    onChange={(e) => setSolarProducedKwh(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono-num text-[#14232A] focus:border-teal-600 focus:outline-none"
                  />
                  <span className="mt-0.5 block text-[11px] text-teal-700">
                    Self-consumed: {formatKwh(preview.selfConsumed, 0)}
                    {resolvedProduced === undefined && preview.selfConsumed > 0 ? ' (est.)' : ''}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Actual EAC Bill Paid (€){' '}
                    <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={`Auto: ${preview.netBill.total.toFixed(2)}`}
                    value={actualBillPaidEur}
                    onChange={(e) => setActualBillPaidEur(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono-num text-[#14232A] focus:border-teal-600 focus:outline-none"
                  />
                  <span className="mt-0.5 block text-[11px] text-slate-400">
                    Leave blank to use EAC calc
                  </span>
                </div>
              </div>

              {/* Period FAC & VAT */}
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E7E0D3] bg-white p-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Fuel Adjustment (c/kWh)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={facCents}
                    onChange={(e) => {
                      setFacCents(e.target.value);
                      setFacManuallyEdited(true);
                    }}
                    className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-1.5 text-sm font-mono-num"
                  />
                  {historicFacMatch ? (
                    <div className="mt-0.5 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                      <span className="text-teal-700">
                        EAC {historicFacMatch.billingMonthLabel}:{' '}
                        <strong>{historicFacMatch.facCentsPerKwh.toFixed(2)}c</strong>
                      </span>
                      {Math.abs((parseFloat(facCents) || 0) - historicFacMatch.facCentsPerKwh) >
                        0.01 && (
                        <button
                          type="button"
                          onClick={() => {
                            setFacCents(String(Number(historicFacMatch.facCentsPerKwh.toFixed(4))));
                            setFacManuallyEdited(false);
                            const targetEnergy =
                              historicFacMatch.baseFuelEurMt === 300
                                ? historicFacMatch.recommendedEnergyRateEurPerKwh
                                : config.tariffDefaults.energyRate;
                            setEnergyCents(String(Number((targetEnergy * 100).toFixed(3))));
                            setEnergyManuallyEdited(false);
                          }}
                          className="font-semibold text-teal-700 underline hover:text-teal-900 cursor-pointer"
                        >
                          Apply
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="mt-0.5 block text-[11px] text-slate-400">
                      Check EAC bill FAC line
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Domestic VAT (%)
                  </label>
                  <div className="mt-1 flex gap-1.5">
                    {['5', '9', '19'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setVatPercent(preset)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          vatPercent === preset
                            ? 'bg-[#132A33] text-white'
                            : 'bg-[#F3EFE7] text-slate-600 hover:bg-[#E7E0D3]'
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="30"
                      value={vatPercent}
                      onChange={(e) => setVatPercent(e.target.value)}
                      className="w-16 rounded-lg border border-[#DDD5C7] px-2 py-1 text-center text-xs font-mono-num"
                    />
                  </div>
                </div>

                {/* Collapsible advanced rates */}
                <div className="col-span-2 border-t border-[#EFEAE0] pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedRates((v) => !v)}
                    className="flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    {showAdvancedRates ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                    Override Energy, Network &amp; Fixed Charges for this bill
                  </button>
                  {showAdvancedRates && (
                    <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500">
                          Energy (c/kWh)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={energyCents}
                          onChange={(e) => {
                            setEnergyCents(e.target.value);
                            setEnergyManuallyEdited(true);
                          }}
                          className="mt-1 w-full rounded-lg border border-[#DDD5C7] px-2.5 py-1 text-xs font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500">
                          Network (c/kWh)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={networkCents}
                          onChange={(e) => setNetworkCents(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#DDD5C7] px-2.5 py-1 text-xs font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500">
                          Fixed Charges (€)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={fixedTotalEur}
                          onChange={(e) => setFixedTotalEur(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#DDD5C7] px-2.5 py-1 text-xs font-mono-num"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Notes <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Summer A/C heatwave, EV charger installed..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#14232A] focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Right Live EAC Bill Preview */}
            <div className="flex flex-col justify-between rounded-2xl bg-[#132A33] p-5 text-[#F8F5EE] lg:col-span-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <Calculator className="h-4 w-4" />
                  Live EAC Tariff 01 Preview
                </div>

                {/* Credit Rollover */}
                <div className="mt-4 rounded-xl bg-white/[0.06] p-3 text-xs space-y-1.5">
                  <div className="flex justify-between text-slate-300">
                    <span>Opening Banked Credits</span>
                    <span className="font-mono-num">{formatKwh(openingCreditsKwh, 0)}</span>
                  </div>
                  <div className="flex justify-between text-teal-300">
                    <span>+ Exported This Period</span>
                    <span className="font-mono-num">+{formatKwh(resolvedExport, 0)}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>− Grid Imported</span>
                    <span className="font-mono-num">−{formatKwh(resolvedImport, 0)}</span>
                  </div>
                  <div className="flex justify-between border-t border-white/10 pt-1.5 font-semibold text-white">
                    <span>Net Billable Energy</span>
                    <span className="font-mono-num">{formatKwh(preview.netBillable, 0)}</span>
                  </div>
                  <div className="flex justify-between text-amber-300">
                    <span>Closing Credit Bank</span>
                    <span className="font-mono-num">{formatKwh(preview.closingCredits, 0)}</span>
                  </div>
                </div>

                {/* Line Item Breakdown */}
                <div className="mt-4 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Energy Generation (net)</span>
                    <span className="font-mono-num">{formatEur(preview.netBill.energyCharge)}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Fuel Adjustment (net)</span>
                    <span className="font-mono-num">
                      {formatEur(preview.netBill.fuelAdjustment)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Network + PSO (gross imp.)</span>
                    <span className="font-mono-num">
                      {formatEur(
                        preview.netBill.networkCharge +
                          preview.netBill.ancillaryCharge +
                          preview.netBill.psoCharge,
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Fixed Supply &amp; Meter</span>
                    <span className="font-mono-num">{formatEur(preview.netBill.fixedCharges)}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>VAT ({vatPercent || 0}%)</span>
                    <span className="font-mono-num">{formatEur(preview.netBill.vatAmount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>RES Levy (VAT exempt)</span>
                    <span className="font-mono-num">{formatEur(preview.netBill.resLevy)}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-white/15 pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-300">EAC Net Metering Bill</span>
                  <span className="font-display text-2xl font-semibold text-white tabular-nums">
                    {formatEur(preview.effectivePaid)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-xs text-slate-300">
                  <span>Without Solar ({formatKwh(preview.totalConsumption, 0)})</span>
                  <span className="font-mono-num line-through">
                    {formatEur(preview.noSolarBill.total)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-emerald-500/20 px-3 py-2 ring-1 ring-emerald-400/30">
                  <span className="text-xs font-semibold text-emerald-200">
                    Net Savings This Bill
                  </span>
                  <span className="font-mono-num text-base font-bold text-emerald-300">
                    +{formatEur(preview.savings)}
                  </span>
                </div>
                <p className="flex items-start gap-1.5 pt-1 text-[11px] text-slate-400">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Tip: Adding your inverter’s Total Produced kWh captures 100% free daytime
                  self-consumption savings!
                </p>
              </div>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#E7E0D3] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-[#EFEAE0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#132A33] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1C3D4A] cursor-pointer"
            >
              {initialBill ? 'Save Changes' : 'Add EAC Bill'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

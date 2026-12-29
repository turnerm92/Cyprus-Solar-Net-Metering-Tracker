import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  FileUp,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { BillEntry, SystemConfig } from '../types';
import { parseEacPdfFile, type ParsedEacPdfBill } from '../lib/eacPdfParser';
import { addMonthsUtc, formatIsoDate, parseIsoDate } from '../lib/eacCalculator';
import { lookupHistoricFac, type HistoricFacMatch } from '../lib/eacHistoricFac';

interface PdfImportModalProps {
  config: SystemConfig;
  existingBills: BillEntry[];
  isDemoMode: boolean;
  onImportBills: (bills: BillEntry[], replaceDemo: boolean) => void;
  onClose: () => void;
}

interface DraftImportedBill {
  key: string;
  selected: boolean;
  parsed: ParsedEacPdfBill;
  startDate: string;
  endDate: string;
  importKwh: string;
  exportKwh: string;
  solarProducedKwh: string;
  facCents: string;
  facSource: 'pdf' | 'historic' | 'default' | 'manual';
  historicFacMatch: HistoricFacMatch | null;
  vatPercent: string;
  actualBillPaidEur: string;
  notes: string;
  isDuplicate: boolean;
  showRawText: boolean;
}

export const PdfImportModal: React.FC<PdfImportModalProps> = ({
  config,
  existingBills,
  isDemoMode,
  onImportBills,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftImportedBill[]>([]);
  const [replaceDemo, setReplaceDemo] = useState(isDemoMode);

  const defaultFacCents = Number((config.tariffDefaults.fuelAdjustmentRate * 100).toFixed(2));
  const defaultVatPct = Number((config.tariffDefaults.vatRate * 100).toFixed(1));

  const checkDuplicate = (start: string, end: string): boolean => {
    if (!start || !end) return false;
    return existingBills.some((b) => b.startDate === start && b.endDate === end);
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const pdfFiles = Array.from(fileList).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    if (pdfFiles.length === 0) {
      setParseError('Please select one or more PDF files (.pdf).');
      return;
    }

    setParseError(null);
    setIsParsing(true);

    const nextDrafts: DraftImportedBill[] = [];
    const errors: string[] = [];

    for (const file of pdfFiles) {
      try {
        const parsed = await parseEacPdfFile(file);
        const fallbackEnd = parsed.endDate ?? formatIsoDate(new Date());
        const fallbackStart =
          parsed.startDate ??
          formatIsoDate(
            addMonthsUtc(
              parseIsoDate(fallbackEnd),
              config.billingFrequency === 'monthly' ? -1 : -2,
            ),
          );

        const isDup = !isDemoMode && checkDuplicate(fallbackStart, fallbackEnd);
        const historicMatch =
          config.autoApplyHistoricFac !== false
            ? lookupHistoricFac(
                fallbackEnd,
                config.billingFrequency,
                config.customHistoricFacCents,
              )
            : null;

        let resolvedFacCents = String(defaultFacCents);
        let facSource: DraftImportedBill['facSource'] = 'default';
        if (parsed.fuelAdjustmentRate !== undefined) {
          resolvedFacCents = String(Number((parsed.fuelAdjustmentRate * 100).toFixed(4)));
          facSource = 'pdf';
        } else if (historicMatch) {
          resolvedFacCents = String(Number(historicMatch.facCentsPerKwh.toFixed(4)));
          facSource = 'historic';
        }

        nextDrafts.push({
          key: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          selected: !isDup,
          parsed,
          startDate: fallbackStart,
          endDate: fallbackEnd,
          importKwh: parsed.importKwh !== undefined ? String(parsed.importKwh) : '',
          exportKwh: parsed.exportKwh !== undefined ? String(parsed.exportKwh) : '',
          solarProducedKwh: '',
          facCents: resolvedFacCents,
          facSource,
          historicFacMatch: historicMatch,
          vatPercent:
            parsed.vatRate !== undefined
              ? String(Number((parsed.vatRate * 100).toFixed(1)))
              : String(defaultVatPct),
          actualBillPaidEur:
            parsed.actualBillPaidEur !== undefined ? String(parsed.actualBillPaidEur) : '',
          notes: `Imported from ${file.name}`,
          isDuplicate: isDup,
          showRawText: false,
        });
      } catch (err) {
        errors.push(
          `${file.name}: ${err instanceof Error ? err.message : 'Could not read PDF file.'}`,
        );
      }
    }

    setDrafts((prev) => [...prev, ...nextDrafts]);
    if (errors.length > 0) {
      setParseError(errors.join(' · '));
    }
    setIsParsing(false);
  };

  const updateDraft = (key: string, patch: Partial<DraftImportedBill>) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.key !== key) return d;
        const updated = { ...d, ...patch };
        if (patch.startDate !== undefined || patch.endDate !== undefined) {
          updated.isDuplicate =
            !isDemoMode && checkDuplicate(updated.startDate, updated.endDate);
        }
        if (patch.endDate !== undefined && config.autoApplyHistoricFac !== false) {
          const match = lookupHistoricFac(
            updated.endDate,
            config.billingFrequency,
            config.customHistoricFacCents,
          );
          updated.historicFacMatch = match;
          if (match && d.facSource !== 'manual' && d.facSource !== 'pdf') {
            updated.facCents = String(Number(match.facCentsPerKwh.toFixed(4)));
            updated.facSource = 'historic';
          }
        }
        return updated;
      }),
    );
  };

  const removeDraft = (key: string) => {
    setDrafts((prev) => prev.filter((d) => d.key !== key));
  };

  const selectedValidDrafts = drafts.filter((d) => {
    if (!d.selected) return false;
    const imp = parseFloat(d.importKwh);
    const exp = parseFloat(d.exportKwh);
    return Boolean(d.startDate && d.endDate && !Number.isNaN(imp) && !Number.isNaN(exp));
  });

  const handleConfirmImport = () => {
    if (selectedValidDrafts.length === 0) return;

    const entries: BillEntry[] = selectedValidDrafts.map((d, index) => {
      const imp = Math.max(0, parseFloat(d.importKwh) || 0);
      const exp = Math.max(0, parseFloat(d.exportKwh) || 0);
      const prod = parseFloat(d.solarProducedKwh);
      const paid = parseFloat(d.actualBillPaidEur);
      const fac = (parseFloat(d.facCents) || 0) / 100;
      const vat = Math.max(0, (parseFloat(d.vatPercent) || 0) / 100);

      return {
        id: `bill-pdf-${Date.now()}-${index}`,
        startDate: d.startDate,
        endDate: d.endDate,
        importKwh: Number(imp.toFixed(2)),
        exportKwh: Number(exp.toFixed(2)),
        meterImportPrev: d.parsed.meterImportPrev,
        meterImportCurr: d.parsed.meterImportCurr,
        meterExportPrev: d.parsed.meterExportPrev,
        meterExportCurr: d.parsed.meterExportCurr,
        solarProducedKwh: !Number.isNaN(prod) && prod > 0 ? Number(prod.toFixed(2)) : undefined,
        actualBillPaidEur: !Number.isNaN(paid) && paid >= 0 ? Number(paid.toFixed(2)) : undefined,
        tariffOverride: {
          fuelAdjustmentRate: Number(fac.toFixed(6)),
          vatRate: Number(vat.toFixed(4)),
        },
        notes: d.notes.trim() || undefined,
      };
    });

    onImportBills(entries, replaceDemo);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#132A33]/50 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import Cyprus EAC PDF Bills"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-[#FBF9F5] shadow-2xl ring-1 ring-black/10"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E7E0D3] bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <FileUp className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-[#14232A]">
                Import Cyprus EAC PDF Bills
              </h2>
              <p className="text-xs text-slate-500">
                Drop one or multiple English or Greek EAC (ΑΗΚ) e-bills to auto-extract dates,
                1.8.0/2.8.0 kWh, FAC, VAT, and totals.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close PDF import modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Privacy note + Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                void handleFiles(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`group cursor-pointer rounded-3xl border-2 border-dashed p-7 text-center transition ${
              isDragging
                ? 'border-teal-600 bg-teal-50/70'
                : 'border-[#D5CCB9] bg-white hover:border-amber-500 hover:bg-amber-50/30'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={(e) => {
                if (e.target.files?.length) {
                  void handleFiles(e.target.files);
                }
                e.target.value = '';
              }}
              className="hidden"
            />
            {isParsing ? (
              <div className="flex flex-col items-center gap-2 py-2">
                <Loader2 className="h-8 w-8 animate-spin text-teal-700" />
                <p className="text-sm font-semibold text-[#14232A]">
                  Reading EAC PDF layout locally…
                </p>
              </div>
            ) : (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF7F2] text-teal-700 ring-1 ring-[#E7E0D3] transition group-hover:scale-105">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#14232A]">
                  Drop your EAC PDF bill(s) here, or click to browse
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Supports batch upload (select multiple bi-monthly PDFs at once) · English &amp;
                  Greek (ΑΗΚ) formats
                </p>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200/70">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  100% private — parsed locally in your browser, never uploaded
                </div>
              </>
            )}
          </div>

          {parseError && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Parsed Bills Review List */}
          {drafts.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Review Extracted Bills ({drafts.length})
                </h3>
                {isDemoMode && (
                  <label className="flex items-center gap-2 text-xs font-medium text-amber-900 bg-amber-50 px-3 py-1.5 rounded-xl ring-1 ring-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceDemo}
                      onChange={(e) => setReplaceDemo(e.target.checked)}
                      className="rounded accent-[#132A33]"
                    />
                    Clear sample Limassol demo bills when importing
                  </label>
                )}
              </div>

              {drafts.map((d) => {
                const missingRequired =
                  !d.startDate ||
                  !d.endDate ||
                  d.importKwh.trim() === '' ||
                  d.exportKwh.trim() === '';

                return (
                  <div
                    key={d.key}
                    className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                      d.selected ? 'border-[#DDD5C7]' : 'border-[#EFEAE0] opacity-60'
                    }`}
                  >
                    {/* Card top row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1ECE2] pb-3">
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={d.selected}
                          onChange={(e) => updateDraft(d.key, { selected: e.target.checked })}
                          className="h-4 w-4 rounded accent-teal-700 cursor-pointer"
                        />
                        <FileText className="h-4 w-4 text-slate-400" />
                        <span className="text-sm font-semibold text-[#14232A]">
                          {d.parsed.fileName}
                        </span>

                        {d.parsed.confidence === 'high' && !missingRequired ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                            <CheckCircle2 className="h-3 w-3" />
                            Auto-parsed ({d.parsed.parsedFields.length} fields)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/70">
                            <AlertTriangle className="h-3 w-3" />
                            {d.parsed.isLikelyScanned ? 'Scanned PDF — fill below' : 'Review fields'}
                          </span>
                        )}

                        {d.isDuplicate && (
                          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
                            Duplicate period in ledger
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateDraft(d.key, { showRawText: !d.showRawText })}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
                        >
                          {d.showRawText ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                          Extracted Text
                        </button>
                        <button
                          type="button"
                          onClick={() => removeDraft(d.key)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Remove file"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Warnings if any */}
                    {d.parsed.warnings.length > 0 && (
                      <p className="mt-2 text-[11px] text-amber-800">
                        {d.parsed.warnings.join(' ')}
                      </p>
                    )}

                    {/* Editable Fields Grid */}
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">
                          Start Date
                        </label>
                        <input
                          type="date"
                          value={d.startDate}
                          onChange={(e) => updateDraft(d.key, { startDate: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">
                          End Date
                        </label>
                        <input
                          type="date"
                          value={d.endDate}
                          onChange={(e) => updateDraft(d.key, { endDate: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">
                          Import kWh (1.8.0) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="Required"
                          value={d.importKwh}
                          onChange={(e) => updateDraft(d.key, { importKwh: e.target.value })}
                          className={`mt-1 w-full rounded-xl border px-2.5 py-1.5 text-xs font-mono-num ${
                            d.importKwh.trim() === ''
                              ? 'border-amber-400 bg-amber-50/40'
                              : 'border-[#DDD5C7]'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">
                          Export kWh (2.8.0) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="Required"
                          value={d.exportKwh}
                          onChange={(e) => updateDraft(d.key, { exportKwh: e.target.value })}
                          className={`mt-1 w-full rounded-xl border px-2.5 py-1.5 text-xs font-mono-num ${
                            d.exportKwh.trim() === ''
                              ? 'border-amber-400 bg-amber-50/40'
                              : 'border-[#DDD5C7]'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">
                          Actual Bill Paid (€)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Auto-calc"
                          value={d.actualBillPaidEur}
                          onChange={(e) =>
                            updateDraft(d.key, { actualBillPaidEur: e.target.value })
                          }
                          className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-2.5 py-1.5 text-xs font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">
                          FAC (c/kWh)
                        </label>
                        <input
                          type="number"
                          step="0.0001"
                          value={d.facCents}
                          onChange={(e) =>
                            updateDraft(d.key, {
                              facCents: e.target.value,
                              facSource: 'manual',
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-2.5 py-1.5 text-xs font-mono-num"
                        />
                        {d.facSource === 'historic' && d.historicFacMatch && (
                          <span className="mt-0.5 block text-[10px] font-medium text-teal-700">
                            Auto · EAC {d.historicFacMatch.billingMonthLabel}
                          </span>
                        )}
                        {d.facSource === 'pdf' && (
                          <span className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium text-emerald-700">
                            <span>From PDF</span>
                            {d.historicFacMatch &&
                              Math.abs(
                                (parseFloat(d.facCents) || 0) - d.historicFacMatch.facCentsPerKwh,
                              ) > 0.05 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateDraft(d.key, {
                                      facCents: String(
                                        Number(d.historicFacMatch!.facCentsPerKwh.toFixed(4)),
                                      ),
                                      facSource: 'historic',
                                    })
                                  }
                                  className="underline text-teal-700 hover:text-teal-900 cursor-pointer"
                                >
                                  Use EAC {d.historicFacMatch.facCentsPerKwh.toFixed(2)}c
                                </button>
                              )}
                          </span>
                        )}
                        {d.facSource === 'manual' && d.historicFacMatch && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft(d.key, {
                                facCents: String(
                                  Number(d.historicFacMatch!.facCentsPerKwh.toFixed(4)),
                                ),
                                facSource: 'historic',
                              })
                            }
                            className="mt-0.5 block text-[10px] font-medium text-teal-700 underline hover:text-teal-900 cursor-pointer"
                          >
                            Reset to EAC {d.historicFacMatch.facCentsPerKwh.toFixed(2)}c
                          </button>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">
                          VAT (%)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="30"
                          value={d.vatPercent}
                          onChange={(e) => updateDraft(d.key, { vatPercent: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-2.5 py-1.5 text-xs font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">
                          Inverter Output (opt.)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="kWh from app"
                          value={d.solarProducedKwh}
                          onChange={(e) =>
                            updateDraft(d.key, { solarProducedKwh: e.target.value })
                          }
                          className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-2.5 py-1.5 text-xs font-mono-num"
                        />
                      </div>
                    </div>

                    {/* Optional Raw Text Inspector */}
                    {d.showRawText && (
                      <div className="mt-3 rounded-xl bg-[#132A33] p-3 text-[11px] text-slate-200">
                        <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                          <span>Extracted PDF Text ({d.parsed.pageCount} page(s))</span>
                          {d.parsed.bankedCreditsHintKwh !== undefined && (
                            <span>
                              Detected Credit Balance Hint: {d.parsed.bankedCreditsHintKwh} kWh
                            </span>
                          )}
                        </div>
                        <pre className="max-h-44 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-300">
                          {d.parsed.rawText || '(No embedded text found in this PDF.)'}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E0D3] bg-white px-6 py-4">
          <p className="text-xs text-slate-500">
            {drafts.length === 0
              ? 'Upload EAC e-bill PDFs downloaded from eac.com.cy or email.'
              : `${selectedValidDrafts.length} of ${drafts.length} bill(s) ready to import`}
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-[#EFEAE0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedValidDrafts.length === 0}
              onClick={handleConfirmImport}
              className="rounded-xl bg-[#132A33] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1C3D4A] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              Import {selectedValidDrafts.length > 0 ? `${selectedValidDrafts.length} ` : ''}EAC
              Bill{selectedValidDrafts.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

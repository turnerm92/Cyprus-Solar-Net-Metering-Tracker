import React, { useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  Flame,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import type { AppState, CyprusDistrict, ExtraExpense, SystemConfig } from '../types';
import { DEFAULT_EAC_TARIFF_01 } from '../lib/eacCalculator';
import { formatYearMonthShort, getHistoricFacRowsForYear } from '../lib/eacHistoricFac';
import { downloadTextFile } from '../lib/storage';
import { formatDateShort, formatEur } from '../lib/formatters';

interface SettingsViewProps {
  state: AppState;
  onUpdateConfig: (config: SystemConfig) => void;
  onSyncHistoricFac: () => number;
  onAddExpense: (expense: ExtraExpense) => void;
  onDeleteExpense: (id: string) => void;
  onImportState: (newState: AppState) => void;
  onLoadDemo: () => void;
  onStartFresh: () => void;
}

const DISTRICTS: CyprusDistrict[] = ['Nicosia', 'Limassol', 'Larnaca', 'Paphos', 'Famagusta'];

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  onUpdateConfig,
  onSyncHistoricFac,
  onAddExpense,
  onDeleteExpense,
  onImportState,
  onLoadDemo,
  onStartFresh,
}) => {
  const [draft, setDraft] = useState<SystemConfig>(state.config);
  const [savedToast, setSavedToast] = useState(false);

  // Historic FAC viewer & custom month adder
  const [facYear, setFacYear] = useState<number>(2026);
  const [customMonth, setCustomMonth] = useState<string>('2027-01');
  const [customFacCents, setCustomFacCents] = useState<string>('');
  const [syncFacFeedback, setSyncFacFeedback] = useState<string | null>(null);

  const historicYears = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015, 2014, 2013];
  const facRows = getHistoricFacRowsForYear(facYear);
  const customFacEntries = Object.entries(state.config.customHistoricFacCents ?? {}).sort(([a], [b]) =>
    b.localeCompare(a),
  );

  const handleAddCustomFac = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(customFacCents);
    if (!/^\d{4}-\d{2}$/.test(customMonth) || Number.isNaN(val)) return;
    const nextConfig: SystemConfig = {
      ...state.config,
      customHistoricFacCents: {
        ...(state.config.customHistoricFacCents ?? {}),
        [customMonth]: Number(val.toFixed(4)),
      },
    };
    onUpdateConfig(nextConfig);
    setCustomFacCents('');
  };

  const handleDeleteCustomFac = (monthKey: string) => {
    const nextMap = { ...(state.config.customHistoricFacCents ?? {}) };
    delete nextMap[monthKey];
    onUpdateConfig({
      ...state.config,
      customHistoricFacCents: nextMap,
    });
  };

  // Expense form
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<ExtraExpense['category']>('maintenance');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Sync draft when demo/fresh/import replaces config externally
  React.useEffect(() => {
    setDraft(state.config);
  }, [state.config]);

  const netCost = Math.max(0, draft.grossInstallCost - draft.governmentGrant);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig(draft);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  const handleResetTariffDefaults = () => {
    setDraft((prev) => ({
      ...prev,
      tariffDefaults: { ...DEFAULT_EAC_TARIFF_01 },
    }));
  };

  const handleAddExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expAmount);
    if (!expDesc.trim() || Number.isNaN(amt) || amt <= 0) return;
    onAddExpense({
      id: `exp-${Date.now()}`,
      date: expDate,
      description: expDesc.trim(),
      amount: Number(amt.toFixed(2)),
      category: expCategory,
    });
    setExpDesc('');
    setExpAmount('');
  };

  const handleExportJson = () => {
    downloadTextFile(
      `helioscy-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(state, null, 2),
      'application/json',
    );
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (!parsed.config || !Array.isArray(parsed.bills)) {
          throw new Error('Invalid HeliosCY backup file.');
        }
        onImportState({
          ...parsed,
          isDemoMode: false,
          expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
        });
        setImportError(null);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#14232A]">
          System, Investment &amp; EAC Tariff Settings
        </h2>
        <p className="text-sm text-slate-500">
          Configure your solar installation costs, Cyprus RES Fund grant, connection date (for
          36-month credit resets), and EAC Tariff 01 defaults.
        </p>
      </div>

      <form onSubmit={handleSaveConfig} className="space-y-6">
        {/* Card 1: Solar System & Investment */}
        <section className="rounded-3xl border border-[#E7E0D3] bg-white p-6 shadow-xs">
          <h3 className="font-display text-lg font-semibold text-[#14232A]">
            Solar System &amp; Investment Basis
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-semibold text-slate-600">System Name</label>
              <input
                type="text"
                value={draft.systemName}
                onChange={(e) => setDraft({ ...draft, systemName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Cyprus District</label>
              <select
                value={draft.district}
                onChange={(e) =>
                  setDraft({ ...draft, district: e.target.value as CyprusDistrict })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
              >
                {DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                System Capacity (kWp)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                value={draft.capacityKwp}
                onChange={(e) =>
                  setDraft({ ...draft, capacityKwp: Math.max(0.1, Number(e.target.value) || 0) })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                EAC Meter Connection Date
              </label>
              <input
                type="date"
                value={draft.connectionDate}
                onChange={(e) => setDraft({ ...draft, connectionDate: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm"
              />
              <span className="mt-0.5 block text-[11px] text-slate-400">
                Anchors your 36-month net metering credit resets
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                EAC Billing Frequency
              </label>
              <select
                value={draft.billingFrequency}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    billingFrequency: e.target.value as SystemConfig['billingFrequency'],
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
              >
                <option value="bimonthly">Bi-Monthly (Standard EAC Domestic)</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Gross Installation Cost (€)
              </label>
              <input
                type="number"
                step="10"
                min="0"
                value={draft.grossInstallCost}
                onChange={(e) =>
                  setDraft({ ...draft, grossInstallCost: Math.max(0, Number(e.target.value) || 0) })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Cyprus RES Fund Grant / Subsidy (€)
              </label>
              <input
                type="number"
                step="10"
                min="0"
                value={draft.governmentGrant}
                onChange={(e) =>
                  setDraft({ ...draft, governmentGrant: Math.max(0, Number(e.target.value) || 0) })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
              <span className="mt-0.5 block text-[11px] text-slate-400">
                e.g. €1,500 standard Category A1 grant (or €0 if none)
              </span>
            </div>

            <div className="flex flex-col justify-center rounded-2xl bg-[#FAF7F2] px-4 py-3 ring-1 ring-[#E7E0D3]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Net Break-Even Target
              </span>
              <span className="font-display text-2xl font-semibold text-[#14232A] tabular-nums">
                {formatEur(netCost, 0)}
              </span>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-semibold text-slate-600">
                Hardware / Warranty Notes
              </label>
              <input
                type="text"
                placeholder="Panels, inverter model, installer name..."
                value={draft.notes ?? ''}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Self-consumption estimation toggle */}
          <div className="mt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#FAF7F2] p-4 ring-1 ring-[#E7E0D3]">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.autoApplyHistoricFac !== false}
                  onChange={(e) =>
                    setDraft({ ...draft, autoApplyHistoricFac: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded accent-teal-600"
                />
                <span className="text-xs text-slate-700">
                  <strong className="block text-[#14232A]">
                    Automatically apply official EAC Historic FAC (2013–2026)
                  </strong>
                  Matches each bill’s billing month to EAC’s Low Voltage schedule (using the
                  official 1-month Bimonthly offset, Revised Fuel Price from June 2023 onward, and
                  €300 vs €600/MT base generation era automatically).
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#FAF7F2] p-4 ring-1 ring-[#E7E0D3]">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.estimateSelfConsumptionWhenMissing}
                  onChange={(e) =>
                    setDraft({ ...draft, estimateSelfConsumptionWhenMissing: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded accent-teal-600"
                />
                <span className="text-xs text-slate-700">
                  <strong className="block text-[#14232A]">
                    Estimate daytime self-consumption when inverter kWh isn’t logged
                  </strong>
                  When you only enter EAC Import/Export without total inverter output, estimate free
                  on-site solar consumption using the ratio on the right. Leave unchecked for strictly
                  verified grid-only savings.
                </span>
              </label>

              {draft.estimateSelfConsumptionWhenMissing && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Self-Use Ratio:</span>
                  <input
                    type="number"
                    min="5"
                    max="70"
                    step="1"
                    value={Math.round(draft.defaultSelfConsumptionRatio * 100)}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        defaultSelfConsumptionRatio: Math.min(
                          0.7,
                          Math.max(0.05, (Number(e.target.value) || 25) / 100),
                        ),
                      })
                    }
                    className="w-16 rounded-lg border border-[#DDD5C7] bg-white px-2 py-1 text-center text-xs font-mono-num"
                  />
                  <span className="text-xs text-slate-500">%</span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Card 2: Default EAC Tariff 01 Rates */}
        <section className="rounded-3xl border border-[#E7E0D3] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#14232A]">
                Default EAC Tariff 01 (Domestic) Rates
              </h3>
              <p className="text-xs text-slate-500">
                Used as defaults for new bills and the What-If simulator. Individual bills can
                override FAC or VAT.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetTariffDefaults}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C7] px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#FAF7F2] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to EAC Defaults
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Energy Generation (c/kWh)
              </label>
              <input
                type="number"
                step="0.01"
                value={Number((draft.tariffDefaults.energyRate * 100).toFixed(3))}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tariffDefaults: {
                      ...draft.tariffDefaults,
                      energyRate: (Number(e.target.value) || 0) / 100,
                    },
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Network Usage (c/kWh)
              </label>
              <input
                type="number"
                step="0.01"
                value={Number((draft.tariffDefaults.networkRate * 100).toFixed(3))}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tariffDefaults: {
                      ...draft.tariffDefaults,
                      networkRate: (Number(e.target.value) || 0) / 100,
                    },
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Default Fuel Adj. (c/kWh)
              </label>
              <input
                type="number"
                step="0.01"
                value={Number((draft.tariffDefaults.fuelAdjustmentRate * 100).toFixed(3))}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tariffDefaults: {
                      ...draft.tariffDefaults,
                      fuelAdjustmentRate: (Number(e.target.value) || 0) / 100,
                    },
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Default Domestic VAT (%)
              </label>
              <input
                type="number"
                step="0.5"
                value={Number((draft.tariffDefaults.vatRate * 100).toFixed(1))}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tariffDefaults: {
                      ...draft.tariffDefaults,
                      vatRate: (Number(e.target.value) || 0) / 100,
                    },
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                RES Levy (c/kWh · VAT-free)
              </label>
              <input
                type="number"
                step="0.01"
                value={Number((draft.tariffDefaults.resLevyRate * 100).toFixed(3))}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tariffDefaults: {
                      ...draft.tariffDefaults,
                      resLevyRate: (Number(e.target.value) || 0) / 100,
                    },
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">PSO (c/kWh)</label>
              <input
                type="number"
                step="0.001"
                value={Number((draft.tariffDefaults.psoRate * 100).toFixed(4))}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tariffDefaults: {
                      ...draft.tariffDefaults,
                      psoRate: (Number(e.target.value) || 0) / 100,
                    },
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Bi-Monthly Supply (€)
              </label>
              <input
                type="number"
                step="0.01"
                value={draft.tariffDefaults.supplyFixedCharge}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tariffDefaults: {
                      ...draft.tariffDefaults,
                      supplyFixedCharge: Math.max(0, Number(e.target.value) || 0),
                    },
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Bi-Monthly Meter Data (€)
              </label>
              <input
                type="number"
                step="0.01"
                value={draft.tariffDefaults.meterDataCharge}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tariffDefaults: {
                      ...draft.tariffDefaults,
                      meterDataCharge: Math.max(0, Number(e.target.value) || 0),
                    },
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-3">
            {savedToast && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <Check className="h-4 w-4" />
                Settings saved!
              </span>
            )}
            <button
              type="submit"
              className="rounded-xl bg-[#132A33] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#1C3D4A] cursor-pointer"
            >
              Save System &amp; Tariff Settings
            </button>
          </div>
        </section>
      </form>

      {/* Card 2.5: Official EAC Historic FAC Table (2013–2026) & Future Months */}
      <section className="rounded-3xl border border-[#E7E0D3] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-amber-600" />
            <div>
              <h3 className="font-display text-lg font-semibold text-[#14232A]">
                Official EAC Historic FAC Schedule (2013–2026 · Low Voltage)
              </h3>
              <p className="text-xs text-slate-500">
                Built-in official EAC domestic FAC rates. From June 2023 onward, EAC’s{' '}
                <strong>Revised Fuel Price</strong> column is applied automatically; May 2026
                bimonthly reflects the €300 → €600/MT base fuel shift.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={facYear}
              onChange={(e) => setFacYear(Number(e.target.value))}
              className="rounded-xl border border-[#DDD5C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#14232A]"
            >
              {historicYears.map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const n = onSyncHistoricFac();
                setSyncFacFeedback(
                  n > 0
                    ? `Updated ${n} logged bill${n === 1 ? '' : 's'} with official EAC FACs.`
                    : 'All logged bills are already up to date.',
                );
                setTimeout(() => setSyncFacFeedback(null), 3500);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-teal-700" />
              Apply to All Logged Bills
            </button>
          </div>
        </div>

        {syncFacFeedback && (
          <p className="mt-3 rounded-xl bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
            {syncFacFeedback}
          </p>
        )}

        <div className="mt-4 overflow-x-auto rounded-2xl border border-[#EFEAE0]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#EFEAE0] bg-[#FAF7F2] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2.5">Bimonthly Month</th>
                <th className="px-3 py-2.5">Monthly Month</th>
                <th className="px-3 py-2.5 text-right">Fuel (€/MT)</th>
                <th className="px-3 py-2.5 text-right">LV Total (c/kWh)</th>
                <th className="px-3 py-2.5 text-right">LV Revised / Applied</th>
                <th className="px-3 py-2.5 text-right">Base Era</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECE2] font-mono-num">
              {facRows.map((row) => (
                <tr key={row.bimonthlyKey} className="hover:bg-[#FBF9F5]">
                  <td className="px-3 py-2 font-sans font-semibold text-[#14232A]">
                    {row.bimonthlyLabel}
                  </td>
                  <td className="px-3 py-2 font-sans text-slate-500">{row.monthlyLabel}</td>
                  <td className="px-3 py-2 text-right text-slate-600">
                    €{row.fuelPriceEurMt.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-500">
                    {row.totalCents.toFixed(4)}c
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-teal-700">
                    {row.effectiveCents.toFixed(4)}c
                  </td>
                  <td className="px-3 py-2 text-right font-sans">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                        row.baseFuelEurMt === 600
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      €{row.baseFuelEurMt}/MT
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add Future Months (2027+) */}
        <form
          onSubmit={handleAddCustomFac}
          className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl bg-[#FAF7F2] p-3.5"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-600">
              Add Future Billing Month (YYYY-MM)
            </label>
            <input
              type="month"
              value={customMonth}
              onChange={(e) => setCustomMonth(e.target.value)}
              className="mt-1 rounded-xl border border-[#DDD5C7] bg-white px-3 py-1.5 text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600">
              Low Voltage FAC (c/kWh)
            </label>
            <input
              type="number"
              step="0.0001"
              placeholder="e.g. 9.4500"
              value={customFacCents}
              onChange={(e) => setCustomFacCents(e.target.value)}
              className="mt-1 w-36 rounded-xl border border-[#DDD5C7] bg-white px-3 py-1.5 text-xs font-mono-num"
              required
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-[#132A33] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1C3D4A] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Save Month
          </button>
          {customFacEntries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pl-1">
              {customFacEntries.map(([mKey, cents]) => (
                <span
                  key={mKey}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#14232A] ring-1 ring-[#DDD5C7]"
                >
                  {formatYearMonthShort(mKey)}: <strong className="font-mono-num">{cents}c</strong>
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomFac(mKey)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Remove custom FAC"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </form>
      </section>

      {/* Card 3: Ongoing Maintenance & Extra Costs */}
      <section className="rounded-3xl border border-[#E7E0D3] bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Wrench className="h-5 w-5 text-teal-700" />
          <div>
            <h3 className="font-display text-lg font-semibold text-[#14232A]">
              Maintenance, Meter Fees &amp; Upkeep Costs
            </h3>
            <p className="text-xs text-slate-500">
              Deducted from cumulative solar savings so your break-even calculation reflects true
              net cashflow (e.g. EAC meter fee, panel cleaning, inverter repairs).
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddExpenseSubmit}
          className="mt-4 grid gap-3 rounded-2xl bg-[#FAF7F2] p-4 sm:grid-cols-12"
        >
          <input
            type="date"
            value={expDate}
            onChange={(e) => setExpDate(e.target.value)}
            className="rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs sm:col-span-3"
            required
          />
          <input
            type="text"
            placeholder="Description (e.g. Panel cleaning after dust storm)"
            value={expDesc}
            onChange={(e) => setExpDesc(e.target.value)}
            className="rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs sm:col-span-4"
            required
          />
          <select
            value={expCategory}
            onChange={(e) => setExpCategory(e.target.value as ExtraExpense['category'])}
            className="rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs sm:col-span-2"
          >
            <option value="maintenance">Maintenance</option>
            <option value="fees">EAC / Fees</option>
            <option value="hardware">Hardware</option>
            <option value="other">Other</option>
          </select>
          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="€ Amount"
            value={expAmount}
            onChange={(e) => setExpAmount(e.target.value)}
            className="rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-mono-num sm:col-span-2"
            required
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#132A33] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1C3D4A] sm:col-span-1 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>

        {state.expenses.length > 0 ? (
          <ul className="mt-4 divide-y divide-[#F1ECE2] text-sm">
            {state.expenses.map((ex) => (
              <li key={ex.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-medium text-[#14232A]">{ex.description}</span>
                  <span className="ml-2 text-xs text-slate-400">
                    {formatDateShort(ex.date)} · {ex.category}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num font-semibold text-rose-700">
                    −{formatEur(ex.amount)}
                  </span>
                  <button
                    onClick={() => onDeleteExpense(ex.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    title="Remove expense"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-slate-400">No additional upkeep expenses logged.</p>
        )}
      </section>

      {/* Card 4: Data Portability & Demo Controls */}
      <section className="rounded-3xl border border-[#E7E0D3] bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Database className="h-5 w-5 text-amber-600" />
          <div>
            <h3 className="font-display text-lg font-semibold text-[#14232A]">
              Local Data Backup &amp; Sample Data
            </h3>
            <p className="text-xs text-slate-500">
              All data is stored privately in your browser’s local storage. Export a JSON backup any
              time to transfer between devices.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C7] bg-white px-4 py-2 text-xs font-semibold text-[#14232A] hover:bg-[#FAF7F2] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export JSON Backup
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C7] bg-white px-4 py-2 text-xs font-semibold text-[#14232A] hover:bg-[#FAF7F2] cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Import JSON Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            onClick={onLoadDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            Load Cyprus 5.2 kWp Demo Data
          </button>

          <button
            onClick={onStartFresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            Clear All &amp; Start Fresh
          </button>
        </div>

        {importError && <p className="mt-2 text-xs font-medium text-rose-600">{importError}</p>}
      </section>
    </div>
  );
};

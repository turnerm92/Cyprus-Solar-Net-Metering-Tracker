import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileUp,
  LayoutDashboard,
  Plus,
  ReceiptText,
  Settings,
  Sliders,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { AppState, BillEntry, ComputedBill, ExtraExpense, SystemConfig } from './types';
import { computeBreakEvenSummary, computeLedger } from './lib/eacCalculator';
import { lookupHistoricFac } from './lib/eacHistoricFac';
import { CYPRUS_DEMO_STATE, EMPTY_STARTER_STATE } from './lib/sampleData';
import { loadAppState, saveAppState } from './lib/storage';
import { OverviewDashboard } from './components/OverviewDashboard';
import { BillsLedger } from './components/BillsLedger';
import { SimulatorView } from './components/SimulatorView';
import { SettingsView } from './components/SettingsView';
import { BillModal } from './components/BillModal';
import { PdfImportModal } from './components/PdfImportModal';

type NavTab = 'overview' | 'bills' | 'simulator' | 'settings';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [pdfImportOpen, setPdfImportOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<BillEntry | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
    if (isStandalone) return;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const computedBills = useMemo(
    () => computeLedger(state.config, state.bills, state.expenses),
    [state.config, state.bills, state.expenses],
  );

  const summary = useMemo(
    () => computeBreakEvenSummary(state.config, computedBills, state.expenses),
    [state.config, computedBills, state.expenses],
  );

  const lastComputedBill = computedBills[computedBills.length - 1] ?? null;

  const modalOpeningCredits = useMemo(() => {
    if (!editingBill) {
      return lastComputedBill ? lastComputedBill.creditsClosingKwh : 0;
    }
    const idx = computedBills.findIndex((b) => b.entry.id === editingBill.id);
    if (idx <= 0) return 0;
    return computedBills[idx - 1].creditsClosingKwh;
  }, [editingBill, computedBills, lastComputedBill]);

  const handleOpenAddBill = () => {
    setEditingBill(null);
    setBillModalOpen(true);
  };

  const handleOpenEditBill = (computed: ComputedBill) => {
    setEditingBill(computed.entry);
    setBillModalOpen(true);
  };

  const handleSaveBill = (entry: BillEntry) => {
    setState((prev) => {
      const exists = prev.bills.some((b) => b.id === entry.id);
      const nextBills = exists
        ? prev.bills.map((b) => (b.id === entry.id ? entry : b))
        : [...prev.bills, entry];
      return {
        ...prev,
        isDemoMode: false,
        bills: nextBills,
      };
    });
    setBillModalOpen(false);
    setEditingBill(null);
  };

  const handleImportPdfBills = (entries: BillEntry[], replaceDemo: boolean) => {
    setState((prev) => ({
      ...prev,
      isDemoMode: false,
      bills: replaceDemo ? entries : [...prev.bills, ...entries],
      expenses: replaceDemo ? [] : prev.expenses,
    }));
    setPdfImportOpen(false);
    setActiveTab('bills');
  };

  const handleDeleteBill = (id: string) => {
    setState((prev) => ({
      ...prev,
      isDemoMode: false,
      bills: prev.bills.filter((b) => b.id !== id),
    }));
  };

  const handleUpdateConfig = (config: SystemConfig) => {
    setState((prev) => ({
      ...prev,
      isDemoMode: false,
      config,
    }));
  };

  const handleSyncHistoricFac = (): number => {
    let updatedCount = 0;
    const nextBills = state.bills.map((bill) => {
      const match = lookupHistoricFac(
        bill.endDate,
        state.config.billingFrequency,
        state.config.customHistoricFacCents,
      );
      if (!match) return bill;

      const targetEnergy =
        match.baseFuelEurMt === 300
          ? match.recommendedEnergyRateEurPerKwh
          : state.config.tariffDefaults.energyRate;

      const prevFac = bill.tariffOverride?.fuelAdjustmentRate;
      const prevEnergy = bill.tariffOverride?.energyRate;
      if (
        prevFac !== undefined &&
        Math.abs(prevFac - match.facEurPerKwh) < 0.00001 &&
        (prevEnergy === undefined || Math.abs(prevEnergy - targetEnergy) < 0.0001)
      ) {
        return bill;
      }

      updatedCount += 1;
      return {
        ...bill,
        tariffOverride: {
          ...bill.tariffOverride,
          fuelAdjustmentRate: match.facEurPerKwh,
          energyRate: targetEnergy,
        },
      };
    });

    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        autoApplyHistoricFac: true,
      },
      bills: nextBills,
    }));
    return updatedCount;
  };

  const handleAddExpense = (expense: ExtraExpense) => {
    setState((prev) => ({
      ...prev,
      isDemoMode: false,
      expenses: [...prev.expenses, expense],
    }));
  };

  const handleDeleteExpense = (id: string) => {
    setState((prev) => ({
      ...prev,
      isDemoMode: false,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  };

  const handleStartFresh = () => {
    setState({ ...EMPTY_STARTER_STATE });
    setActiveTab('settings');
  };

  const handleLoadDemo = () => {
    setState({ ...CYPRUS_DEMO_STATE });
    setActiveTab('overview');
  };

  const handleImportState = (imported: AppState) => {
    setState(imported);
    setActiveTab('overview');
  };

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; badge?: string }> = [
    {
      id: 'overview',
      label: 'Break-Even Overview',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'bills',
      label: 'EAC Bills & Meter Log',
      icon: <ReceiptText className="h-4 w-4" />,
      badge: String(state.bills.length),
    },
    {
      id: 'simulator',
      label: 'What-If & EAC Calculator',
      icon: <Sliders className="h-4 w-4" />,
    },
    {
      id: 'settings',
      label: 'System & Tariffs',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FBF9F5] bg-mediterranean-glow text-[#14232A]">
      {/* Top Navigation Shell */}
      <header className="safe-top sticky top-0 z-30 border-b border-[#E7E0D3]/80 bg-[#FBF9F5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#132A33] text-amber-400 shadow-sm">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-semibold tracking-tight text-[#14232A]">
                  HeliosCY
                </h1>
                <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 sm:inline-block">
                  Cyprus Net Metering
                </span>
              </div>
              <p className="text-xs text-slate-500">{state.config.systemName}</p>
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          <nav className="hidden items-center gap-1 rounded-2xl bg-[#EFEAE0]/70 p-1 lg:flex">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-white text-[#14232A] shadow-xs'
                      : 'text-slate-600 hover:text-[#14232A]'
                  }`}
                >
                  {item.icon}
                  {item.label}
                  {item.badge && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono-num ${
                        active ? 'bg-[#132A33] text-white' : 'bg-[#E2DBCD] text-slate-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Primary Actions */}
          <div className="flex items-center gap-2">
            {installPrompt && (
              <button
                onClick={handleInstallApp}
                title="Install HeliosCY on your device"
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300/90 bg-teal-50 px-3 py-2.5 text-xs font-semibold text-teal-900 transition hover:bg-teal-100 cursor-pointer"
              >
                <Download className="h-4 w-4 text-teal-700" />
                <span className="hidden md:inline">Install App</span>
              </button>
            )}
            <button
              onClick={() => setPdfImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/90 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 cursor-pointer"
            >
              <FileUp className="h-4 w-4 text-amber-700" />
              <span className="hidden sm:inline">Import PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
            <button
              onClick={handleOpenAddBill}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#132A33] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1C3D4A] cursor-pointer"
            >
              <Plus className="h-4 w-4 text-amber-300" />
              <span className="hidden sm:inline">Log EAC Bill</span>
              <span className="sm:hidden">Log Bill</span>
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Bar */}
        <div className="flex gap-1 overflow-x-auto border-t border-[#EFEAE0] px-4 py-2 lg:hidden">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#132A33] text-white'
                    : 'bg-white text-slate-600 ring-1 ring-[#E7E0D3]'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Sample Demo Banner */}
        {state.isDemoMode && (
          <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/90 px-4 py-3 text-amber-950 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Viewing sample Cyprus 5.2 kWp Net Metering data</strong> (Limassol, 14
                bi-monthly EAC bills). Ready to track your own home?
              </span>
            </div>
            <button
              onClick={handleStartFresh}
              className="shrink-0 rounded-xl bg-[#132A33] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1C3D4A] cursor-pointer"
            >
              Clear Demo &amp; Enter My System
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewDashboard
            config={state.config}
            computedBills={computedBills}
            summary={summary}
            onAddBill={handleOpenAddBill}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'bills' && (
          <BillsLedger
            computedBills={computedBills}
            onAddBill={handleOpenAddBill}
            onImportPdf={() => setPdfImportOpen(true)}
            onSyncHistoricFac={handleSyncHistoricFac}
            onEditBill={handleOpenEditBill}
            onDeleteBill={handleDeleteBill}
          />
        )}

        {activeTab === 'simulator' && <SimulatorView config={state.config} summary={summary} />}

        {activeTab === 'settings' && (
          <SettingsView
            state={state}
            onUpdateConfig={handleUpdateConfig}
            onSyncHistoricFac={handleSyncHistoricFac}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
            onImportState={handleImportState}
            onLoadDemo={handleLoadDemo}
            onStartFresh={handleStartFresh}
          />
        )}

        <footer className="safe-bottom mt-12 border-t border-[#E7E0D3] pt-5 text-center text-xs text-slate-400">
          HeliosCY · Built for Cyprus EAC Tariff 01 Category A1 Net Metering · Calculations stored
          locally in your browser
        </footer>
      </main>

      {/* Add / Edit EAC Bill Modal */}
      {billModalOpen && (
        <BillModal
          config={state.config}
          initialBill={editingBill}
          lastBill={lastComputedBill?.entry ?? null}
          openingCreditsKwh={modalOpeningCredits}
          onSave={handleSaveBill}
          onClose={() => {
            setBillModalOpen(false);
            setEditingBill(null);
          }}
        />
      )}

      {/* Batch EAC PDF Importer Modal */}
      {pdfImportOpen && (
        <PdfImportModal
          config={state.config}
          existingBills={state.bills}
          isDemoMode={state.isDemoMode}
          onImportBills={handleImportPdfBills}
          onClose={() => setPdfImportOpen(false)}
        />
      )}
    </div>
  );
}

export default App;

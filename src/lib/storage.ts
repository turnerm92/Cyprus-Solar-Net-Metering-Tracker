import type { AppState } from '../types';
import { CYPRUS_DEMO_STATE } from './sampleData';
import { DEFAULT_EAC_TARIFF_01 } from './eacCalculator';

const STORAGE_KEY = 'helioscy_solar_tracker_v1';

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return CYPRUS_DEMO_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !parsed.config) {
      return CYPRUS_DEMO_STATE;
    }
    return {
      isDemoMode: Boolean(parsed.isDemoMode),
      config: {
        ...CYPRUS_DEMO_STATE.config,
        ...parsed.config,
        autoApplyHistoricFac: parsed.config.autoApplyHistoricFac ?? true,
        customHistoricFacCents: parsed.config.customHistoricFacCents ?? {},
        tariffDefaults: {
          ...DEFAULT_EAC_TARIFF_01,
          ...(parsed.config.tariffDefaults ?? {}),
        },
      },
      bills: Array.isArray(parsed.bills) ? parsed.bills : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    };
  } catch {
    return CYPRUS_DEMO_STATE;
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

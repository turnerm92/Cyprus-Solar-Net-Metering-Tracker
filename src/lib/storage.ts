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

  // On Android / mobile PWAs and Capacitor WebViews, prefer the native Share sheet
  // when File sharing is supported so backups/CSVs can be saved to Files or Drive cleanly.
  const isTouchMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isTouchMobile && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    try {
      const file = new File([blob], filename, { type: mimeType });
      if (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] })) {
        void navigator.share({ title: filename, files: [file] }).catch(() => {
          triggerAnchorDownload(blob, filename);
        });
        return;
      }
    } catch {
      // Fall through to standard anchor download
    }
  }

  triggerAnchorDownload(blob, filename);
}

function triggerAnchorDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

# HeliosCY — Cyprus Solar Net Metering & Break-Even Tracker

A local-first web app designed specifically for homeowners in Cyprus on the **Electricity Authority of Cyprus (EAC) Tariff 01 Net Metering** scheme (Category A1) to track electricity usage, rolling 36-month kWh credits, actual vs. without-solar bills, and exact payback/break-even progress on their photovoltaic installation.

## Features

- **Break-Even Progress & Trajectory**: Tracks gross installation cost minus Cyprus RES Fund grants and ongoing upkeep/maintenance expenses, projecting your exact break-even date using **Cyprus seasonal solar irradiance weights** so partial-year winter or summer logs stay accurate.
- **Accurate Cyprus EAC Tariff 01 Engine**:
  - Tracks bidirectional smart meter registers (`1.8.0` Grid Import & `2.8.0` Grid Export) — either as direct period kWh or cumulative meter readings.
  - Supports optional total inverter production (kWh) to capture **100% free daytime self-consumption** separately from net-metering export offsets.
  - Models EAC’s exact charge structure: Energy Generation (`17.89 c/kWh`) + variable monthly Fuel Adjustment Clause (FAC) on **net billable units**, Network Usage (`3.93 c/kWh`) + PSO (`0.051 c/kWh`) on **gross imported units**, fixed Supply & Meter Data charges (`€8.94` bi-monthly), domestic **VAT (5% / 9% / 19%)**, and the **VAT-exempt RES & Energy Conservation Fund levy (`0.50 c/kWh`)**.
  - Tracks the **36-month EAC Net Metering credit rollover cycle** anchored to your connection date and warns before unused banked credits expire.
- **What-If Break-Even Lab & Quick EAC Estimator**: Simulate Cyprus VAT returning to 19%, FAC fuel spikes, annual tariff inflation, and daytime self-consumption shifts over a 25-year horizon.
- **Local EAC PDF Bill Import**: Drag and drop one or multiple English or Greek EAC (ΑΗΚ) PDF e-bills directly in the browser (powered by `pdf.js` — files never leave your device) to auto-extract billing period dates, `1.8.0` Import & `2.8.0` Export meter readings, Fuel Adjustment Clause (FAC), VAT %, and total paid, with an interactive review table and raw text inspector.
- **Official 2013–2026 Historic EAC FAC Schedule**: Automatically applies official EAC Low Voltage Fuel Adjustment Clause rates (including the 1-month Bimonthly offset, Revised Fuel Price from June 2023, and the April/May 2026 €300/MT → €600/MT base generation transition) to both imported PDFs and manual bills.
- **Installable Android App (PWA + Native Capacitor APK)**: Works completely offline (including local PDF parsing) as a Progressive Web App from Chrome on Android, or as a standalone native Android `.apk` packaged via Capacitor.
- **Private & Portable**: Stored locally on your device with one-click JSON backup/restore and CSV bill export (using the native Android Share sheet on mobile).

## Installing on Android

### Option 1: Install as a Web App (PWA — Recommended for Instant Updates)
1. Enable GitHub Pages once in **Repository Settings → Pages → Source: GitHub Actions**.
2. Open `https://turnerm92.github.io/Cyprus-Solar-Net-Metering-Tracker/` in **Chrome on Android**.
3. Tap **Install App** in the header (or Chrome menu **⋮ → Add to Home screen / Install app**).

### Option 2: Install as a Native Android APK (Capacitor)
- **Direct Download (Releases):** Open [Releases](https://github.com/turnerm92/Cyprus-Solar-Net-Metering-Tracker/releases/latest) (or tap the direct link [`HeliosCY-Android.apk`](https://github.com/turnerm92/Cyprus-Solar-Net-Metering-Tracker/releases/latest/download/HeliosCY-Android.apk)) on your Android phone to download and install directly — no unzipping required.
- **Build locally in Android Studio:**
  ```bash
  npm run android:sync
  npm run android:open
  ```

## Getting Started

```bash
npm install
npm run dev
```

*(On Windows PowerShell with script execution restricted, use `npm.cmd run dev`.)*

## Scripts

- `npm run dev` — Start local development server (default `http://localhost:5173`)
- `npm run build` — Type-check and build production bundle + PWA service worker to `dist/`
- `npm test` — Run unit tests for the Cyprus EAC Net Metering calculator, PDF parser, and historic FAC schedule
- `npm run android:sync` — Build web assets and sync them into the native Capacitor `android/` project
- `npm run android:open` — Open the native `android/` project in Android Studio

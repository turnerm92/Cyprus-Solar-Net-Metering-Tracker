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
- **Private & Portable**: Stored locally in `localStorage` with one-click JSON backup/restore and CSV bill export.

## Getting Started

```bash
npm install
npm run dev
```

*(On Windows PowerShell with script execution restricted, use `npm.cmd run dev`.)*

## Scripts

- `npm run dev` — Start local development server (default `http://localhost:5173`)
- `npm run build` — Type-check and build production bundle to `dist/`
- `npm test` — Run unit tests for the Cyprus EAC Net Metering calculator

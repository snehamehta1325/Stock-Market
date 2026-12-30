# StockVision AI — Stock Market Analytics

StockVision AI is an educational equity analytics dashboard for exploring Indian stock-market snapshots, comparing sector performance and calculating risk and technical metrics from an uploaded historical price series. It combines a React dashboard, deterministic quantitative analysis, a chronological forecasting experiment and optional Gemini commentary.

**[Open the interactive demo](https://stockvision-ai-sneha-mehta.bloomyfable65.chatgpt.site)** — browser-only, synthetic demo records, CSV upload, risk metrics, and forecasting experiment.

## Screenshots

**Equity dashboard** — undated sample snapshot and illustrative price paths.

![StockVision AI dashboard showing sample Indian equity metrics and charts](docs/screenshots/dashboard.png)

**Historical analytics lab** — risk metrics and chronological forecasting evaluation using synthetic demonstration prices.

![Historical Lab showing risk metrics, price chart, and forecast evaluation](docs/screenshots/historical-lab.png)

## Features

- Search and filter stock snapshots by sector, annual return and monthly return. Upload a compatible snapshot CSV.
- Compare reported stock returns, sectors, volume, turnover and closing-price distributions.
- Explore an equal-weight simulated basket and a weighted snapshot allocation calculator.
- **Historical Lab:** import a one-ticker daily close CSV, calculate total return, annualized volatility, Sharpe ratio, maximum drawdown, SMA (20/50) and Wilder RSI (14).
- **Forecast experiment:** lag-1 log-return linear regression versus a last-close baseline, with a chronological 80/20 split, one-step holdout MAE and RMSE, and explicit results even if the baseline wins.
- Deterministic snapshot summary and offline research assistant; optional Gemini commentary when a key is configured.

## Start locally

Use Node.js 22+ (tested with Node.js 24).

```bash
npm ci
npm run dev
```

Open http://localhost:3000. The app works without an AI key. Optionally copy `.env.example` to `.env.local` and supply `GEMINI_API_KEY` and a supported `GEMINI_MODEL` for your account. Credentials stay server-side; do not commit them.

Production:

```bash
npm run build
npm start
```

### Browser-only demonstration build

Run `npm run build:demo` to create a static version in `dist/`. Serve that directory with a static HTTP server. The demo starts with 18 invented equity symbols and synthetic values, and includes the same filters, CSV upload, historical analytics, forecasting evaluation, and deterministic research assistant. All calculations stay in the browser; the Express APIs and optional Gemini commentary are not enabled in this build.

## Data

1. The bundled snapshot is an **undated sample** of 50 Indian equity records inherited from the original project. It is not current market data. `examples/snapshot.csv` documents the required upload columns. The snapshot uploader expects complete numeric fields including reported 365-day and 30-day returns.
2. The original dashboard's price paths and equal-weight basket are **synthetic illustrations**, not observed prices. The allocation tool reports weighted snapshot returns, not backtested portfolio returns; risk is intentionally unavailable without aligned histories.
3. To analyze actual historical observations, open Historical Lab and upload your own licensed or authorized adjusted daily closing-price CSV (single ticker; dates YYYY-MM-DD; positive, ungrouped prices; header `date,close` or `date,adjusted_close`). The bundled `examples/synthetic_prices.csv` is solely a reproducible demo. No external feed is currently integrated.
4. Risk metrics assume 252 consecutive trading-session observations per year. The risk-free rate is configurable; default is 0%. The forecast uses only training data to fit parameters and uses actual preceding closes to predict each holdout step. It is a research demonstration, not a reliable signal or a multi-step prediction system.

## Architecture

```mermaid
flowchart LR
  A[React and Recharts dashboard] --> B[Snapshot CSV parser]
  A --> C[Historical CSV parser]
  C --> D[Risk and technical metrics]
  C --> E[Chronological regression evaluation]
  A --> F[Express API]
  F --> D
  F --> E
  F --> G[Deterministic snapshot summary]
  F --> H[Optional Gemini commentary]
```

## APIs

| Method | Route | Purpose |
| --- | --- | --- |
| GET | /api/health | Server status |
| POST | /api/analytics | Historical analytics; body `{prices: [{date, close}], annualRiskFreeRate: 0}` (rate as decimal) |
| POST | /api/forecast | Chronological forecasting experiment; body `{prices: [{date, close}]}` |
| POST | /api/insights | Deterministic snapshot analysis |
| POST | /api/chat | Optional Gemini or local research assistant |

## Verification

```bash
npm test
npm run lint
npm run build
npm run smoke
```

The regression tests cover parsing, validation, risk metrics, RSI and chronological evaluation. See `docs/verification.md` for the release checks actually performed.

## Limitations

Not investment advice. No authenticated accounts, streaming market feed, market orders, portfolio optimizer or guarantee of prediction accuracy. Uploaded data is not independently verified. A production public deployment would also need API quotas/rate limits, supported model configuration and operational monitoring.


## License

Original project software and documentation are available under the [MIT License](LICENSE). This grant does not cover third-party libraries, template material, or the inherited equity dataset, which retain their respective rights and terms. The provenance and redistribution rights of the inherited snapshot have not been independently verified.

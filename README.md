# StockVision AI — Stock Market Analytics

A stock-market exploration dashboard built with React, TypeScript and Express. The project combines equity snapshots, sector comparisons and optional Gemini-generated summaries for educational research.

## Technology stack

- React 19, TypeScript, Vite and Tailwind CSS
- Recharts for visualization
- Express for API endpoints
- Google Gemini for optional natural-language insights

## Local development

Install Node.js 22 or newer, then run:

```bash
npm install
npm run dev
```

Set `GEMINI_API_KEY` in a local `.env` file to enable Gemini. Never commit credentials. Without a key, the server uses a local fallback.

## Architecture

```mermaid
flowchart LR
  A[React dashboard] --> B[Express API]
  B --> C[Equity snapshot analysis]
  B --> D[Optional Gemini API]
```

## API

| Endpoint | Purpose |
| --- | --- |
| GET /api/health | Service health |
| POST /api/insights | Equity and sector summaries |
| POST /api/chat | Natural-language exploration |

## Verification

```bash
npm run lint
npm run build
```

Build and runtime verification are pending on the review branch.

## Limitations and roadmap

The current snapshot data does not establish real-time prices, historical volatility, beta, Sharpe ratio or causal explanations for price movements. Historical-price ingestion, validated risk metrics, automated tests and evidence-grounded AI responses are planned improvements. Existing fallback commentary requires review before public release.

This project is educational software, not an investment advisory service.

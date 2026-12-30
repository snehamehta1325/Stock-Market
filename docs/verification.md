# Version 1.0 verification — 30 December 2026

Environment: Linux, Node.js 24.24.0, npm 11.21.3.

| Check | Result |
| --- | --- |
| npm ci | Successfully installed locked dependencies |
| npm test | 13 passed, 0 failed |
| npm run lint | Passed (TypeScript no-emit check) |
| npm run build | Passed (Vite frontend and esbuild backend) |
| npm run smoke | 9 HTTP checks passed against the built production server |
| Browser smoke | Passed in headless Chromium: dashboard render, forecast evaluation, upload and invalid-file handling, demo reset, search filtering; no uncaught page errors |
| Manual screenshot review | Desktop dashboard and Historical Lab inspected |

The Vite build emits a non-blocking bundle-size warning (main JS bundle approximately 682 kB minified, 203 kB gzip). The optional Gemini live path was not called with a real API key; the deterministic no-key path was exercised. No hosted deployment, streaming data provider, or external verification of uploaded data was attempted. All displayed default historical values are synthetic; the forecasting figures are not evidence of real-market accuracy.


## Browser-only demonstration build — 30 December 2026

- All 16 tests passed, including three new checks covering synthetic demo records, snapshot summarization, and deterministic research responses.
- TypeScript no-emit check, production build, and nine production HTTP smoke checks passed again.
- The standalone Vite demo build succeeded; the original equity snapshot rows are absent from the emitted JavaScript.
- Default equity symbols and values in the demo are invented; no live market feed, backend or Gemini key is used. The static demo was deployed successfully at [the public demo URL](https://stockvision-ai-sneha-mehta.bloomyfable65.chatgpt.site). The live browser check confirmed rendering, 18 synthetic records, Historical Lab output, filtering to four high-return records, and a deterministic research-assistant reply. During review, the signed sector-return pie was replaced by a diverging bar comparison to accurately represent negative returns. The production tests, type check, build and nine API smoke checks passed again.

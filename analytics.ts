export type PricePoint = { date: string; close: number };

export function validatePrices(points: PricePoint[]): PricePoint[] {
  if (!Array.isArray(points) || points.length < 3 || points.length > 10000) {
    throw new Error("Expected 3–10,000 daily observations.");
  }
  if (points.some(p => !p || typeof p.date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(p.date) ||
    !Number.isFinite(Date.parse(p.date)) ||
    new Date(p.date).toISOString().slice(0, 10) !== p.date ||
    typeof p.close !== "number" || !Number.isFinite(p.close) || p.close <= 0)) {
    throw new Error("Use valid YYYY-MM-DD dates and positive finite closing prices.");
  }
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.some((p, i) => i > 0 && p.date === sorted[i - 1].date)) {
    throw new Error("Duplicate dates are not supported.");
  }
  return sorted;
}

const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

export function analyzePrices(points: PricePoint[], annualRiskFreeRate = 0) {
  const sorted = validatePrices(points);
  if (!Number.isFinite(annualRiskFreeRate) || annualRiskFreeRate <= -1) {
    throw new Error("Invalid annual risk-free rate.");
  }
  const closes = sorted.map(p => p.close);
  const returns = closes.slice(1).map((p, i) => p / closes[i] - 1);
  if (returns.some(r => !Number.isFinite(r))) throw new Error("Invalid price ratios.");
  const mean = average(returns);
  const sd = Math.sqrt(returns.reduce((a,b) => a + (b - mean) ** 2, 0) / (returns.length - 1));
  let peak = closes[0], maxDrawdown = 0;
  for (const p of closes) {
    peak = Math.max(peak, p);
    maxDrawdown = Math.max(maxDrawdown, 1 - p / peak);
  }
  const sma = (n: number) => closes.length >= n ? average(closes.slice(-n)) : null;
  // Fourteen-session Wilder RSI; flat series is neutral.
  let rsi14: number | null = null;
  if (closes.length >= 15) {
    const diffs = closes.slice(1).map((p, i) => p - closes[i]);
    let gain = average(diffs.slice(0, 14).map(d => Math.max(0, d)));
    let loss = average(diffs.slice(0, 14).map(d => Math.max(0, -d)));
    for (const d of diffs.slice(14)) {
      gain = (gain * 13 + Math.max(0, d)) / 14;
      loss = (loss * 13 + Math.max(0, -d)) / 14;
    }
    rsi14 = loss === 0 ? (gain === 0 ? 50 : 100) : 100 - 100 / (1 + gain / loss);
  }
  return {
    observations: closes.length, startDate: sorted[0].date, endDate: sorted.at(-1)!.date,
    totalReturn: closes.at(-1)! / closes[0] - 1, annualizedVolatility: sd * Math.sqrt(252),
    sharpeRatio: sd > 1e-12 ? (mean - ((1 + annualRiskFreeRate) ** (1 / 252) - 1)) / sd * Math.sqrt(252) : null,
    maxDrawdown, sma20: sma(20), sma50: sma(50), rsi14, dailyReturns: returns,
    assumptions: "Consecutive trading-session adjusted closes; 252 sessions/year; risk-free rate is annual decimal. Returns, volatility and drawdown are decimal fractions."
  };
}

// Fit one-lag ordinary least squares to log returns, using only the training prefix.
// Evaluate one-step-ahead predictions on the untouched chronological test suffix.
export function evaluateForecast(points: PricePoint[]) {
  const sorted = validatePrices(points);
  if (sorted.length < 40) return null;
  const closes = sorted.map(p => p.close);
  const returns = closes.slice(1).map((p, i) => Math.log(p / closes[i]));
  if (returns.some(r => !Number.isFinite(r))) throw new Error("Invalid price ratios.");
  const split = Math.floor(returns.length * 0.8);
  const xs = returns.slice(0, split - 1), ys = returns.slice(1, split);
  const mx = average(xs), my = average(ys);
  const variance = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const slope = variance > 1e-14 ? xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / variance : 0;
  const intercept = my - slope * mx;
  const predict = (previousReturn: number, previousClose: number) => previousClose * Math.exp(intercept + slope * previousReturn);
  const predictions = returns.slice(split).map((_, j) => {
    const i = split + j;
    return { date: sorted[i+1].date, actual: closes[i+1], predicted: predict(returns[i-1], closes[i]), baseline: closes[i] };
  });
  const errors = (key: "predicted" | "baseline") => {
    const differences = predictions.map(p => p[key] - p.actual);
    return { mae: average(differences.map(Math.abs)), rmse: Math.sqrt(average(differences.map(x => x*x))) };
  };
  const nextClose = predict(returns.at(-1)!, closes.at(-1)!);
  if (![nextClose, ...predictions.map(p=>p.predicted)].every(Number.isFinite)) throw new Error("Forecast overflow.");
  return {
    model: "Lag-1 log-return linear regression",
    trainingObservations: split + 1,
    testObservations: predictions.length,
    testStart: predictions[0].date,
    modelError: errors("predicted"), baselineError: errors("baseline"),
    nextClose, baselineNextClose: closes.at(-1)!, predictions
  };
}

export function parsePriceCSV(csv: string): PricePoint[] {
  const lines = csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 4) throw new Error("CSV needs a header and at least three records.");
  const header = lines[0].split(",").map(s => s.trim().replace(/^"|"$/g,"").toLowerCase());
  const date = header.indexOf("date");
  const close = header.findIndex(s => s === "adjusted_close" || s === "adj close");
  const chosenClose = close >= 0 ? close : header.indexOf("close");
  if (date < 0 || chosenClose < 0) throw new Error("Required columns: date,close (or adjusted_close).");
  const points = lines.slice(1).map(line => {
    const values = line.split(",").map(s=>s.trim().replace(/^"|"$/g,""));
    if (values.length !== header.length || !values[chosenClose]) throw new Error("Malformed CSV row. Use ungrouped numeric prices.");
    return { date: values[date], close: Number(values[chosenClose]) };
  });
  return validatePrices(points);
}

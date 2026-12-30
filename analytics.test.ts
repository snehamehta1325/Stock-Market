import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzePrices } from "./analytics";
const prices = [100,120,90,110].map((close,i)=>({date:"2026-01-0"+(i+1),close}));
test("total return and drawdown",()=>{const m=analyzePrices(prices);assert.ok(Math.abs(m.totalReturn-.1)<1e-10);assert.equal(m.maxDrawdown,.25);});
test("short series has unavailable moving averages",()=>{assert.equal(analyzePrices(prices).sma20,null);});
test("constant prices have undefined Sharpe",()=>{assert.equal(analyzePrices(prices.map(p=>({...p,close:100}))).sharpeRatio,null);});
test("reject invalid prices",()=>{assert.throws(()=>analyzePrices(prices.map(p=>({...p,close:0}))));});
test("reject duplicate dates",()=>{assert.throws(()=>analyzePrices([...prices,prices[0]]));});
import { evaluateForecast, parsePriceCSV } from "./analytics";
import { preParsedStocks, parseCSVData } from "./src/data";
test("bundled snapshot contains 50 validated records",()=>assert.equal(preParsedStocks.length,50));
test("snapshot rejects missing columns",()=>assert.throws(()=>parseCSVData("Symbol,price\nXYZ,123")));
test("calendar dates must exist",()=>assert.throws(()=>analyzePrices([{date:"2026-02-30",close:2},...prices])));
test("CSV parser handles CRLF and adjusted close preference",()=>{
  assert.equal(parsePriceCSV("date,close,adjusted_close\r\n2025-01-01,111,100\r\n2025-01-02,120,110\r\n2025-01-03,99,95")[0].close,100);
});
test("CSV parser rejects malformed and nonfinite values",()=>assert.throws(()=>parsePriceCSV("date,close\n2025-01-01,100\n2025-01-02,NaN\n2025-01-03,95")));
test("RSI is 100 for a strictly increasing series",()=>{
  const series=Array.from({length:20},(_,i)=>({date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),close:100+i}));
  assert.equal(analyzePrices(series).rsi14,100);
  assert.equal(analyzePrices(series).sma20,109.5);
});
test("forecast short series is unavailable",()=>assert.equal(evaluateForecast(prices),null));
test("forecast holdout chronological and baseline equals previous close",()=>{
  const series=Array.from({length:60},(_,i)=>({date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),close:100+i+Math.sin(i)*2}));
  const out=evaluateForecast(series)!;
  assert.equal(out.trainingObservations+out.testObservations,60);
  assert.ok(out.testObservations>=12);
  assert.equal(out.predictions[0].baseline,series[out.trainingObservations-1].close);
  assert.ok(Number.isFinite(out.modelError.mae));
  // Changing the first holdout actual cannot influence its own predicted value.
  const changed=series.map((p,i)=>i===out.trainingObservations?{...p,close:p.close*2}:p);
  assert.equal(evaluateForecast(changed)!.predictions[0].predicted,out.predictions[0].predicted);
});

import { summarizeSnapshot, localResearchReply, researchContext } from './research';
import { syntheticSnapshot } from './src/demo';
test('synthetic demonstration records are valid and deterministic', () => {
  const sample = syntheticSnapshot();
  assert.equal(sample.length, 18);
  assert.ok(sample.every(s => s.symbol.startsWith('DEMO-')));
  assert.deepEqual(sample, syntheticSnapshot());
  assert.equal(summarizeSnapshot(sample).source, 'deterministic');
});
test('snapshot summary names the highest and lowest reported returns', () => {
  const sample = syntheticSnapshot();
  const out = summarizeSnapshot(sample);
  assert.equal(out.bestPerformer.return, Math.max(...sample.map(s => s.yearlyPctChng)));
  assert.equal(out.worstPerformer.return, Math.min(...sample.map(s => s.yearlyPctChng)));
});
test('local research assistant avoids inventing historical risk values', () => {
  const sample = syntheticSnapshot();
  assert.match(localResearchReply('What is Sharpe?', researchContext(sample)), /snapshot alone cannot establish/);
  assert.match(localResearchReply('highest return', researchContext(sample)), /DEMO-/);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzePrices } from "./analytics";
const prices = [100,120,90,110].map((close,i)=>({date:"2026-01-0"+(i+1),close}));
test("total return and drawdown",()=>{const m=analyzePrices(prices);assert.ok(Math.abs(m.totalReturn-.1)<1e-10);assert.equal(m.maxDrawdown,.25);});
test("short series has unavailable moving averages",()=>{assert.equal(analyzePrices(prices).sma20,null);});
test("constant prices have undefined Sharpe",()=>{assert.equal(analyzePrices(prices.map(p=>({...p,close:100}))).sharpeRatio,null);});
test("reject invalid prices",()=>{assert.throws(()=>analyzePrices(prices.map(p=>({...p,close:0}))));});
test("reject duplicate dates",()=>{assert.throws(()=>analyzePrices([...prices,prices[0]]));});

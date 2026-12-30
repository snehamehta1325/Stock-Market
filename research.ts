export type Snapshot = { symbol: string; sector: string; yearlyPctChng: number; ltp: number; fiftyTwoWH?: number; fiftyTwoWL?: number };
export function isSnapshot(value: unknown): value is Snapshot {
  const s = value as Partial<Snapshot> | null;
  return !!s && typeof s.symbol === "string" && s.symbol.length > 0 && s.symbol.length <= 100 &&
    typeof s.sector === "string" && s.sector.length > 0 && s.sector.length <= 100 &&
    typeof s.yearlyPctChng === "number" && Number.isFinite(s.yearlyPctChng) &&
    typeof s.ltp === "number" && Number.isFinite(s.ltp) && s.ltp > 0;
}

export function summarizeSnapshot(stocks: Snapshot[]) {
  if (!stocks.length || stocks.length > 5000 || !stocks.every(isSnapshot)) throw new Error("Invalid equity records");
  const sorted = [...stocks].sort((a,b)=>b.yearlyPctChng-a.yearlyPctChng);
  const best = sorted[0], worst = sorted.at(-1)!;
  const sectors = new Map<string, Snapshot[]>();
  for (const s of stocks) sectors.set(s.sector, [...(sectors.get(s.sector) || []),s]);
  const leaders = [...sectors.entries()].map(([sector,values])=>({
    sector,mean:values.reduce((a,b)=>a+b.yearlyPctChng,0)/values.length,
    leader:[...values].sort((a,b)=>b.yearlyPctChng-a.yearlyPctChng)[0]
  })).sort((a,b)=>b.mean-a.mean);
  const top = leaders[0];
  const ranges = stocks.filter(s=>typeof s.fiftyTwoWH==="number" && typeof s.fiftyTwoWL==="number" && Number.isFinite(s.fiftyTwoWH) && Number.isFinite(s.fiftyTwoWL) && s.fiftyTwoWH>s.fiftyTwoWL && s.ltp>=s.fiftyTwoWL && s.ltp<=s.fiftyTwoWH);
  const nearHigh = ranges.filter(s=>(s.ltp-s.fiftyTwoWL!)/(s.fiftyTwoWH!-s.fiftyTwoWL!)>=0.75).length;
  return {
    bestPerformer:{symbol:best.symbol,return:best.yearlyPctChng,reason:"Highest reported annual return in the supplied snapshot."},
    worstPerformer:{symbol:worst.symbol,return:worst.yearlyPctChng,reason:"Lowest reported annual return in the supplied snapshot."},
    sectorLeader:{sector:top.sector,symbol:top.leader.symbol,return:top.leader.yearlyPctChng},
    keyObservations:[
      `Annual return spread: ${(best.yearlyPctChng-worst.yearlyPctChng).toFixed(2)} percentage points.`,
      `Leading sector by equal-weight mean reported return: ${top.sector} (${top.mean.toFixed(2)}%).`,
      ranges.length ? `${nearHigh} of ${ranges.length} valid annual price ranges have closes in the upper quartile.` : "Annual ranges unavailable.",
      "Volatility and Sharpe ratio require historical trading-session prices."
    ],
    investmentStrategySummary:"Descriptive comparison only. Use the Historical Lab to analyze dated price observations. Snapshot values do not establish live prices or causes of returns.",
    source:"deterministic"
  };
}

export function researchContext(stocks: Snapshot[]) {
  return stocks.slice(0,50).map((s:Snapshot)=>({symbol:s.symbol,sector:s.sector,reportedReturn:s.yearlyPctChng,close:s.ltp}));
}

export function localResearchReply(query: string, context: ReturnType<typeof researchContext>): string {
    if (/sharpe|volatility|drawdown/i.test(query)) {
      return "Historical volatility measures variability of daily returns; Sharpe measures excess return per unit of volatility; maximum drawdown measures the largest peak-to-trough loss. Upload adjusted daily closes in Historical Lab for calculations. A snapshot alone cannot establish these values.";
    }
    if (/top|best|highest/i.test(query) && context.length) {
      return [...context].sort((a,b)=>b.reportedReturn-a.reportedReturn).slice(0,3).map(s=>`${s.symbol}: ${s.reportedReturn.toFixed(2)}% reported annual return`).join("\n");
    }
    if (/sector/i.test(query) && context.length) {
      const groups = new Map<string,number[]>();
      for(const s of context) groups.set(s.sector,[...(groups.get(s.sector)||[]),s.reportedReturn]);
      return [...groups.entries()].map(([k,v])=>`${k}: ${(v.reduce((a,b)=>a+b,0)/v.length).toFixed(2)}% average reported annual return`).join("\n");
    }
    return "AI commentary is unavailable. Ask about reported top returns, sectors, Sharpe, volatility or drawdown for deterministic explanations.";
}

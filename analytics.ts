export type PricePoint = { date: string; close: number };

export function analyzePrices(points: PricePoint[], annualRiskFreeRate = 0) {
  if (!Array.isArray(points) || points.length < 3 || points.length > 10000 || !Number.isFinite(annualRiskFreeRate) || annualRiskFreeRate <= -1) throw new Error("Invalid historical series or risk-free rate");
  const sorted = [...points].sort((a,b)=>a.date.localeCompare(b.date));
  if (sorted.some((p,i)=>!/^\d{4}-\d{2}-\d{2}$/.test(p.date) || !Number.isFinite(p.close) || p.close <= 0 || (i>0 && p.date===sorted[i-1].date))) throw new Error("Expected unique dates and positive finite closes");
  const closes=sorted.map(p=>p.close);
  const returns=closes.slice(1).map((p,i)=>p/closes[i]-1);
  const mean=returns.reduce((a,b)=>a+b,0)/returns.length;
  const sd=Math.sqrt(returns.reduce((a,b)=>a+(b-mean)**2,0)/(returns.length-1));
  let peak=closes[0], maxDrawdown=0;
  for(const p of closes){peak=Math.max(peak,p);maxDrawdown=Math.max(maxDrawdown,1-p/peak);}
  const sma=(n:number)=>closes.length>=n?closes.slice(-n).reduce((a,b)=>a+b,0)/n:null;
  return { observations:closes.length, startDate:sorted[0].date,endDate:sorted[sorted.length-1].date,
    totalReturn:closes[closes.length-1]/closes[0]-1, annualizedVolatility:sd*Math.sqrt(252),
    sharpeRatio:sd>0?(mean-(Math.pow(1+annualRiskFreeRate,1/252)-1))/sd*Math.sqrt(252):null,
    maxDrawdown, sma20:sma(20),sma50:sma(50),dailyReturns:returns,
    assumptions:"Consecutive trading-session closes; 252 sessions per year; use adjusted closes for corporate actions. Returns and drawdown are decimal fractions." };
}

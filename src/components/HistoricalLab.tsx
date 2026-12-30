import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { analyzePrices, evaluateForecast, parsePriceCSV, type PricePoint } from '../../analytics';

const pct = (x: number) => (x * 100).toFixed(2) + '%';
const num = (x: number | null) => x === null ? 'N/A' : x.toFixed(2);

function demoPoints(): PricePoint[] {
  const points: PricePoint[] = [];
  const start = new Date('2025-01-02T00:00:00Z');
  let close = 100;
  for (let i=0; points.length<95; i++) {
    const date = new Date(start.getTime() + i*86400000);
    if ([0,6].includes(date.getUTCDay())) continue;
    close *= 1 + 0.001 + 0.009*Math.sin(i*0.83) + 0.004*Math.cos(i*0.23);
    points.push({ date: date.toISOString().slice(0,10), close: Number(close.toFixed(2)) });
  }
  return points;
}

export default function HistoricalLab() {
  const [points, setPoints] = useState<PricePoint[]>(demoPoints);
  const [source, setSource] = useState('Synthetic demonstration');
  const [error, setError] = useState('');
  const [riskFree, setRiskFree] = useState('0');
  const result = useMemo(() => {
    try {
      return { metrics: analyzePrices(points, riskFree === '' ? 0 : Number(riskFree)/100), forecast: evaluateForecast(points), error: '' };
    } catch(e) {
      return { metrics: null, forecast: null, error: e instanceof Error ? e.message : 'Analysis failed.' };
    }
  }, [points,riskFree]);
  const {metrics,forecast} = result;
  const chart = useMemo(() => {
    const byDate = new Map<string, { predicted: number; baseline: number }>(forecast?.predictions.map(p=>[p.date,p] as const) || []);
    return points.map((p,i)=>({
      date:p.date, actual:p.close,
      sma20: i>=19 ? points.slice(i-19,i+1).reduce((sum,v)=>sum+v.close,0)/20 : null,
      forecast:byDate.get(p.date)?.predicted ?? null,
      baseline:byDate.get(p.date)?.baseline ?? null
    }));
  }, [points,forecast]);
  const tiles = metrics ? [
    ['Period return',pct(metrics.totalReturn)],['Annualized volatility',pct(metrics.annualizedVolatility)],
    ['Sharpe ratio',num(metrics.sharpeRatio)],['Max drawdown',pct(metrics.maxDrawdown)],
    ['SMA 20',num(metrics.sma20)],['SMA 50',num(metrics.sma50)],['RSI 14',num(metrics.rsi14)],['Latest close',num(points.at(-1)!.close)]
  ] : [];
  return <section id="historical-lab" className="bg-[#161B22] rounded border border-[#30363D] p-5 space-y-4 min-w-0">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-white">Historical analytics lab</h2>
        <p className="text-sm text-gray-400 mt-1">Upload a daily price series to calculate risk metrics and compare a regression model with a naive baseline.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="bg-[#FFD700] hover:bg-amber-300 rounded px-3 py-2 text-sm font-medium text-black cursor-pointer">Upload price CSV
          <input aria-label="Upload price CSV" type="file" accept=".csv,text/csv" className="sr-only" onChange={async e=>{
            const file=e.target.files?.[0]; e.target.value=''; if(!file)return;
            try {
              if(file.size>2000000)throw new Error('File must be under 2 MB.');
              const parsed=parsePriceCSV(await file.text());
              setPoints(parsed);setSource(file.name);setError('');
            }catch(err){setError(err instanceof Error?err.message:'Unable to read CSV.');}
          }}/>
        </label>
        <button className="border border-gray-700 rounded px-3 py-2 text-sm hover:bg-gray-800" onClick={()=>{setPoints(demoPoints());setSource('Synthetic demonstration');setError('');}}>Reset demo</button>
      </div>
    </div>
    <p className="text-xs text-amber-300" role="status">{source === 'Synthetic demonstration' ? 'Illustrative synthetic prices — not market observations.' : 'User-uploaded data; source and corporate-action adjustments are not independently verified.'} <span className="text-gray-400">File format: date,close or date,adjusted_close. One ticker per file.</span></p>
    <div className="flex flex-wrap items-center gap-4 text-sm text-gray-400">
      <span>{source} · {points.length} price observations</span>
      <label>Annual risk-free rate (%) <input type="number" min="-99.99" step="0.1" value={riskFree} onChange={e=>setRiskFree(e.target.value)} className="w-24 bg-[#0D1117] border border-gray-700 rounded px-2 py-1 text-white ml-1"/></label>
    </div>
    {(error || result.error) && <p role="alert" className="text-rose-300 bg-rose-950/40 border border-rose-800 rounded p-3">{error || result.error}</p>}
    {metrics&&<>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {tiles.map(([label,value])=><div key={label} className="p-3 rounded border border-gray-800 bg-[#0D1117]"><p className="text-xs text-gray-400">{label}</p><p className="text-xl font-mono font-bold mt-1 text-white">{value}</p></div>)}
      </div>
      <div className="h-[320px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chart} margin={{top:12,right:15,bottom:6,left:8}}>
            <CartesianGrid stroke="#30363D" vertical={false}/><XAxis dataKey="date" tick={{fontSize:10,fill:'#9ca3af'}} minTickGap={35}/><YAxis domain={['auto','auto']} tick={{fontSize:11,fill:'#9ca3af'}}/>
            <Tooltip contentStyle={{backgroundColor:'#161B22',border:'1px solid #30363D'}} formatter={(v: number)=>Number(v).toFixed(2)}/><Legend/>
            <Line dataKey="actual" name="Close" stroke="#FACC15" dot={false} strokeWidth={2} isAnimationActive={false}/>
            <Line dataKey="sma20" name="20-session SMA" stroke="#60A5FA" dot={false} isAnimationActive={false}/>
            {forecast&&<Line dataKey="forecast" name="Holdout prediction" stroke="#34D399" strokeDasharray="5 3" dot={false} isAnimationActive={false}/>}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {forecast?<div className="rounded border border-[#30363D] bg-[#0D1117] p-4 space-y-3">
        <div><h3 className="text-sm font-semibold text-white">Chronological forecast evaluation</h3><p className="text-xs text-gray-400 mt-1">{forecast.model} · {forecast.trainingObservations} training prices · {forecast.testObservations} holdout predictions from {forecast.testStart}</p></div>
        <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr className="text-gray-400"><th className="py-2">Method</th><th>MAE</th><th>RMSE</th><th>Next close estimate</th></tr></thead><tbody className="font-mono">
          <tr className="border-t border-gray-800"><td className="py-2">Lag-1 regression</td><td>{num(forecast.modelError.mae)}</td><td>{num(forecast.modelError.rmse)}</td><td>{num(forecast.nextClose)}</td></tr>
          <tr className="border-t border-gray-800"><td className="py-2">Last-close baseline</td><td>{num(forecast.baselineError.mae)}</td><td>{num(forecast.baselineError.rmse)}</td><td>{num(forecast.baselineNextClose)}</td></tr>
        </tbody></table></div>
        <p className="text-xs text-gray-400">{forecast.modelError.mae < forecast.baselineError.mae ? 'Regression has lower MAE on this holdout.' : 'The baseline matches or beats regression on holdout MAE.'} One-step estimates are experimental, not trading signals.</p>
      </div>:<p className="text-sm text-gray-400">Forecast evaluation requires at least 40 daily closes.</p>}
      <p className="text-xs text-gray-500">Assumptions: consecutive trading-session observations, adjusted closes, 252 sessions per year. Sharpe is N/A for constant returns. No investment advice.</p>
    </>}
  </section>;
}

import React, { useState, useMemo } from 'react';
import { Plus, Trash, Check, AlertCircle, Sparkles, Scale, Info, Layers } from 'lucide-react';
import { StockDataPoint } from '../types';

interface PortfolioSimulatorProps {
  stocks: StockDataPoint[];
  onPortfolioChange?: (symbols: string[]) => void;
  id?: string;
}

export default function PortfolioSimulator({ stocks, onPortfolioChange, id }: PortfolioSimulatorProps) {
  const [basket, setBasket] = useState<Array<{ symbol: string; weight: number }>>([
    { symbol: 'RELIANCE', weight: 30 },
    { symbol: 'TCS', weight: 25 },
    { symbol: 'HDFCBANK', weight: 25 },
    { symbol: 'INFY', weight: 20 }
  ]);

  const [selectedToAdd, setSelectedToAdd] = useState('');

  // Synchronize parents on basket changes
  const activeSymbols = useMemo(() => basket.map(b => b.symbol), [basket]);
  
  React.useEffect(() => {
    if (onPortfolioChange) {
      onPortfolioChange(activeSymbols);
    }
  }, [activeSymbols]);

  const totalWeight = useMemo(() => basket.reduce((acc, curr) => acc + curr.weight, 0), [basket]);

  // Available stocks to add (exclude currently added)
  const availableOptions = useMemo(() => {
    return stocks.filter(s => !basket.some(b => b.symbol === s.symbol))
                 .sort((a, b) => a.symbol.localeCompare(b.symbol));
  }, [stocks, basket]);

  // Snapshot arithmetic only. Genuine portfolio risk needs synchronized daily prices.
  const portfolioStats = useMemo(() => {
    if (basket.length === 0 || totalWeight !== 100 || basket.some(b => !stocks.some(s => s.symbol === b.symbol))) return null;
    return { return: basket.reduce((total,b) => total + stocks.find(s=>s.symbol===b.symbol)!.yearlyPctChng * b.weight/100, 0) };
  }, [basket, stocks, totalWeight]);

  React.useEffect(() => {
    setBasket(prev => {
      const kept = prev.filter(b=>stocks.some(s=>s.symbol===b.symbol));
      if (kept.length === prev.length) return prev;
      const next = kept.length ? kept : stocks.slice(0,4).map(s=>({symbol:s.symbol,weight:0}));
      if (!next.length) return [];
      const w = Math.floor(100/next.length);
      return next.map((b,i)=>({...b,weight:i===next.length-1?100-w*(next.length-1):w}));
    });
  }, [stocks]);

  const handleWeightChange = (symbol: string, newWeight: number) => {
    setBasket(prev => prev.map(item => {
      if (item.symbol === symbol) {
        return { ...item, weight: Math.max(0, Math.min(100, newWeight)) };
      }
      return item;
    }));
  };

  const handleAddStock = () => {
    if (!selectedToAdd) return;
    setBasket(prev => {
      const count = prev.length + 1;
      const remains = 100;
      // Re-allocate equally
      const newWeight = Math.floor(remains / count);
      const updated = prev.map(item => ({ ...item, weight: newWeight }));
      updated.push({ symbol: selectedToAdd, weight: 100 - (newWeight * (count - 1)) });
      return updated;
    });
    setSelectedToAdd('');
  };

  const handleRemoveStock = (symbol: string) => {
    setBasket(prev => {
      const filtered = prev.filter(item => item.symbol !== symbol);
      if (filtered.length === 0) return [];
      // Equalize after removal
      const ev = Math.floor(100 / filtered.length);
      return filtered.map((item, idx) => ({
        ...item,
        weight: idx === filtered.length - 1 ? 100 - (ev * (filtered.length - 1)) : ev
      }));
    });
  };

  const handleEqualWeight = () => {
    if (basket.length === 0) return;
    const ev = Math.floor(100 / basket.length);
    setBasket(prev => prev.map((item, idx) => ({
      ...item,
      weight: idx === prev.length - 1 ? 100 - (ev * (prev.length - 1)) : ev
    })));
  };

  return (
    <div 
      id={id || "portfolio-simulator"}
      className="bg-[#161B22] border border-[#30363D] rounded hover:border-[#FFD700]/10 p-5 shadow-lg relative h-full flex flex-col font-sans"
    >
      <div className="flex justify-between items-start border-b border-[#21262D] pb-3 mb-4">
        <div>
          <span className="text-amber-400 text-3xs font-mono font-semibold tracking-wider uppercase flex items-center gap-1.5 mb-1">
            <Layers className="size-3" /> SNAPSHOT ALLOCATION SIMULATOR
          </span>
          <h3 className="text-md font-bold text-white tracking-tight">Active Asset Allocation</h3>
        </div>
        <button
          onClick={handleEqualWeight}
          className="text-2xs font-mono border border-cyan-500/20 hover:border-cyan-400 bg-cyan-500/5 hover:bg-cyan-500/10 text-cyan-400 px-2 py-1 rounded transition-all duration-150 flex items-center gap-1 cursor-pointer"
        >
          <Scale className="size-3" /> EQUAL WEIGHT
        </button>
      </div>

      {/* Simulator Metrics Grid */}
      <div className="grid grid-cols-3 gap-2.5 mb-4 bg-[#0D1117] p-3 rounded border border-[#21262D]">
        <div className="text-center">
          <div className="text-3xs font-mono text-gray-500 uppercase tracking-wider mb-0.5">WEIGHTED 1Y RETURN</div>
          <div className="text-sm font-semibold font-mono text-emerald-400">
            {portfolioStats ? portfolioStats.return.toFixed(2) + '%' : 'N/A'}
          </div>
        </div>
        <div className="text-center border-x border-[#21262D]">
          <div className="text-3xs font-mono text-gray-500 uppercase tracking-wider mb-0.5">VOLATILITY</div>
          <div className="text-sm font-semibold font-mono text-amber-500">
            N/A
          </div>
        </div>
        <div className="text-center">
          <div className="text-3xs font-mono text-gray-500 uppercase tracking-wider mb-0.5">SHARPE RATIO</div>
          <div className="text-sm font-semibold font-mono text-gray-400">
            N/A
          </div>
        </div>
      </div>

      <p className="text-xs text-gray-400 mb-3">Weights combine reported annual returns. Portfolio risk requires aligned historical closes; the separate basket chart is illustrative and equal-weighted.</p>
      {/* Warning message if imbalanced */}
      {totalWeight !== 100 && basket.length > 0 && (
        <div className="bg-[#ef4444]/10 border border-[#ef4444]/20 text-[#f87171] text-2xs p-2.5 rounded-sm flex items-center gap-2 mb-4 font-mono">
          <AlertCircle className="size-3.5 shrink-0" />
          <div className="flex-1 justify-between flex items-center">
            <span>Total allocation weight is {totalWeight}% (Must equal 100%)</span>
            <button onClick={handleEqualWeight} className="underline hover:text-white cursor-pointer ml-1">Resolve</button>
          </div>
        </div>
      )}

      {/* Stock selectors and controls */}
      <div className="space-y-2.5 flex-1 overflow-y-auto pr-1 max-h-[190px] scrollbar-thin">
        {basket.map((item) => {
          const s = stocks.find(st => st.symbol === item.symbol);
          return (
            <div key={item.symbol} className="bg-[#0D1117] p-2.5 rounded flex items-center justify-between border border-[#21262D]/45 hover:border-[#30363D]">
              <div className="w-[85px] truncate">
                <span className="font-mono text-xs font-semibold text-white block">{item.symbol}</span>
                <span className="text-4xs font-mono tracking-widest text-[#8b919e] uppercase block">{s?.sector.split(' ')[0] || 'Equity'}</span>
              </div>

              {/* Slider for Allocation Weight */}
              <div className="flex-1 px-4 flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={item.weight}
                  onChange={(e) => handleWeightChange(item.symbol, parseInt(e.target.value) || 0)}
                  className="w-full h-1 bg-[#21262D] rounded-lg appearance-none cursor-pointer accent-amber-400"
                />
                <span className="font-mono text-xs font-bold text-amber-400 w-10 text-right shrink-0">{item.weight}%</span>
              </div>

              {/* Remove button */}
              <button
                onClick={() => handleRemoveStock(item.symbol)}
                className="text-gray-500 hover:text-rose-400 p-1 rounded hover:bg-[#21262D] transition-all duration-150 cursor-pointer shrink-0"
                title="Remove stock"
              >
                <Trash className="size-3.5" />
              </button>
            </div>
          );
        })}

        {basket.length === 0 && (
          <div className="text-center p-8 text-xs font-mono text-gray-500 italic border border-dashed border-[#30363D] rounded">
            No assets added to current allocation basket. Add equities below to explore allocation.
          </div>
        )}
      </div>

      {/* Dynamic Addition Form */}
      <div className="mt-4 pt-3 border-t border-[#21262D] flex gap-2">
        <select
          value={selectedToAdd}
          onChange={(e) => setSelectedToAdd(e.target.value)}
          className="flex-1 bg-[#0D1117] border border-[#30363D] rounded text-xs px-2 py-2 text-white focus:outline-none focus:border-amber-400/50"
        >
          <option value="">+ SELECT EQUITY INSTRUMENT</option>
          {availableOptions.map(opt => (
            <option key={opt.symbol} value={opt.symbol}>
              {opt.symbol} ({opt.yearlyPctChng >= 0 ? '+' : ''}{opt.yearlyPctChng.toFixed(1)}% Return)
            </option>
          ))}
        </select>
        <button
          onClick={handleAddStock}
          disabled={!selectedToAdd}
          className="bg-amber-400 hover:bg-amber-500 text-slate-900 disabled:opacity-40 disabled:bg-gray-700 disabled:text-gray-500 px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1 shadow cursor-pointer text-nowrap shrink-0"
        >
          <Plus className="size-3.5" /> ADD
        </button>
      </div>
    </div>
  );
}

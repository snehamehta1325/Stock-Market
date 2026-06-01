import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  TooltipProps
} from 'recharts';
import { StockDataPoint, HistoricalPrice } from '../types';

// Custom sleek dark tooltip
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[#161B22]/95 border border-[#30363D] px-3 py-2 rounded shadow-2xl font-mono text-xs">
        <p className="text-gray-400 mb-1">{label}</p>
        {payload.map((entry, index) => (
          <p key={index} style={{ color: entry.color }} className="flex justify-between gap-6">
            <span>{entry.name}:</span>
            <span className="font-semibold">
              {entry.name?.toLowerCase().includes('volume') 
                ? `${entry.value?.toLocaleString()} Lacs` 
                : entry.name?.toLowerCase().includes('change') || entry.name?.toLowerCase().includes('return')
                ? `${Number(entry.value).toFixed(2)}%`
                : `₹${Number(entry.value).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
              }
            </span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

// Colors matching the investment platform style guide
const COLORS = ['#FFD700', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#14b8a6', '#0ea5e9', '#6366f1'];

interface ChartProps {
  stocks: StockDataPoint[];
  historicalMap: Record<string, HistoricalPrice[]>;
  selectedStocks: string[];
  onSelectStock?: (sym: string) => void;
  selectedSector: string;
  onSelectSector?: (sec: string) => void;
  id?: string;
}

// A. Portfolio Growth Trend Component
export function PortfolioGrowthTrend({ historicalMap, selectedStocks, stocks }: { historicalMap: Record<string, HistoricalPrice[]>; selectedStocks: string[]; stocks: StockDataPoint[] }) {
  const chartData = useMemo(() => {
    const symbols = selectedStocks.length > 0 ? selectedStocks : ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK']; // default basket
    // Aggregate daily values to show portfolio total
    const sampleSeries = historicalMap[symbols[0]];
    if (!sampleSeries) return [];

    return sampleSeries.map((p, index) => {
      let totalPortfolioValue = 0;
      symbols.forEach(sym => {
        const hist = historicalMap[sym];
        if (hist && hist[index]) {
          // Assume equal allocation value starting ₹10,000 per stock initially
          // Normalized price change index starting at 100
          const startPrice = hist[0]?.price || 1;
          const currentPrice = hist[index].price;
          const indexValue = (currentPrice / startPrice) * 10000;
          totalPortfolioValue += indexValue;
        }
      });

      return {
        date: p.date,
        PortfolioValue: parseFloat(totalPortfolioValue.toFixed(2))
      };
    });
  }, [historicalMap, selectedStocks]);

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="colorPortfolio" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#FFD700" stopOpacity={0.2}/>
              <stop offset="95%" stopColor="#FFD700" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
          <XAxis 
            dataKey="date" 
            stroke="#8B949E" 
            fontSize={10} 
            tickLine={false} 
            tickFormatter={(str) => {
              if (!str) return '';
              const parts = str.split('-');
              return `${parts[1]}/${parts[2]}`; // Shorten standard date YYYY-MM-DD
            }}
          />
          <YAxis 
            stroke="#8B949E" 
            fontSize={10} 
            tickLine={false} 
            domain={['auto', 'auto']}
            tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area type="monotone" dataKey="PortfolioValue" name="Portfolio Value" stroke="#FFD700" strokeWidth={2} fillOpacity={1} fill="url(#colorPortfolio)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// B. Stock Performance Comparison Component
export function StockPerformanceComparison({ historicalMap, selectedStocks }: { historicalMap: Record<string, HistoricalPrice[]>; selectedStocks: string[] }) {
  const symbolsToCompare = selectedStocks.length > 0 ? selectedStocks.slice(0, 5) : ['HDFCBANK', 'TCS', 'INFY', 'RELIANCE'];

  const chartData = useMemo(() => {
    if (symbolsToCompare.length === 0) return [];
    const baseSym = symbolsToCompare[0];
    const baseSeries = historicalMap[baseSym];
    if (!baseSeries) return [];

    return baseSeries.map((p, idx) => {
      const dataPoint: any = { date: p.date };
      symbolsToCompare.forEach(sym => {
        const series = historicalMap[sym];
        if (series && series[idx] && series[0]) {
          // Calculate rebased performance starting at 100% (0% return)
          const basePrice = series[0].price;
          const cumulativeReturn = ((series[idx].price - basePrice) / basePrice) * 100;
          dataPoint[sym] = parseFloat(cumulativeReturn.toFixed(2));
        }
      });
      return dataPoint;
    });
  }, [historicalMap, symbolsToCompare]);

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
          <XAxis 
            dataKey="date" 
            stroke="#8B949E" 
            fontSize={10} 
            tickLine={false}
            tickFormatter={(str) => {
              if (!str) return '';
              const parts = str.split('-');
              return `${parts[1]}/${parts[2]}`;
            }}
          />
          <YAxis 
            stroke="#8B949E" 
            fontSize={10} 
            tickLine={false}
            tickFormatter={(val) => `${val > 0 ? '+' : ''}${val.toFixed(0)}%`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace', paddingBottom: '10px' }} />
          {symbolsToCompare.map((sym, index) => (
            <Line
              key={sym}
              type="monotone"
              dataKey={sym}
              name={sym}
              stroke={COLORS[index % COLORS.length]}
              strokeWidth={1.8}
              dot={false}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// C. Monthly Returns Analysis Component
export function MonthlyReturnsAnalysis({ stocks }: { stocks: StockDataPoint[] }) {
  const chartData = useMemo(() => {
    // Bucket stocks by returns 30 d % chng
    const bins = [
      { name: '< -10%', count: 0, color: '#ef4444' },
      { name: '-10% to -5%', count: 0, color: '#f87171' },
      { name: '-5% to 0%', count: 0, color: '#fca5a5' },
      { name: '0% to +5%', count: 0, color: '#a7f3d0' },
      { name: '+5% to +10%', count: 0, color: '#34d399' },
      { name: '> +10%', count: 0, color: '#10b981' }
    ];

    stocks.forEach(s => {
      const ret = s.monthlyPctChng;
      if (ret < -10) bins[0].count++;
      else if (ret < -5) bins[1].count++;
      else if (ret < 0) bins[2].count++;
      else if (ret < 5) bins[3].count++;
      else if (ret < 10) bins[4].count++;
      else bins[5].count++;
    });

    return bins;
  }, [stocks]);

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
          <XAxis dataKey="name" stroke="#8B949E" fontSize={9} tickLine={false} />
          <YAxis stroke="#8B949E" fontSize={10} tickLine={false} allowDecimals={false} />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="count" name="Stock Count">
            {chartData.map((entry, idx) => (
              <Cell key={`cell-${idx}`} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// D. Top 10 Performing Stocks Component
export function TopTenPerformingStocks({ stocks, onSelectStock }: { stocks: StockDataPoint[]; onSelectStock?: (sym: string) => void }) {
  const chartData = useMemo(() => {
    return [...stocks]
      .sort((a, b) => b.yearlyPctChng - a.yearlyPctChng)
      .slice(0, 10)
      .map(s => ({
        name: s.symbol,
        return: parseFloat(s.yearlyPctChng.toFixed(2))
      }));
  }, [stocks]);

  const handleClick = (state: any) => {
    if (state && state.activePayload && onSelectStock) {
      const sym = state.activePayload[0].payload.name;
      onSelectStock(sym);
    }
  };

  return (
    <div className="h-[280px] w-full cursor-pointer">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart 
          data={chartData} 
          layout="vertical" 
          margin={{ top: 10, right: 20, left: 10, bottom: 0 }}
          onClick={handleClick}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#21262D" horizontal={false} />
          <XAxis type="number" stroke="#8B949E" fontSize={10} tickLine={false} suffix="%" />
          <YAxis dataKey="name" type="category" stroke="#8B949E" fontSize={9} tickLine={false} width={80} />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="return" name="1-Year Return" radius={[0, 4, 4, 0]}>
            {chartData.map((entry, idx) => (
              <Cell key={`cell-${idx}`} fill={entry.return >= 0 ? '#10b981' : '#ef4444'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// E. Sector Performance (Donut) Component
export function SectorPerformance({ stocks, onSelectSector, selectedSector }: { stocks: StockDataPoint[]; onSelectSector?: (sec: string) => void; selectedSector: string }) {
  const chartData = useMemo(() => {
    const sectors: Record<string, { totalReturn: number; count: number }> = {};
    stocks.forEach(s => {
      if (!sectors[s.sector]) {
        sectors[s.sector] = { totalReturn: 0, count: 0 };
      }
      sectors[s.sector].totalReturn += s.yearlyPctChng;
      sectors[s.sector].count += 1;
    });

    return Object.entries(sectors).map(([name, val]) => ({
      name,
      value: parseFloat((val.totalReturn / val.count).toFixed(2)),
      count: val.count
    })).sort((a, b) => b.value - a.value);
  }, [stocks]);

  const onPieClick = (data: any, idx: number) => {
    if (onSelectSector) {
      // Toggle selection or select
      onSelectSector(selectedSector === data.name ? "" : data.name);
    }
  };

  return (
    <div className="h-[280px] w-full flex flex-col items-center justify-center">
      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={80}
              paddingAngle={3}
              dataKey="value"
              nameKey="name"
              onClick={onPieClick}
            >
              {chartData.map((entry, index) => {
                const isSelected = selectedSector === entry.name;
                return (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={COLORS[index % COLORS.length]} 
                    stroke={isSelected ? '#38bdf8' : '#161B22'} 
                    strokeWidth={isSelected ? 3 : 1}
                    className="cursor-pointer transition-all duration-300 hover:opacity-90"
                  />
                );
              })}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-4xs font-mono text-gray-400 mt-2 max-h-[60px] overflow-y-auto w-full px-2">
        {chartData.map((entry, index) => (
          <button 
            key={entry.name}
            onClick={() => onSelectSector && onSelectSector(selectedSector === entry.name ? "" : entry.name)}
            className={`flex items-center gap-1.5 transition-all text-3xs ${selectedSector === entry.name ? 'text-white border-b border-sky-400 font-semibold' : 'text-gray-400 hover:text-white'}`}
          >
            <span className="size-2 rounded-full inline-block" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
            <span>{entry.name} ({entry.value.toFixed(0)}%)</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// F. Trading Volume Analysis Component
export function TradingVolumeAnalysis({ stocks, onSelectStock }: { stocks: StockDataPoint[]; onSelectStock?: (sym: string) => void }) {
  const chartData = useMemo(() => {
    return [...stocks]
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 15)
      .map(s => ({
        name: s.symbol,
        volume: s.volume,
        turnover: s.turnover
      }));
  }, [stocks]);

  const handleBarClick = (state: any) => {
    if (state && state.activePayload && onSelectStock) {
      const sym = state.activePayload[0].payload.name;
      onSelectStock(sym);
    }
  };

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart 
          data={chartData} 
          margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          onClick={handleBarClick}
        >
          <defs>
            <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25}/>
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
          <XAxis dataKey="name" stroke="#8B949E" fontSize={8} tickLine={false} interval={0} angle={-35} textAnchor="end" height={45} />
          <YAxis stroke="#8B949E" fontSize={10} tickLine={false} tickFormatter={(val) => `${val} L`} />
          <Tooltip content={<CustomTooltip />} />
          <Area type="monotone" dataKey="volume" name="Volume (lacs)" stroke="#3b82f6" strokeWidth={1.5} fillOpacity={1} fill="url(#colorVolume)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// G. Closing Price Distribution (Histogram) Component
export function ClosingPriceDistribution({ stocks }: { stocks: StockDataPoint[] }) {
  const chartData = useMemo(() => {
    // Distribute closing prices into buckets
    const buckets = [
      { name: '₹0-500', count: 0 },
      { name: '₹500-1k', count: 0 },
      { name: '₹1k-2k', count: 0 },
      { name: '₹2k-5k', count: 0 },
      { name: '₹5k-10k', count: 0 },
      { name: '₹10k+', count: 0 }
    ];

    stocks.forEach(s => {
      const price = s.ltp;
      if (price <= 500) buckets[0].count++;
      else if (price <= 1000) buckets[1].count++;
      else if (price <= 2000) buckets[2].count++;
      else if (price <= 5000) buckets[3].count++;
      else if (price <= 10000) buckets[4].count++;
      else buckets[5].count++;
    });

    return buckets;
  }, [stocks]);

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
          <XAxis dataKey="name" stroke="#8B949E" fontSize={10} tickLine={false} />
          <YAxis stroke="#8B949E" fontSize={10} tickLine={false} allowDecimals={false} />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="count" name="Stock Count" fill="#FFD700" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

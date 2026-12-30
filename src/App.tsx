import React, { useState, useEffect, useMemo } from 'react';
import { 
  TrendingUp, 
  Search, 
  Filter, 
  Upload, 
  FileSpreadsheet, 
  Sparkles, 
  Layers, 
  Calendar, 
  Minimize2, 
  ExternalLink,
  RefreshCw,
  Clock,
  ChevronRight,
  TrendingDown,
  BarChart3,
  ListFilter
} from 'lucide-react';
import { preParsedStocks, generateStockHistory, parseCSVData } from './data';
import { StockDataPoint, HistoricalPrice, ExecutiveInsights } from './types';
import MetricCard from './components/MetricCard';
import { 
  PortfolioGrowthTrend, 
  StockPerformanceComparison, 
  MonthlyReturnsAnalysis, 
  TopTenPerformingStocks, 
  SectorPerformance, 
  TradingVolumeAnalysis, 
  ClosingPriceDistribution 
} from './components/DashboardCharts';
import AIAdvisorPanel from './components/AIAdvisorPanel';
import PortfolioSimulator from './components/PortfolioSimulator';
import HistoricalLab from './components/HistoricalLab';
import { STATIC_DEMO, syntheticSnapshot } from './demo';
import { summarizeSnapshot } from '../research';

const initialStocks = STATIC_DEMO ? syntheticSnapshot() : preParsedStocks;

export default function App() {
  // Master Stocks State (Default pre-loaded with Nifty 50 stocks)
  const [stocks, setStocks] = useState<StockDataPoint[]>(initialStocks);
  const [activeFileName, setActiveFileName] = useState(STATIC_DEMO ? "synthetic_equity_demo.csv" : "bundled_demo_snapshot.csv");
  const [dragActive, setDragActive] = useState(false);
  
  // Drill-down states
  const [selectedStockSymbol, setSelectedStockSymbol] = useState(STATIC_DEMO ? initialStocks[0].symbol : "RELIANCE");
  const [selectedSector, setSelectedSector] = useState("");
  
  // Interactive Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedYearCode, setSelectedYearCode] = useState("AllTime"); // AllTime | HighPerformers | Volatiles
  const [selectedMonthCode, setSelectedMonthCode] = useState("All"); // All | PositiveMoM | NegativeMoM

  // Dynamic Portfolio Tracker symbols
  const [portfolioSymbols, setPortfolioSymbols] = useState<string[]>(STATIC_DEMO ? initialStocks.slice(0, 4).map(s => s.symbol) : ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY']);

  // Dynamic AI generated insights
  const [executiveBriefs, setExecutiveBriefs] = useState<ExecutiveInsights | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);


  // Keep a calculated map of 1-year historical prices for our active stock charts
  const historicalMap = useMemo(() => {
    const map: Record<string, HistoricalPrice[]> = {};
    stocks.forEach(s => {
      map[s.symbol] = generateStockHistory(s);
    });
    return map;
  }, [stocks]);

  // Handle live CSV file drag / upload triggers
  const handleCSVUpload = (text: string, filename: string) => {
    try {
      const parsed = parseCSVData(text);
      if (parsed.length > 0) {
        setStocks(parsed);
        setActiveFileName(filename);
        // Reset drilldown
        setSelectedStockSymbol(parsed[0].symbol);
        setPortfolioSymbols(parsed.slice(0,4).map(s=>s.symbol));
        setSelectedSector("");
        setSearchTerm("");
      } else {
        alert("Unable to detect compatible stock metrics in this CSV. Please verify column fields.");
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "Error reading CSV.");
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      e.target.value = "";
      if (file.size > 2000000) { alert("CSV must be under 2 MB."); return; }
      const reader = new FileReader();
      reader.onload = (evt) => {
        if (evt.target?.result) {
          handleCSVUpload(evt.target.result as string, file.name);
        }
      };
      reader.readAsText(file);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.size > 2000000) { alert("CSV must be under 2 MB."); return; }
      if (file.name.endsWith('.csv')) {
        const reader = new FileReader();
        reader.onload = (evt) => {
          if (evt.target?.result) {
            handleCSVUpload(evt.target.result as string, file.name);
          }
        };
        reader.readAsText(file);
      } else {
        alert("Please load CSV format datasets only.");
      }
    }
  };

  // Perform dynamic aggregations and filtering
  const filteredStocks = useMemo(() => {
    return stocks.filter(s => {
      // Name Search
      const matchesSearch = s.symbol.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            s.sector.toLowerCase().includes(searchTerm.toLowerCase());
      
      // Sector filter
      const matchesSector = selectedSector === "" || s.sector === selectedSector;
      
      // Dynamic metric filters matching quantitative codes
      let matchesYear = true;
      if (selectedYearCode === "HighPerformers") {
        matchesYear = s.yearlyPctChng > 40;
      } else if (selectedYearCode === "Volatiles") {
        matchesYear = Math.abs(s.fiftyTwoWH - s.fiftyTwoWL) / s.fiftyTwoWL > 0.5;
      }

      let matchesMonth = true;
      if (selectedMonthCode === "PositiveMoM") {
        matchesMonth = s.monthlyPctChng > 0;
      } else if (selectedMonthCode === "NegativeMoM") {
        matchesMonth = s.monthlyPctChng < 0;
      }

      return matchesSearch && matchesSector && matchesYear && matchesMonth;
    });
  }, [stocks, searchTerm, selectedSector, selectedYearCode, selectedMonthCode]);

  // KPI Counter Aggregations
  const kpis = useMemo(() => {
    const total = filteredStocks.length;
    if (total === 0) {
      return { total: 0, avgReturn: 0, maxReturn: 0, minReturn: 0, avgVolume: 0, bestStock: "N/A" };
    }

    let sumReturn = 0;
    let sumVolume = 0;
    let maxRet = -9999;
    let minRet = 9999;
    let bestStockSymbol = "N/A";

    filteredStocks.forEach(s => {
      sumReturn += s.yearlyPctChng;
      sumVolume += s.volume;
      if (s.yearlyPctChng > maxRet) {
        maxRet = s.yearlyPctChng;
        bestStockSymbol = s.symbol;
      }
      if (s.yearlyPctChng < minRet) {
        minRet = s.yearlyPctChng;
      }
    });

    return {
      total,
      avgReturn: parseFloat((sumReturn / total).toFixed(2)),
      maxReturn: parseFloat(maxRet.toFixed(2)),
      minReturn: parseFloat(minRet.toFixed(2)),
      avgVolume: parseFloat((sumVolume / total).toFixed(1)),
      bestStock: bestStockSymbol
    };
  }, [filteredStocks]);

  const [insightsError, setInsightsError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setExecutiveBriefs(null);
    setInsightsError("");
    if (!filteredStocks.length) { setInsightsLoading(false); return () => controller.abort(); }
    setInsightsLoading(true);
    const timer = setTimeout(async () => {
      try {
        if (STATIC_DEMO) {
          if (!controller.signal.aborted) setExecutiveBriefs(summarizeSnapshot(filteredStocks));
          return;
        }
        const response = await fetch('/api/insights', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stocks: filteredStocks }), signal: controller.signal
        });
        if (!response.ok) throw new Error("Summary unavailable");
        const data = await response.json();
        if (!controller.signal.aborted) setExecutiveBriefs(data);
      } catch {
        if (!controller.signal.aborted) setInsightsError("Summary unavailable. Try again after changing filters.");
      } finally {
        if (!controller.signal.aborted) setInsightsLoading(false);
      }
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [filteredStocks]);

  // Reset all filters in one click
  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedSector("");
    setSelectedYearCode("AllTime");
    setSelectedMonthCode("All");
  };

  // Selected drill-down stock data focus
  const focusedStock = useMemo(() => {
    return stocks.find(s => s.symbol === selectedStockSymbol) || stocks[0];
  }, [stocks, selectedStockSymbol]);

  return (
    <div className="bg-[#0D1117] min-h-screen text-white font-sans flex flex-col selection:bg-[#FFD700] selection:text-slate-900">
      
      {/* Top Professional Banner / Header */}
      <header className="border-b border-gray-800 bg-[#161B22] px-6 py-3.5 flex items-center justify-between sticky top-0 z-50 shadow-md">
        <div className="flex items-center gap-3">
          <div className="bg-[#FFD700] text-black p-1.5 rounded flex items-center justify-center font-bold font-mono tracking-tight shadow">
            <TrendingUp className="size-5 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-md font-bold tracking-tight text-white flex items-center gap-2">
              <span className="text-[#FFD700]">✦</span> STOCKVISION AI <span className="text-[10px] bg-[#FFD700]/10 text-[#FFD700] px-2 py-0.5 rounded border border-[#FFD700]/25 font-mono font-bold tracking-normal">SNAPSHOT MODE</span>
            </h1>
            <p className="text-xs text-gray-400 uppercase tracking-widest mt-0.5">Indian equity research & analytics</p>
          </div>
        </div>

        {/* Live Metadatas */}
        <div className="hidden lg:flex items-center gap-6 text-3xs font-mono text-gray-400">
          <div className="bg-[#0D1117] border border-gray-800 px-2.5 py-1 rounded flex items-center gap-2">
            <Clock className="size-3 text-[#FFD700] shrink-0" />
            <span className="text-gray-500">DATA:</span>
            <span className="text-[#FFD700] font-bold tracking-tight">Offline snapshot</span>
          </div>

          <div className="bg-[#0D1117] border border-gray-800 px-2.5 py-1 rounded flex items-center gap-2">
            <FileSpreadsheet className="size-3 text-[#10b981] shrink-0" />
            <span className="text-gray-500">ACTIVE DATASET:</span>
            <span className="text-[#10b981] font-bold uppercase truncate max-w-[150px]" title={activeFileName}>
              {activeFileName}
            </span>
          </div>
        </div>
      </header>

      {STATIC_DEMO && <p className="bg-amber-950/50 text-amber-200 text-sm px-6 py-2 border-b border-amber-800" role="status">Interactive demonstration · Default equity records and price history are synthetic. Upload your own authorized CSV for analysis. Calculations and research assistant run locally in your browser; live AI and market feeds are not connected.</p>}

      {/* Main Grid View */}
      <div className="flex-1 flex flex-col xl:flex-row divide-y xl:divide-y-0 xl:divide-x divide-[#30363D] h-full">
        
        {/* Left Side Control Tower (Filters, Uploader, Stock Selection list) */}
        <aside className="w-full xl:w-[320px] bg-[#161B22]/40 shrink-0 p-5 flex flex-col gap-5">
          
          {/* Dynamic Drag-and-Drop Dataset Uploader */}
          <div 
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`border border-dashed rounded p-4 text-center transition-all ${
              dragActive 
                ? 'border-[#FFD700] bg-[#FFD700]/5' 
                : 'border-gray-800 hover:border-[#FFD700]/40 bg-[#161B22]/80'
            }`}
          >
            <Upload className="size-5 mx-auto mb-2 text-gray-400 group-hover:text-[#FFD700]" />
            <span className="text-xs font-mono font-bold block text-white">UPDATE PORTFOLIO DATASET</span>
            <span className="text-4xs text-gray-400 block font-mono mt-1 uppercase">Drop CSV or click to browse</span>
            <label className="inline-block mt-3 bg-[#21262D] border border-[#30363D] hover:border-[#FFD700] hover:text-[#FFD700] text-gray-300 text-4xs font-mono px-3 py-1.5 rounded cursor-pointer transition-all uppercase tracking-wider">
              Browse CSV
              <input 
                type="file" 
                accept=".csv" 
                className="hidden" 
                onChange={handleFileInputChange} 
              />
            </label>
          </div>

          {/* Core Interactive Filters Panel */}
          <div className="bg-[#161B22] border border-gray-800 p-4 rounded space-y-3.5">
            <div className="flex justify-between items-center border-b border-[#21262D] pb-2">
              <span className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <ListFilter className="size-3.5 text-[#FFD700]" /> PLATFORM FILTERS
              </span>
              <button 
                onClick={handleResetFilters}
                className="text-4xs font-mono text-[#FFD700]/75 hover:text-[#FFD700] underline uppercase"
              >
                Reset All
              </button>
            </div>

            {/* Keyword Search */}
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-gray-500">
                <Search className="size-3.5" />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search symbol, sector..."
                className="w-full bg-[#0D1117] border border-gray-800 rounded pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#FFD700]/50 placeholder-gray-500"
              />
            </div>

            {/* Sector Picker */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-gray-400 uppercase tracking-widest">Industry Classification</label>
              <select
                value={selectedSector}
                onChange={(e) => setSelectedSector(e.target.value)}
                className="w-full bg-[#0D1117] border border-gray-800 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FFD700]/50"
              >
                <option value="">-- ALL INDUSTRIES --</option>
                {Array.from(new Set(stocks.map(s => s.sector))).map(sec => (
                  <option key={sec} value={sec}>{sec}</option>
                ))}
              </select>
            </div>

            {/* Yearly returns code filters */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-gray-400 uppercase tracking-widest">Quarter/Year Performance Code</label>
              <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                <button
                  onClick={() => setSelectedYearCode("AllTime")}
                  className={`border rounded py-1 px-2 transition-all ${selectedYearCode === "AllTime" ? 'border-[#FFD700] bg-[#FFD700]/10 text-[#FFD700] font-bold font-mono' : 'border-gray-800 hover:border-gray-500 bg-[#0D1117] text-gray-400 font-mono'}`}
                >
                  ALL STOCKS
                </button>
                <button
                  onClick={() => setSelectedYearCode("HighPerformers")}
                  className={`border rounded py-1 px-2 transition-all ${selectedYearCode === "HighPerformers" ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400 font-bold' : 'border-gray-800 hover:border-gray-500 bg-[#0D1117] text-gray-400'}`}
                >
                  GAINS &gt; 40%
                </button>
              </div>
            </div>

            {/* Monthly Trend filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-gray-400 uppercase tracking-widest">30-Day Momentum Sector</label>
              <div className="grid grid-cols-3 gap-1 text-[9px] font-mono">
                {[
                  { code: 'All', label: 'ALL MoM' },
                  { code: 'PositiveMoM', label: 'GREEN' },
                  { code: 'NegativeMoM', label: 'RED' }
                ].map(item => (
                  <button
                    key={item.code}
                    onClick={() => setSelectedMonthCode(item.code)}
                    className={`border rounded py-1 px-1 transition-all text-center ${selectedMonthCode === item.code ? 'border-[#FFD700] bg-[#FFD700]/10 text-[#FFD700] font-bold' : 'border-gray-800 hover:border-gray-500 bg-[#0D1117] text-gray-400'}`}
                    style={{ fontSize: '8px' }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Stocks drill-down list */}
          <div className="flex-1 flex flex-col bg-[#161B22] border border-gray-800 rounded overflow-hidden">
            <div className="bg-[#21262D] px-3.5 py-2 border-b border-gray-800 flex justify-between items-center font-mono">
              <span className="text-[10px] font-bold text-white uppercase tracking-wider">EQUITIES ({filteredStocks.length})</span>
              <span className="text-[9px] text-[#848c9b]">Dataset order</span>
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-[#21262D]/55 max-h-[350px] xl:max-h-[none]">
              {filteredStocks.map((stock) => {
                const isSelected = stock.symbol === selectedStockSymbol;
                const isWinner = stock.yearlyPctChng >= 0;
                return (
                  <button
                    key={stock.symbol}
                    onClick={() => setSelectedStockSymbol(stock.symbol)}
                    className={`w-full text-left p-3 flex justify-between items-center transition-all ${
                      isSelected 
                        ? 'bg-[#FFD700]/5 border-l-2 border-[#FFD700]' 
                        : 'hover:bg-[#21262D]/60'
                    }`}
                  >
                    <div className="truncate max-w-[150px]">
                      <span className="font-mono text-xs font-bold block text-white">{stock.symbol}</span>
                      <span className="text-4xs font-mono tracking-widest text-[#8b919e] uppercase block">{stock.sector}</span>
                    </div>

                    <div className="text-right font-mono shrink-0">
                      <span className="text-xs font-bold block">₹{stock.ltp.toLocaleString()}</span>
                      <span className={`text-[10px] font-semibold flex items-center justify-end gap-0.5 ${isWinner ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isWinner ? '+' : ''}{stock.yearlyPctChng.toFixed(1)}%
                      </span>
                    </div>
                  </button>
                );
              })}

              {filteredStocks.length === 0 && (
                <div className="text-center p-8 text-xs font-mono text-gray-500 italic uppercase">
                  No matching assets. Try clearing filters.
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right Dashboard Area (Scrollable contents) */}
        <main className="flex-1 min-w-0 bg-[#0D1117] p-4 md:p-6 overflow-y-auto space-y-6">
          <div className="flex flex-wrap justify-between items-center gap-3 bg-[#161B22] border border-gray-800 rounded p-3 text-sm"><span className="text-gray-300">Snapshot prices are not live. Legacy price paths are simulated; upload adjusted daily close data in the Historical Lab.</span><a href="#historical-lab" className="text-amber-300 hover:underline font-medium">Historical Lab ↓</a></div>

          {/* Active Filtering Indicators row at top */}
          <div className="flex flex-wrap justify-between items-center gap-3 bg-[#161B22]/50 border border-gray-800 px-4 py-2 rounded-sm text-xs font-mono">
            <div className="flex flex-wrap gap-2.5 items-center">
              <span className="text-gray-400">FILTERS:</span>
              {selectedSector && <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded text-[10px]">{selectedSector}</span>}
              {selectedYearCode !== "AllTime" && <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded text-[10px]">High Returns</span>}
              {selectedMonthCode !== "All" && <span className="bg-[#FFD700]/10 text-[#FFD700] border border-[#FFD700]/15 px-2 py-0.5 rounded text-[10px]">{selectedMonthCode} MoM</span>}
              {searchTerm && <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2 py-0.5 rounded text-[10px]">Query: {searchTerm}</span>}
              {!selectedSector && selectedYearCode === "AllTime" && selectedMonthCode === "All" && !searchTerm && <span className="text-gray-400 italic">None (all uploaded or sample assets)</span>}
            </div>

            <div className="text-[10px] text-gray-400">
              Showing <span className="text-white font-bold">{filteredStocks.length}</span> of {stocks.length} assets
            </div>
          </div>

          {/* KPI Dashboard Cards Grid */}
          <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <MetricCard
              title="Assets"
              value={kpis.total}
              subValue="Matching records"
              color="text-[#FFD700]"
            />
            <MetricCard
              title="Mean 1Y return"
              value={kpis.total ? `${kpis.avgReturn > 0 ? '+' : ''}${kpis.avgReturn}` : "N/A"}
              suffix="%"
              subValue="Equal-weight mean"
              color="text-[#FFD700]"
            />
            <MetricCard
              title="Highest 1Y return"
              value={kpis.total ? `${kpis.maxReturn > 0 ? '+' : ''}${kpis.maxReturn}` : "N/A"}
              suffix="%"
              subValue="Highest reported"
              color="text-emerald-400"
            />
            <MetricCard
              title="Lowest 1Y return"
              value={kpis.total ? `${kpis.minReturn > 0 ? '+' : ''}${kpis.minReturn}` : "N/A"}
              suffix="%"
              subValue="Lowest reported"
              color="text-rose-400"
            />
            <MetricCard
              title="Average Volume"
              value={kpis.total ? kpis.avgVolume : "N/A"}
              suffix="L"
              subValue="Lakh units"
              color="text-cyan-400"
            />
            <MetricCard
              title="Top performer"
              value={kpis.bestStock}
              subValue="By annual return"
              color="text-emerald-400 text-lg uppercase"
            />
          </section>

          {/* Live Focused Asset Detailed Terminal Block (Drill-down element) */}
          <section className="bg-[#161B22] border border-gray-800 hover:border-[#FFD700]/20 p-5 rounded relative overflow-hidden group">

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              
              {/* Core Information column */}
              <div className="md:col-span-1 border-r border-[#21262D] h-full pr-3 font-mono flex flex-col justify-between">
                <div>
                  <h3 className="text-xl font-bold tracking-tight text-white block">{focusedStock.symbol}</h3>
                  <span className="text-2xs text-[#808795] uppercase tracking-wider block mt-0.5">{focusedStock.sector}</span>
                </div>

                <div className="my-4">
                  <span className="text-3xs text-gray-400 uppercase tracking-wider block">Last Traded Price</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-[#FFD700]">₹{focusedStock.ltp.toLocaleString()}</span>
                    <span className={`text-2xs font-semibold ${focusedStock.chng >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      ({focusedStock.chng >= 0 ? '+' : ''}{focusedStock.chng.toFixed(2)})
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-4xs text-gray-400 uppercase border-t border-[#21262D] pt-3.5">
                  <div>
                    <span>Day Open:</span>
                    <span className="text-white block font-semibold">₹{focusedStock.open.toLocaleString()}</span>
                  </div>
                  <div>
                    <span>Day High:</span>
                    <span className="text-emerald-400 block font-semibold">₹{focusedStock.high.toLocaleString()}</span>
                  </div>
                  <div className="mt-2.5">
                    <span>Day Low:</span>
                    <span className="text-rose-400 block font-semibold">₹{focusedStock.low.toLocaleString()}</span>
                  </div>
                  <div className="mt-2.5">
                    <span>52-week price range:</span>
                    <span className="text-[#FFD700] block font-semibold">
                      ₹{focusedStock.fiftyTwoWL.toLocaleString()} - ₹{focusedStock.fiftyTwoWH.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Individual Price History Drill-down graph */}
              <div className="md:col-span-2">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-mono text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <BarChart3 className="size-3.5 text-[#FFD700]" /> Illustrative price return path
                  </span>
                  <span className="text-3xs font-mono text-gray-500 uppercase">Synthetic history</span>
                </div>
                <StockPerformanceComparison 
                  historicalMap={historicalMap} 
                  selectedStocks={[focusedStock.symbol]} 
                />
              </div>

              {/* Volume metrics column */}
              <div className="md:col-span-1 pl-3 border-l border-[#21262D] flex flex-col justify-between font-mono text-xs">
                <div>
                  <span className="text-3xs text-gray-400 uppercase tracking-wider block">Aggregate liquidity (Lacs)</span>
                  <span className="text-lg font-bold text-white">{focusedStock.volume.toLocaleString()} L</span>
                </div>
                
                <div className="mt-2">
                  <span className="text-3xs text-gray-400 uppercase tracking-wider block">Turnover (Crores)</span>
                  <span className="text-lg font-bold text-white">₹{focusedStock.turnover.toLocaleString()} Cr</span>
                </div>

                <div className="mt-3.5 border-t border-[#21262D] pt-3 text-4xs">
                  <span className="text-gray-400 tracking-wider">30-DAY MOMENTUM INDEX</span>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className={`px-1.5 py-0.5 rounded text-5xs font-bold ${focusedStock.monthlyPctChng >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                      {focusedStock.monthlyPctChng >= 0 ? '+' : ''}{focusedStock.monthlyPctChng.toFixed(2)}%
                    </span>
                    <span className="text-gray-500 uppercase">MoM Rotation</span>
                  </div>
                </div>
              </div>

            </div>
          </section>

          <HistoricalLab />

          {/* Interactive Bounding Plots & Visualizations segment (Bento Grid) */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* A. Portfolio Growth Trend */}
            <div className="bg-[#161B22] border border-gray-800 p-5 rounded">
              <div className="flex justify-between items-center mb-4 border-b border-[#21262D] pb-2">
                <h3 className="font-bold text-xs uppercase tracking-wider text-white font-mono flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-[#FFD700] animate-pulse" /> Simulated equal-weight basket
                </h3>
                <span className="text-4xs font-mono text-gray-500 uppercase">₹10,000 per asset at start</span>
              </div>
              <PortfolioGrowthTrend 
                historicalMap={historicalMap} 
                selectedStocks={portfolioSymbols} 
                stocks={stocks} 
              />
            </div>

            {/* D. Top 10 Performing Equities */}
            <div className="bg-[#161B22] border border-gray-800 p-5 rounded">
              <div className="flex justify-between items-center mb-4 border-b border-[#21262D] pb-2">
                <h3 className="font-bold text-xs uppercase tracking-wider text-white font-mono flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-emerald-500" /> Top 10 reported returns
                </h3>
                <span className="text-4xs font-mono text-gray-500 uppercase">1-Yr performance comparison</span>
              </div>
              <TopTenPerformingStocks 
                stocks={filteredStocks} 
                onSelectStock={(sym) => setSelectedStockSymbol(sym)} 
              />
            </div>

            {/* E. Sector Performances Piece (interactive selection) */}
            <div className="bg-[#161B22] border border-gray-800 p-5 rounded">
              <div className="flex justify-between items-center mb-4 border-b border-[#21262D] pb-2">
                <h3 className="font-bold text-xs uppercase tracking-wider text-white font-mono flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-blue-500" /> Industry Returns Donut chart
                </h3>
                <span className="text-4xs font-mono text-gray-500 uppercase">Select sector slice to drill-down</span>
              </div>
              <SectorPerformance 
                stocks={stocks} 
                onSelectSector={(sec) => setSelectedSector(sec)} 
                selectedSector={selectedSector} 
              />
            </div>

            {/* F. Liquidity / Trading Volume Areas */}
            <div className="bg-[#161B22] border border-gray-800 p-5 rounded">
              <div className="flex justify-between items-center mb-4 border-b border-[#21262D] pb-2">
                <h3 className="font-bold text-xs uppercase tracking-wider text-white font-mono flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-cyan-400" /> Trading Liquidity dispersion
                </h3>
                <span className="text-4xs font-mono text-gray-500 uppercase">Total volume in lacs</span>
              </div>
              <TradingVolumeAnalysis 
                stocks={filteredStocks} 
                onSelectStock={(sym) => setSelectedStockSymbol(sym)} 
              />
            </div>

            {/* C. Monthly Returns classification segments */}
            <div className="bg-[#161B22] border border-gray-800 p-5 rounded">
              <div className="flex justify-between items-center mb-4 border-b border-[#21262D] pb-2">
                <h3 className="font-bold text-xs uppercase tracking-wider text-white font-mono flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-pink-500" /> MoM Gainers and Losers Spread
                </h3>
                <span className="text-4xs font-mono text-gray-550 uppercase">Constituents frequency index</span>
              </div>
              <MonthlyReturnsAnalysis stocks={filteredStocks} />
            </div>

            {/* G. Closing Price Distribution histogram */}
            <div className="bg-[#161B22] border border-gray-800 p-5 rounded">
              <div className="flex justify-between items-center mb-4 border-b border-[#21262D] pb-2">
                <h3 className="font-bold text-xs uppercase tracking-wider text-white font-mono flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-[#FFD700]" /> Closing Valuation density distribution
                </h3>
                <span className="text-4xs font-mono text-gray-500 uppercase">Frequency histogram counts</span>
              </div>
              <ClosingPriceDistribution stocks={filteredStocks} />
            </div>

          </section>

          {/* AI generated Reports & Briefings Side-By-Side with Portfolio Weight Optimizer */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            
            {/* Real-time Weight Optimizer & Sharpe Calculator */}
            <div className="h-full">
              <PortfolioSimulator 
                stocks={stocks} 
                onPortfolioChange={(symbols) => setPortfolioSymbols(symbols)} 
              />
            </div>

            {/* CFA AI Advisor Panel */}
            <div className="h-full">
              <AIAdvisorPanel stocks={stocks} />
            </div>

          </section>

          {/* Advanced Executive Summary Card (Bloomberg styled Board briefing) */}
          <section className="bg-[#161B22] border border-gray-800 p-6 rounded relative overflow-hidden group">
            {/* Highlighting border line */}
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-[#FFD700] via-emerald-400 to-cyan-500" />

            <div className="flex justify-between items-center border-b border-[#21262D] pb-3 mb-4">
              <div>
                <span className="text-[#FFD700] text-3xs font-mono font-bold tracking-widest uppercase flex items-center gap-1.5 mb-1 animate-pulse">
                  <Sparkles className="size-3.5" /> BOARD PRESENTATION EXECUTIVE BRIEF
                </span>
                <h3 className="text-lg font-bold text-white tracking-tight">Equity snapshot summary</h3>
              </div>
              {insightsLoading && (
                <div className="text-3xs font-mono text-[#FFD700] flex items-center gap-2">
                  <RefreshCw className="size-3 animate-spin" /> GENERATING SUMMARY...
                </div>
              )}
            </div>

            {executiveBriefs ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs h-full flex flex-col justify-between">
                
                {/* Attribution sectors Column */}
                <div className="space-y-4 md:col-span-1 border-r border-[#21262D] pr-5 font-mono">
                  <div>
                    <span className="text-gray-400 text-3xs tracking-wider block uppercase">Top Absolute Performer</span>
                    <span className="text-md text-white font-extrabold block">{executiveBriefs.bestPerformer.symbol}</span>
                    <span className="text-emerald-400 text-2xs block font-bold">{executiveBriefs.bestPerformer.return > 0 ? "+" : ""}{executiveBriefs.bestPerformer.return.toFixed(1)}% Return</span>
                    <p className="text-4xs text-gray-400 font-sans mt-1 leading-relaxed">{executiveBriefs.bestPerformer.reason}</p>
                  </div>

                  <div className="pt-3 border-t border-[#21262D]/50">
                    <span className="text-gray-400 text-3xs tracking-wider block uppercase">Laggard/Consolidation Anchor</span>
                    <span className="text-md text-gray-300 font-extrabold block">{executiveBriefs.worstPerformer.symbol}</span>
                    <span className="text-rose-400 text-2xs block font-bold">{executiveBriefs.worstPerformer.return.toFixed(1)}% Return</span>
                    <p className="text-4xs text-gray-400 font-sans mt-1 leading-relaxed">{executiveBriefs.worstPerformer.reason}</p>
                  </div>

                  <div className="pt-3 border-t border-[#21262D]/50 text-4xs">
                    <span className="text-gray-400 tracking-wider block uppercase mb-1">Leading sector (top stock return)</span>
                    <div className="flex justify-between items-center bg-[#0D1117] p-2 rounded">
                      <span className="text-white font-bold">{executiveBriefs.sectorLeader.sector}</span>
                      <span className="text-emerald-400 font-bold font-mono">{executiveBriefs.sectorLeader.return > 0 ? "+" : ""}{executiveBriefs.sectorLeader.return.toFixed(0)}%</span>
                    </div>
                  </div>
                </div>

                {/* Quantitative Observations Bulletins */}
                <div className="md:col-span-1 border-r border-[#21262D] pr-5 flex flex-col justify-between">
                  <span className="text-gray-400 font-mono text-3xs tracking-wider block uppercase mb-2">Dataset observations</span>
                  <ul className="space-y-3 font-sans text-2xs leading-relaxed text-gray-300">
                    {executiveBriefs.keyObservations.map((obs, idx) => (
                      <li key={idx} className="flex gap-2 items-start">
                        <ChevronRight className="size-3.5 text-[#FFD700] shrink-0 mt-0.5" />
                        <span>{obs}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Tactical prose Strategy column */}
                <div className="md:col-span-1 flex flex-col justify-between">
                  <div>
                    <span className="text-gray-400 font-mono text-3xs tracking-wider block uppercase mb-2">Interpretation & limitations</span>
                    <p className="text-2xs leading-relaxed text-gray-200 whitespace-pre-line font-sans">
                      {executiveBriefs.investmentStrategySummary}
                    </p>
                  </div>

                  <div className="bg-[#0070f3]/10 border border-[#0070f3]/25 p-2.5 rounded-sm text-4xs font-mono text-cyan-400 mt-4 leading-relaxed">
                    Summary uses reported snapshot figures with optional AI commentary. Educational analysis, not investment advice.
                  </div>
                </div>

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 font-mono text-gray-500 uppercase tracking-widest text-[10px]">
                {insightsLoading && <RefreshCw className="size-4 text-[#FFD700] animate-spin mb-2" />}
                <span>{insightsLoading ? "Generating summary..." : insightsError || "No matching assets for summary."}</span>
              </div>
            )}
          </section>

          {/* Elegant Dark theme footer */}
          <footer className="mt-8 pt-4 border-t border-gray-800 flex flex-col sm:flex-row justify-between items-center text-[10px] text-gray-500 font-mono gap-3">
            <div className="flex flex-wrap gap-4 items-center">
              <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" /> Offline data analysis</span>
              <span>Synthetic history in legacy charts</span>
            </div>
            <div>
              Platform generated on {new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })} | StockVision AI
            </div>
          </footer>

        </main>

      </div>
    </div>
  );
}

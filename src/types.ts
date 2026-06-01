export interface StockDataPoint {
  symbol: string;
  open: number;
  high: number;
  low: number;
  ltp: number; // Last Traded Price (Close)
  chng: number;
  pctChng: number;
  volume: number; // In lakhs
  turnover: number; // In crores
  fiftyTwoWH: number;
  fiftyTwoWL: number;
  yearlyPctChng: number;
  monthlyPctChng: number;
  sector: string;
}

export interface HistoricalPrice {
  date: string; // YYYY-MM-DD
  price: number;
  volume: number;
}

export interface PortfolioAllocation {
  symbol: string;
  weight: number; // Percentage, e.g. 10 for 10%
  sharesCount?: number;
  currentValue?: number;
}

export interface ExecutiveInsights {
  bestPerformer: {
    symbol: string;
    return: number;
    reason: string;
  };
  worstPerformer: {
    symbol: string;
    return: number;
    reason: string;
  };
  sectorLeader: {
    sector: string;
    symbol: string;
    return: number;
  };
  keyObservations: string[];
  investmentStrategySummary: string;
}

export interface ChatMessage {
  role: "user" | "model";
  text: string;
  timestamp: string;
}

import type { StockDataPoint } from './types';

// This build uses only invented symbols and values, not inherited market records.
export const STATIC_DEMO = import.meta.env?.MODE === 'demo';
export function syntheticSnapshot(): StockDataPoint[] {
  const sectors = ['Technology', 'Financial Services', 'Energy', 'Consumer Goods', 'Healthcare', 'Industrials'];
  return Array.from({ length: 18 }, (_, i) => {
    const ltp = 120 + i * 46 + (i % 4) * 71;
    const yearlyPctChng = -13 + (i * 19 % 76);
    const monthlyPctChng = -8 + (i * 7 % 21);
    const open = ltp * (1 + (i % 5 - 2) / 100);
    const volume = 8 + (i * 17 % 90);
    return {
      symbol: 'DEMO-' + String(i + 1).padStart(2, '0'),
      sector: sectors[i % sectors.length], ltp, open,
      high: Math.max(open, ltp) * 1.02, low: Math.min(open, ltp) * 0.98,
      chng: ltp - open, pctChng: (ltp / open - 1) * 100,
      volume, turnover: volume * ltp / 100,
      fiftyTwoWH: ltp * 1.16, fiftyTwoWL: ltp * 0.65,
      yearlyPctChng, monthlyPctChng,
    };
  });
}

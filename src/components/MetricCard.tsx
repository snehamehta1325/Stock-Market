import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subValue?: string;
  change?: number; // percentage
  prefix?: string;
  suffix?: string;
  color?: string; // custom typography coloring
  id?: string;
}

export default function MetricCard({
  title,
  value,
  subValue,
  change,
  prefix,
  suffix,
  color = "text-[#FFD700]",
  id
}: MetricCardProps) {
  const isPositive = change !== undefined && change >= 0;

  return (
    <div 
      id={id || `metric-${title.toLowerCase().replace(/\s+/g, '-')}`}
      className="bg-[#161B22] border border-[#30363D] border-l-2 border-l-[#FFD700] rounded hover:border-r-[#FFD700] hover:border-y-[#FFD700] p-4 transition-all duration-200 shadow-md relative overflow-hidden group"
    >
      {/* Decorative background visual */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-[#FFD700]/2 rounded-full blur-2xl transform translate-x-12 -translate-y-12 transition-all duration-300 group-hover:bg-[#FFD700]/5 pointer-events-none" />

      <div className="flex justify-between items-start mb-1">
        <span className="text-xs font-mono tracking-wider text-gray-400 uppercase">{title}</span>
        {change !== undefined && (
          <span className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-2xs font-mono font-medium ${
            isPositive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
          }`}>
            {isPositive ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {Math.abs(change).toFixed(2)}%
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-1 mt-1">
        {prefix && <span className="text-sm font-mono text-gray-400">{prefix}</span>}
        <span className={`text-xl min-w-0 break-words font-semibold tracking-tight ${color}`}>{value}</span>
        {suffix && <span className="text-sm font-mono text-gray-500">{suffix}</span>}
      </div>

      {subValue && (
        <p className="mt-2 text-2xs font-mono text-gray-500 border-t border-[#21262D] pt-1.5 break-words">
          {subValue}
        </p>
      )}
    </div>
  );
}

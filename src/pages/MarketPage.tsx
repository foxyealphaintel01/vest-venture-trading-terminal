import { motion, useReducedMotion } from 'framer-motion';
import { useState, useEffect, useCallback } from 'react';
import { MarketCard } from '@/components/MarketCard';
import { MarketCore3D } from '@/animations/MarketCore3D';
import { FadeIn, SlideUp } from '@/animations/AnimatedComponents';
import { useStore } from '@/store/marketStore';
import { timeAgo } from '@/utils/market';
import { cn } from '@/utils/cn';
import type { InstrumentKey, WorldIndex } from '@/types';

const INSTRUMENT_KEYS: InstrumentKey[] = [
  'NSE_INDEX|Nifty 50',
  'NSE_INDEX|Nifty Bank',
  'BSE_INDEX|SENSEX',
  'NSE_INDEX|India VIX',
];

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

type TabId = 'price' | 'performance' | 'technical';

const TABS: { id: TabId; label: string }[] = [
  { id: 'price', label: 'Price' },
  { id: 'performance', label: 'Performance' },
  { id: 'technical', label: 'Technical' },
];

const COUNTRY_FLAGS: Record<string, string> = {
  US: '🇺🇸',
  CA: '🇨🇦',
  GB: '🇬🇧',
  DE: '🇩🇪',
  JP: '🇯🇵',
  HK: '🇭🇰',
};

function formatNum(value: number, decimals = 2): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(value);
}

function formatSigned(value: number, decimals = 2): string {
  return `${value >= 0 ? '+' : ''}${formatNum(value, decimals)}`;
}

function PerformanceCell({ value }: { value: number | null }) {
  if (value === null) return <span className="text-slate-600">—</span>;
  const pct = value;
  return (
    <span className={cn('font-mono', pct > 0 ? 'text-emerald-400' : pct < 0 ? 'text-red-400' : 'text-slate-400')}>
      {formatSigned(pct)}%
    </span>
  );
}

export function MarketPage() {
  const quotesError = useStore((s) => s.quotesError);
  const wsError = useStore((s) => s.wsError);
  const lastTickAt = useStore((s) => s.lastTickAt);
  const wsState = useStore((s) => s.wsState);
  const reduceMotion = useReducedMotion();

  const [indices, setIndices] = useState<WorldIndex[]>([]);
  const [indicesLoading, setIndicesLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('price');

  const fetchWorldIndices = useCallback(async () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/upstox-api/world-indices`, {
        headers: { Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.indices)) setIndices(data.indices);
    } catch {
      /* ignore */
    } finally {
      setIndicesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorldIndices();
    const interval = setInterval(fetchWorldIndices, 30000);
    return () => clearInterval(interval);
  }, [fetchWorldIndices]);

  return (
    <div className="space-y-6">
      {/* Hero section with 3D core */}
      <div className="relative overflow-hidden rounded-lg border border-border bg-bg-secondary/30">
        <div className="absolute inset-0 grid-bg opacity-30" />
        <div className="relative grid lg:grid-cols-[1fr_300px] gap-4 p-6 lg:p-8">
          <div className="flex flex-col justify-center">
            <SlideUp delay={0.1}>
              <p className="text-[10px] font-mono text-blue-400 tracking-widest mb-2">
                REALTIME MARKET TERMINAL
              </p>
            </SlideUp>
            <SlideUp delay={0.2}>
              <h2 className="text-2xl lg:text-4xl font-bold text-white tracking-tight leading-tight">
                Indian Markets
                <span className="block text-blue-400">Live Dashboard</span>
              </h2>
            </SlideUp>
            <SlideUp delay={0.3}>
              <p className="text-sm text-slate-400 mt-3 max-w-md">
                Realtime index data powered by Upstox Market Data Feed V3.
                WebSocket-driven with automatic stale detection and reconnect.
              </p>
            </SlideUp>
            <SlideUp delay={0.4}>
              <div className="flex items-center gap-4 mt-4">
                <div className="flex items-center gap-2">
                  <span className={cn(
                    'w-1.5 h-1.5 rounded-full',
                    wsState === 'LIVE' ? 'bg-emerald-400' : 'bg-slate-500'
                  )} />
                  <span className="text-[10px] font-mono text-slate-400">
                    WS: {wsState}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                  <span className="text-[10px] font-mono text-slate-400">
                    LAST TICK: {timeAgo(lastTickAt ?? 0)}
                  </span>
                </div>
              </div>
            </SlideUp>
          </div>
          <div className="h-[200px] lg:h-[220px]">
            <MarketCore3D className="w-full h-full" />
          </div>
        </div>
      </div>

      {/* Error banner */}
      {(quotesError || wsError) && (
        <FadeIn>
          <div className="glass-panel border-red-500/20 bg-red-500/5 p-3 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0" />
            <p className="text-xs font-mono text-red-300">
              {quotesError || wsError}
            </p>
          </div>
        </FadeIn>
      )}

      {/* Market cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {INSTRUMENT_KEYS.map((key, i) => (
          <FadeIn key={key} delay={i * 0.05}>
            <MarketCard instrumentKey={key} />
          </FadeIn>
        ))}
      </div>

      {/* Major World Market Indices */}
      <FadeIn delay={0.1}>
        <div className="glass-panel overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between flex-wrap gap-3 px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
              <h3 className="text-sm font-bold text-white tracking-wide">Major World Market Indices</h3>
            </div>
            <div className="flex items-center gap-1">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'px-3 py-1 text-[10px] font-mono font-medium rounded transition-colors',
                    activeTab === tab.id
                      ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                      : 'text-slate-500 hover:text-slate-300 border border-transparent'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-[9px] tracking-wider text-slate-500">
                  <th className="px-3 py-2 text-left">INDEX</th>
                  <th className="px-3 py-2 text-right">LAST</th>
                  <th className="px-3 py-2 text-right">CHG</th>
                  <th className="px-3 py-2 text-right">CHG %</th>
                  {activeTab === 'price' && (
                    <>
                      <th className="px-3 py-2 text-right">HIGH</th>
                      <th className="px-3 py-2 text-right">LOW</th>
                    </>
                  )}
                  {activeTab === 'performance' && (
                    <>
                      <th className="px-3 py-2 text-right">1 WEEK</th>
                      <th className="px-3 py-2 text-right">1 MONTH</th>
                      <th className="px-3 py-2 text-right">YTD</th>
                      <th className="px-3 py-2 text-right">1 YEAR</th>
                      <th className="px-3 py-2 text-right">3 YEAR</th>
                    </>
                  )}
                  {activeTab === 'technical' && (
                    <>
                      <th className="px-3 py-2 text-right">52W RANGE</th>
                      <th className="px-3 py-2 text-right">FROM HIGH</th>
                      <th className="px-3 py-2 text-right">FROM LOW</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {indicesLoading && (
                  <tr>
                    <td colSpan={10} className="px-3 py-8 text-center text-slate-500 font-mono animate-pulse">
                      LOADING WORLD INDICES...
                    </td>
                  </tr>
                )}
                {!indicesLoading && indices.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-3 py-8 text-center text-slate-500 font-mono">
                      WORLD INDEX DATA UNAVAILABLE
                    </td>
                  </tr>
                )}
                {!indicesLoading && indices.map((idx) => {
                  const perf = idx.performance;
                  const isPositive = idx.change >= 0;
                  return (
                    <tr
                      key={idx.id}
                      className="border-b border-border/30 hover:bg-slate-800/20 transition-colors"
                    >
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm">{COUNTRY_FLAGS[idx.country] ?? '🌐'}</span>
                          <div>
                            <p className="text-slate-200 font-medium">{idx.name}</p>
                            <p className="text-[9px] text-slate-600 font-mono">{idx.country}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-200">
                        {formatNum(idx.last)}
                      </td>
                      <td className={cn(
                        'px-3 py-2.5 text-right font-mono',
                        isPositive ? 'text-emerald-400' : 'text-red-400'
                      )}>
                        {formatSigned(idx.change)}
                      </td>
                      <td className={cn(
                        'px-3 py-2.5 text-right font-mono',
                        isPositive ? 'text-emerald-400' : 'text-red-400'
                      )}>
                        {formatSigned(idx.changePercent)}%
                      </td>
                      {activeTab === 'price' && (
                        <>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-500">
                            {idx.high > 0 ? formatNum(idx.high) : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-500">
                            {idx.low > 0 ? formatNum(idx.low) : '—'}
                          </td>
                        </>
                      )}
                      {activeTab === 'performance' && (
                        <>
                          <td className="px-3 py-2.5 text-right"><PerformanceCell value={perf?.week ?? null} /></td>
                          <td className="px-3 py-2.5 text-right"><PerformanceCell value={perf?.month ?? null} /></td>
                          <td className="px-3 py-2.5 text-right"><PerformanceCell value={perf?.ytd ?? null} /></td>
                          <td className="px-3 py-2.5 text-right"><PerformanceCell value={perf?.year ?? null} /></td>
                          <td className="px-3 py-2.5 text-right"><PerformanceCell value={perf?.threeYear ?? null} /></td>
                        </>
                      )}
                      {activeTab === 'technical' && (
                        <TechnicalCells index={idx} />
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}

function TechnicalCells({ index }: { index: WorldIndex }) {
  const perf = index.performance;
  const yearReturn = perf?.year;
  const threeYearReturn = perf?.threeYear;

  const fromHigh = yearReturn !== null && yearReturn !== undefined && index.last > 0
    ? ((index.last - (index.last / (1 + yearReturn / 100))) / (index.last / (1 + yearReturn / 100))) * 100
    : null;
  const fromLow = threeYearReturn !== null && threeYearReturn !== undefined && index.last > 0
    ? ((index.last - (index.last / (1 + threeYearReturn / 100))) / (index.last / (1 + threeYearReturn / 100))) * 100
    : null;

  return (
    <>
      <td className="px-3 py-2.5 text-right font-mono text-slate-500">
        {fromHigh !== null ? `${formatSigned(fromHigh)}%` : '—'}
      </td>
      <td className="px-3 py-2.5 text-right">
        {fromHigh !== null ? <PerformanceCell value={-fromHigh} /> : <span className="text-slate-600">—</span>}
      </td>
      <td className="px-3 py-2.5 text-right">
        {fromLow !== null ? <PerformanceCell value={fromLow} /> : <span className="text-slate-600">—</span>}
      </td>
    </>
  );
}

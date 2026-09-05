import { useState, useMemo } from 'react';
import { useOptionChain } from '@/hooks/useOptionChain';
import { useStore } from '@/store/marketStore';
import { FadeIn, SlideUp } from '@/animations/AnimatedComponents';
import { cn } from '@/utils/cn';
import { formatPrice, formatCompact } from '@/utils/market';
import type { IndexSymbol, OptionChainRow } from '@/types';

const SYMBOLS: IndexSymbol[] = ['NIFTY 50', 'BANK NIFTY', 'SENSEX'];

const EXPIRIES: { label: string; value: string }[] = [
  { label: 'CURRENT WEEK', value: 'current_week' },
  { label: 'NEXT WEEK', value: 'next_week' },
  { label: 'CURRENT MONTH', value: 'current_month' },
  { label: 'NEXT MONTH', value: 'next_month' },
];

export function OptionChainPage() {
  const [symbol, setSymbol] = useState<IndexSymbol>('NIFTY 50');
  const [expiry, setExpiry] = useState<string>('current_month');
  const optionChain = useStore((s) => s.optionChain);
  const loading = useStore((s) => s.loadingOptionChain);
  const error = useStore((s) => s.optionChainError);
  const { loaded } = useOptionChain(symbol, expiry);

  const maxCallOI = useMemo(() => {
    if (!optionChain) return 0;
    return Math.max(...optionChain.rows.map((r) => r.call?.oi ?? 0));
  }, [optionChain]);

  const maxPutOI = useMemo(() => {
    if (!optionChain) return 0;
    return Math.max(...optionChain.rows.map((r) => r.put?.oi ?? 0));
  }, [optionChain]);

  return (
    <div className="space-y-4">
      <SlideUp>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-lg font-bold text-white tracking-wide">OPTION CHAIN</h2>
          <div className="flex items-center gap-2">
            {SYMBOLS.map((s) => (
              <button
                key={s}
                onClick={() => setSymbol(s)}
                className={cn(
                  'px-3 py-1.5 text-xs font-mono font-medium rounded border transition-colors',
                  symbol === s
                    ? 'border-blue-500/40 bg-blue-500/10 text-blue-300'
                    : 'border-border bg-bg-tertiary/50 text-slate-400 hover:text-slate-200'
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </SlideUp>

      <SlideUp>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-mono text-slate-500 tracking-wider mr-1">EXPIRY:</span>
          {EXPIRIES.map((e) => (
            <button
              key={e.value}
              onClick={() => setExpiry(e.value)}
              className={cn(
                'px-2.5 py-1 text-[10px] font-mono font-medium rounded border transition-colors',
                expiry === e.value
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-border bg-bg-tertiary/50 text-slate-500 hover:text-slate-300'
              )}
            >
              {e.label}
            </button>
          ))}
        </div>
      </SlideUp>

      {loading && (
        <div className="glass-panel p-8 text-center">
          <p className="text-sm font-mono text-slate-400 animate-pulse">CONNECTING...</p>
          <p className="text-xs font-mono text-slate-600 mt-1">FETCHING OPTION CHAIN</p>
        </div>
      )}

      {!loading && error && (
        <FadeIn>
          <div className="glass-panel border-red-500/20 bg-red-500/5 p-6 text-center">
            <p className="text-sm font-mono text-red-300">{error}</p>
            <p className="text-xs font-mono text-slate-500 mt-2">OPTION CHAIN TEMPORARILY UNAVAILABLE</p>
          </div>
        </FadeIn>
      )}

      {!loading && !error && !optionChain && loaded && (
        <div className="glass-panel p-8 text-center">
          <p className="text-sm font-mono text-slate-400">DATA UNAVAILABLE</p>
        </div>
      )}

      {!loading && !error && optionChain && optionChain.rows.length > 0 && (
        <FadeIn>
          {/* Summary bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <SummaryStat label="UNDERLYING" value={formatPrice(optionChain.underlyingPrice)} />
            <SummaryStat label="EXPIRY" value={optionChain.expiry} />
            <SummaryStat label="MAX CALL OI" value={optionChain.maxCallOIStrike?.toString() ?? '---'} highlight="up" />
            <SummaryStat label="MAX PUT OI" value={optionChain.maxPutOIStrike?.toString() ?? '---'} highlight="down" />
          </div>

          {/* Option chain table */}
          <div className="glass-panel overflow-x-auto scrollbar-thin">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="border-b border-border text-[10px] tracking-wider text-slate-500">
                  <th colSpan={5} className="px-3 py-2 text-center text-emerald-400/80">CALLS</th>
                  <th className="px-3 py-2 text-center text-slate-300">STRIKE</th>
                  <th colSpan={5} className="px-3 py-2 text-center text-red-400/80">PUTS</th>
                </tr>
                <tr className="border-b border-border text-[9px] tracking-wider text-slate-600">
                  <th className="px-2 py-1.5 text-right">OI</th>
                  <th className="px-2 py-1.5 text-right">CHG OI</th>
                  <th className="px-2 py-1.5 text-right">VOL</th>
                  <th className="px-2 py-1.5 text-right">LTP</th>
                  <th className="px-2 py-1.5 text-right">IV</th>
                  <th className="px-2 py-1.5 text-center text-slate-400">—</th>
                  <th className="px-2 py-1.5 text-right">IV</th>
                  <th className="px-2 py-1.5 text-right">LTP</th>
                  <th className="px-2 py-1.5 text-right">VOL</th>
                  <th className="px-2 py-1.5 text-right">CHG OI</th>
                  <th className="px-2 py-1.5 text-right">OI</th>
                </tr>
              </thead>
              <tbody>
                {optionChain.rows.map((row) => (
                  <OptionRow
                    key={row.strike}
                    row={row}
                    underlyingPrice={optionChain.underlyingPrice}
                    maxCallOI={maxCallOI}
                    maxPutOI={maxPutOI}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </FadeIn>
      )}
    </div>
  );
}

function OptionRow({
  row,
  underlyingPrice,
  maxCallOI,
  maxPutOI,
}: {
  row: OptionChainRow;
  underlyingPrice: number;
  maxCallOI: number;
  maxPutOI: number;
}) {
  const isATM = Math.abs(row.strike - underlyingPrice) < 50;
  const isMaxCallOI = row.call?.oi === maxCallOI && maxCallOI > 0;
  const isMaxPutOI = row.put?.oi === maxPutOI && maxPutOI > 0;

  return (
    <tr
      className={cn(
        'border-b border-border/30 hover:bg-slate-800/20 transition-colors',
        isATM && 'bg-blue-500/5'
      )}
    >
      {/* Call side */}
      <td className={cn('px-2 py-1.5 text-right text-slate-400', isMaxCallOI && 'text-emerald-400 font-bold')}>
        {row.call ? formatCompact(row.call.oi) : '—'}
      </td>
      <td className={cn(
        'px-2 py-1.5 text-right',
        row.call ? (row.call.oiChange >= 0 ? 'text-emerald-400/70' : 'text-red-400/70') : 'text-slate-600'
      )}>
        {row.call ? formatCompact(Math.abs(row.call.oiChange)) : '—'}
      </td>
      <td className="px-2 py-1.5 text-right text-slate-500">
        {row.call ? formatCompact(row.call.volume) : '—'}
      </td>
      <td className="px-2 py-1.5 text-right text-slate-300">
        {row.call ? formatPrice(row.call.ltp) : '—'}
      </td>
      <td className="px-2 py-1.5 text-right text-slate-500">
        {row.call ? row.call.iv.toFixed(1) : '—'}
      </td>

      {/* Strike */}
      <td className={cn(
        'px-2 py-1.5 text-center font-bold',
        isATM ? 'text-blue-400 bg-blue-500/10' : 'text-slate-300'
      )}>
        {row.strike}
      </td>

      {/* Put side */}
      <td className="px-2 py-1.5 text-right text-slate-500">
        {row.put ? row.put.iv.toFixed(1) : '—'}
      </td>
      <td className="px-2 py-1.5 text-right text-slate-300">
        {row.put ? formatPrice(row.put.ltp) : '—'}
      </td>
      <td className="px-2 py-1.5 text-right text-slate-500">
        {row.put ? formatCompact(row.put.volume) : '—'}
      </td>
      <td className={cn(
        'px-2 py-1.5 text-right',
        row.put ? (row.put.oiChange >= 0 ? 'text-emerald-400/70' : 'text-red-400/70') : 'text-slate-600'
      )}>
        {row.put ? formatCompact(Math.abs(row.put.oiChange)) : '—'}
      </td>
      <td className={cn('px-2 py-1.5 text-right text-slate-400', isMaxPutOI && 'text-red-400 font-bold')}>
        {row.put ? formatCompact(row.put.oi) : '—'}
      </td>
    </tr>
  );
}

function SummaryStat({ label, value, highlight }: { label: string; value: string; highlight?: 'up' | 'down' }) {
  return (
    <div className="glass-panel p-3">
      <p className="text-[9px] font-mono text-slate-500 tracking-wider mb-1">{label}</p>
      <p className={cn(
        'text-base font-mono font-bold terminal-text',
        highlight === 'up' ? 'text-emerald-400' : highlight === 'down' ? 'text-red-400' : 'text-white'
      )}>
        {value}
      </p>
    </div>
  );
}

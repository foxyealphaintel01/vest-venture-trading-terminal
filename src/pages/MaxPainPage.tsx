import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useOptionChain } from '@/hooks/useOptionChain';
import { useStore } from '@/store/marketStore';
import { FadeIn, SlideUp, AnimatedNumber } from '@/animations/AnimatedComponents';
import { cn } from '@/utils/cn';
import { formatPrice } from '@/utils/market';
import type { IndexSymbol, OptionChainRow } from '@/types';

const SYMBOLS: IndexSymbol[] = ['NIFTY 50', 'BANK NIFTY', 'SENSEX'];

export function MaxPainPage() {
  const [symbol, setSymbol] = useState<IndexSymbol>('NIFTY 50');
  const optionChain = useStore((s) => s.optionChain);
  const loading = useStore((s) => s.loadingOptionChain);
  const error = useStore((s) => s.optionChainError);
  const { loaded } = useOptionChain(symbol);
  const reduceMotion = useReducedMotion();

  const maxPain = optionChain?.maxPain;
  const underlyingPrice = optionChain?.underlyingPrice ?? 0;
  const distance = maxPain && underlyingPrice ? underlyingPrice - maxPain : 0;

  // Calculate pain values for visualization
  const painData = optionChain ? calculatePainData(optionChain.rows) : [];
  const maxPainValue = painData.length > 0 ? Math.max(...painData.map((d) => d.pain)) : 0;

  return (
    <div className="space-y-4">
      <SlideUp>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-lg font-bold text-white tracking-wide">MAX PAIN</h2>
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

      {loading && (
        <div className="glass-panel p-8 text-center">
          <p className="text-sm font-mono text-slate-400 animate-pulse">CONNECTING...</p>
        </div>
      )}

      {!loading && (error || !maxPain) && loaded && (
        <div className="glass-panel p-8 text-center">
          <p className="text-sm font-mono text-slate-400">DATA UNAVAILABLE</p>
          {error && <p className="text-xs font-mono text-slate-600 mt-2">{error}</p>}
        </div>
      )}

      {!loading && maxPain && (
        <FadeIn>
          <div className="space-y-4">
            {/* Summary cards */}
            <div className="grid grid-cols-3 gap-3">
              <div className="glass-panel p-4">
                <p className="text-[9px] font-mono text-slate-500 tracking-wider mb-1">UNDERLYING PRICE</p>
                <AnimatedNumber value={underlyingPrice} decimals={2} className="text-xl font-bold terminal-text text-white" />
              </div>
              <div className="glass-panel p-4">
                <p className="text-[9px] font-mono text-slate-500 tracking-wider mb-1">MAX PAIN STRIKE</p>
                <p className="text-xl font-bold terminal-text text-blue-400">{formatPrice(maxPain)}</p>
              </div>
              <div className="glass-panel p-4">
                <p className="text-[9px] font-mono text-slate-500 tracking-wider mb-1">DISTANCE</p>
                <p className={cn(
                  'text-xl font-bold terminal-text',
                  distance >= 0 ? 'text-emerald-400' : 'text-red-400'
                )}>
                  {distance >= 0 ? '+' : ''}{distance.toFixed(2)}
                </p>
              </div>
            </div>

            {/* Horizontal visualization */}
            <div className="glass-panel p-6">
              <h3 className="text-xs font-mono text-slate-500 tracking-wider mb-4">PAIN BY STRIKE</h3>

              {/* Price line indicator */}
              <div className="relative mb-2">
                <div className="flex justify-between text-[9px] font-mono text-slate-600 mb-1">
                  <span>LOW STRIKE</span>
                  <span>HIGH STRIKE</span>
                </div>
                <div className="relative h-2 bg-bg-tertiary rounded-full overflow-hidden">
                  <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500/40 to-blue-500/10 rounded-full" style={{ width: '100%' }} />
                  {/* Underlying marker */}
                  {maxPainValue > 0 && painData.length > 0 && (() => {
                    const minStrike = painData[0].strike;
                    const maxStrike = painData[painData.length - 1].strike;
                    const range = maxStrike - minStrike || 1;
                    const pricePct = ((underlyingPrice - minStrike) / range) * 100;
                    const painPct = ((maxPain - minStrike) / range) * 100;
                    return (
                      <>
                        <div className="absolute top-1/2 -translate-y-1/2 w-0.5 h-4 bg-emerald-400" style={{ left: `${Math.max(0, Math.min(100, pricePct))}%` }} />
                        <div className="absolute top-1/2 -translate-y-1/2 w-0.5 h-4 bg-blue-400" style={{ left: `${Math.max(0, Math.min(100, painPct))}%` }} />
                      </>
                    );
                  })()}
                </div>
                <div className="flex justify-between mt-1 text-[9px] font-mono">
                  <span className="text-emerald-400">▲ UNDERLYING</span>
                  <span className="text-blue-400">▲ MAX PAIN</span>
                </div>
              </div>

              {/* Bar chart */}
              <div className="space-y-1 mt-6 max-h-64 overflow-y-auto scrollbar-thin">
                {painData.map((d) => {
                  const widthPct = maxPainValue > 0 ? (d.pain / maxPainValue) * 100 : 0;
                  const isMaxPain = d.strike === maxPain;
                  return (
                    <div key={d.strike} className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-500 w-16 text-right flex-shrink-0">
                        {d.strike}
                      </span>
                      <div className="flex-1 h-4 bg-bg-tertiary/50 rounded-sm overflow-hidden relative">
                        <motion.div
                          initial={reduceMotion ? false : { width: 0 }}
                          animate={{ width: `${widthPct}%` }}
                          transition={{ duration: 0.5, ease: 'easeOut' }}
                          className={cn(
                            'h-full rounded-sm',
                            isMaxPain ? 'bg-blue-500' : 'bg-slate-700'
                          )}
                        />
                        {isMaxPain && (
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-mono text-white font-bold">
                            MAX PAIN
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </FadeIn>
      )}
    </div>
  );
}

function calculatePainData(rows: OptionChainRow[]) {
  return rows.map((targetRow) => {
    let pain = 0;
    for (const row of rows) {
      if (row.call && row.strike <= targetRow.strike) {
        pain += row.call.oi * (targetRow.strike - row.strike);
      }
      if (row.put && row.strike >= targetRow.strike) {
        pain += row.put.oi * (row.strike - targetRow.strike);
      }
    }
    return { strike: targetRow.strike, pain };
  });
}

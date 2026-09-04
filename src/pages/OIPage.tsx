import { useState, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useOptionChain } from '@/hooks/useOptionChain';
import { useStore } from '@/store/marketStore';
import { FadeIn, SlideUp } from '@/animations/AnimatedComponents';
import { cn } from '@/utils/cn';
import { formatCompact } from '@/utils/market';
import type { IndexSymbol, OptionChainRow } from '@/types';

const SYMBOLS: IndexSymbol[] = ['NIFTY 50', 'BANK NIFTY', 'SENSEX'];

export function OIPage() {
  const [symbol, setSymbol] = useState<IndexSymbol>('NIFTY 50');
  const optionChain = useStore((s) => s.optionChain);
  const loading = useStore((s) => s.loadingOptionChain);
  const error = useStore((s) => s.optionChainError);
  const { loaded } = useOptionChain(symbol);
  const reduceMotion = useReducedMotion();

  const oiData = useMemo(() => {
    if (!optionChain) return [];
    return optionChain.rows
      .filter((r) => r.call || r.put)
      .map((r) => ({
        strike: r.strike,
        callOI: r.call?.oi ?? 0,
        putOI: r.put?.oi ?? 0,
        callOIChange: r.call?.oiChange ?? 0,
        putOIChange: r.put?.oiChange ?? 0,
      }));
  }, [optionChain]);

  const maxOI = useMemo(() => {
    if (oiData.length === 0) return 1;
    return Math.max(...oiData.map((d) => Math.max(d.callOI, d.putOI)), 1);
  }, [oiData]);

  return (
    <div className="space-y-4">
      <SlideUp>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-lg font-bold text-white tracking-wide">OPEN INTEREST</h2>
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

      {!loading && (error || oiData.length === 0) && loaded && (
        <div className="glass-panel p-8 text-center">
          <p className="text-sm font-mono text-slate-400">DATA UNAVAILABLE</p>
          {error && <p className="text-xs font-mono text-slate-600 mt-2">{error}</p>}
        </div>
      )}

      {!loading && oiData.length > 0 && (
        <FadeIn>
          <div className="space-y-4">
            {/* OI Buildup summary */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <OISummary label="MAX CALL OI" value={optionChain?.maxCallOIStrike?.toString() ?? '---'} color="text-emerald-400" />
              <OISummary label="MAX PUT OI" value={optionChain?.maxPutOIStrike?.toString() ?? '---'} color="text-red-400" />
              <OISummary label="CALL BUILDUP" value={`${oiData.filter((d) => d.callOIChange > 0).length} STRIKES`} color="text-emerald-400/70" />
              <OISummary label="PUT BUILDUP" value={`${oiData.filter((d) => d.putOIChange > 0).length} STRIKES`} color="text-red-400/70" />
            </div>

            {/* OI Bar chart */}
            <div className="glass-panel p-4">
              <h3 className="text-xs font-mono text-slate-500 tracking-wider mb-4">OI BY STRIKE</h3>
              <div className="space-y-1 max-h-96 overflow-y-auto scrollbar-thin">
                {oiData.map((d) => {
                  const callWidth = (d.callOI / maxOI) * 100;
                  const putWidth = (d.putOI / maxOI) * 100;
                  return (
                    <div key={d.strike} className="flex items-center gap-1 group">
                      {/* Call OI (left, green) */}
                      <div className="flex-1 flex justify-end">
                        <motion.div
                          initial={reduceMotion ? false : { width: 0 }}
                          animate={{ width: `${callWidth}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-4 bg-emerald-500/60 rounded-l-sm group-hover:bg-emerald-500/80 transition-colors"
                        />
                      </div>
                      {/* Strike */}
                      <div className="w-16 text-center text-[10px] font-mono text-slate-400 flex-shrink-0">
                        {d.strike}
                      </div>
                      {/* Put OI (right, red) */}
                      <div className="flex-1">
                        <motion.div
                          initial={reduceMotion ? false : { width: 0 }}
                          animate={{ width: `${putWidth}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-4 bg-red-500/60 rounded-r-sm group-hover:bg-red-500/80 transition-colors"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="flex items-center justify-center gap-6 mt-4 pt-3 border-t border-border">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 bg-emerald-500/60 rounded-sm" />
                  <span className="text-[10px] font-mono text-slate-400">CALL OI</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 bg-red-500/60 rounded-sm" />
                  <span className="text-[10px] font-mono text-slate-400">PUT OI</span>
                </div>
              </div>
            </div>

            {/* OI Change table */}
            <div className="glass-panel p-4">
              <h3 className="text-xs font-mono text-slate-500 tracking-wider mb-3">OI CHANGE (BUILDUP / UNWINDING)</h3>
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full text-xs font-mono">
                  <thead>
                    <tr className="border-b border-border text-[10px] tracking-wider text-slate-500">
                      <th className="px-3 py-2 text-left">STRIKE</th>
                      <th className="px-3 py-2 text-right">CALL OI</th>
                      <th className="px-3 py-2 text-right">CALL CHG</th>
                      <th className="px-3 py-2 text-right">PUT OI</th>
                      <th className="px-3 py-2 text-right">PUT CHG</th>
                      <th className="px-3 py-2 text-center">SIGNAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {oiData.slice(0, 20).map((d) => {
                      const callBuildup = d.callOIChange > 0;
                      const putBuildup = d.putOIChange > 0;
                      let signal = '';
                      let signalColor = '';
                      if (callBuildup && putBuildup) { signal = 'RANGE'; signalColor = 'text-slate-400'; }
                      else if (callBuildup && !putBuildup) { signal = 'CALL BUILDUP'; signalColor = 'text-emerald-400'; }
                      else if (!callBuildup && putBuildup) { signal = 'PUT BUILDUP'; signalColor = 'text-red-400'; }
                      else { signal = 'UNWINDING'; signalColor = 'text-amber-400'; }
                      return (
                        <tr key={d.strike} className="border-b border-border/30 hover:bg-slate-800/20">
                          <td className="px-3 py-2 text-slate-300">{d.strike}</td>
                          <td className="px-3 py-2 text-right text-slate-400">{formatCompact(d.callOI)}</td>
                          <td className={cn('px-3 py-2 text-right', d.callOIChange >= 0 ? 'text-emerald-400/70' : 'text-red-400/70')}>
                            {d.callOIChange >= 0 ? '+' : ''}{formatCompact(Math.abs(d.callOIChange))}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-400">{formatCompact(d.putOI)}</td>
                          <td className={cn('px-3 py-2 text-right', d.putOIChange >= 0 ? 'text-red-400/70' : 'text-emerald-400/70')}>
                            {d.putOIChange >= 0 ? '+' : ''}{formatCompact(Math.abs(d.putOIChange))}
                          </td>
                          <td className={cn('px-3 py-2 text-center text-[10px] font-bold', signalColor)}>{signal}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </FadeIn>
      )}
    </div>
  );
}

function OISummary({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="glass-panel p-3">
      <p className="text-[9px] font-mono text-slate-500 tracking-wider mb-1">{label}</p>
      <p className={cn('text-base font-mono font-bold terminal-text', color)}>{value}</p>
    </div>
  );
}

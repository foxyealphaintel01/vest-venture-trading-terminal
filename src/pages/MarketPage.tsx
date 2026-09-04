import { motion, useReducedMotion } from 'framer-motion';
import { MarketCard } from '@/components/MarketCard';
import { MarketCore3D } from '@/animations/MarketCore3D';
import { FadeIn, SlideUp } from '@/animations/AnimatedComponents';
import { useStore } from '@/store/marketStore';
import { timeAgo } from '@/utils/market';
import { cn } from '@/utils/cn';
import type { InstrumentKey } from '@/types';

const INSTRUMENT_KEYS: InstrumentKey[] = [
  'NSE_INDEX|Nifty 50',
  'NSE_INDEX|Nifty Bank',
  'BSE_INDEX|SENSEX',
  'NSE_INDEX|India VIX',
];

export function MarketPage() {
  const quotesError = useStore((s) => s.quotesError);
  const wsError = useStore((s) => s.wsError);
  const lastTickAt = useStore((s) => s.lastTickAt);
  const wsState = useStore((s) => s.wsState);
  const reduceMotion = useReducedMotion();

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
    </div>
  );
}

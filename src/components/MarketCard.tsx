import { motion, useReducedMotion } from 'framer-motion';
import { AnimatedNumber, AnimatedPercentage, PriceFlash, LivePulse } from '@/animations/AnimatedComponents';
import { formatPrice, formatSigned, timeAgo } from '@/utils/market';
import { useStore } from '@/store/marketStore';
import { cn } from '@/utils/cn';
import type { Quote, InstrumentKey } from '@/types';

interface MarketCardProps {
  instrumentKey: InstrumentKey;
}

export function MarketCard({ instrumentKey }: MarketCardProps) {
  const quote = useStore((s) => s.quotes[instrumentKey]);
  const sub = useStore((s) => s.subscriptions[instrumentKey]);
  const reduceMotion = useReducedMotion();

  const isUp = quote ? quote.absoluteChange >= 0 : true;
  const isStale = sub?.state === 'STALE';
  const isLive = sub?.state === 'LIVE';

  if (!quote) {
    return <SkeletonCard instrumentKey={instrumentKey} />;
  }

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="glass-panel glass-panel-hover p-4 relative overflow-hidden"
    >
      {/* Subtle gradient accent */}
      <div
        className={cn(
          'absolute top-0 left-0 right-0 h-px',
          isUp ? 'bg-gradient-to-r from-transparent via-emerald-500/30 to-transparent' : 'bg-gradient-to-r from-transparent via-red-500/30 to-transparent'
        )}
      />

      {/* Header row */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white tracking-wide">{quote.symbol}</h3>
          <p className="text-[10px] text-slate-500 font-mono mt-0.5">{instrumentKey}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {isLive && !isStale && <LivePulse size="sm" />}
          <span
            className={cn(
              'text-[9px] font-mono font-bold tracking-widest',
              isStale ? 'text-orange-400' : isLive ? 'text-emerald-400' : 'text-slate-500'
            )}
          >
            {isStale ? 'STALE' : isLive ? 'LIVE' : '---'}
          </span>
        </div>
      </div>

      {/* Price */}
      <PriceFlash value={quote.ltp} className="block">
        <AnimatedNumber
          value={quote.ltp}
          decimals={2}
          className="text-2xl lg:text-3xl font-bold terminal-text text-white"
        />
      </PriceFlash>

      {/* Change */}
      <div className="flex items-baseline gap-3 mt-2">
        <span
          className={cn(
            'text-sm font-mono font-semibold',
            isUp ? 'text-emerald-400' : 'text-red-400'
          )}
        >
          {formatSigned(quote.absoluteChange)}
        </span>
        <AnimatedPercentage
          value={quote.percentageChange}
          className={cn(
            'text-sm font-mono font-semibold',
            isUp ? 'text-emerald-400' : 'text-red-400'
          )}
        />
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-border">
        <Stat label="PREV CLOSE" value={formatPrice(quote.previousClose)} />
        <Stat label="DAY HIGH" value={formatPrice(quote.dayHigh)} />
        <Stat label="DAY LOW" value={formatPrice(quote.dayLow)} />
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between mt-3 pt-2 border-t border-border">
        <span className="text-[9px] font-mono text-slate-600">SOURCE: {quote.source.toUpperCase()}</span>
        <span className="text-[9px] font-mono text-slate-600">
          {timeAgo(quote.lastUpdated)}
        </span>
      </div>
    </motion.div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9px] font-mono text-slate-500 tracking-wider mb-0.5">{label}</p>
      <p className="text-xs font-mono text-slate-300 terminal-text">{value}</p>
    </div>
  );
}

function SkeletonCard({ instrumentKey }: { instrumentKey: InstrumentKey }) {
  const symbolMap: Record<InstrumentKey, string> = {
    'NSE_INDEX|Nifty 50': 'NIFTY 50',
    'NSE_INDEX|Nifty Bank': 'BANK NIFTY',
    'BSE_INDEX|SENSEX': 'SENSEX',
    'NSE_INDEX|India VIX': 'INDIA VIX',
  };

  return (
    <div className="glass-panel p-4 animate-pulse-slow">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white tracking-wide">{symbolMap[instrumentKey]}</h3>
          <p className="text-[10px] text-slate-600 font-mono mt-0.5">CONNECTING...</p>
        </div>
        <span className="text-[9px] font-mono text-slate-600 tracking-widest">--- ---</span>
      </div>
      <div className="h-8 bg-slate-800/50 rounded w-32 mb-2" />
      <div className="h-4 bg-slate-800/30 rounded w-24 mb-4" />
      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <div className="h-2 bg-slate-800/30 rounded w-12 mb-1" />
            <div className="h-3 bg-slate-800/40 rounded w-16" />
          </div>
        ))}
      </div>
      <div className="mt-3 pt-2 border-t border-border">
        <p className="text-[9px] font-mono text-slate-700">WAITING FOR MARKET DATA</p>
      </div>
    </div>
  );
}

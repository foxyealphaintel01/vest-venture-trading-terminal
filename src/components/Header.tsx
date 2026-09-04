import { motion, useReducedMotion } from 'framer-motion';
import { RefreshCw, Radio } from 'lucide-react';
import { useStore } from '@/store/marketStore';
import { LivePulse, StaggerText } from '@/animations/AnimatedComponents';
import { timeAgo } from '@/utils/market';
import { cn } from '@/utils/cn';
import type { WSState } from '@/types';

const WS_STATE_COLORS: Record<WSState, string> = {
  CONNECTING: 'text-amber-400',
  CONNECTED: 'text-blue-400',
  SUBSCRIBING: 'text-amber-400',
  LIVE: 'text-emerald-400',
  STALE: 'text-orange-400',
  RECONNECTING: 'text-amber-400',
  AUTH_ERROR: 'text-red-400',
  DISCONNECTED: 'text-slate-500',
  ERROR: 'text-red-400',
};

const WS_STATE_BG: Record<WSState, string> = {
  CONNECTING: 'bg-amber-400',
  CONNECTED: 'bg-blue-400',
  SUBSCRIBING: 'bg-amber-400',
  LIVE: 'bg-emerald-400',
  STALE: 'bg-orange-400',
  RECONNECTING: 'bg-amber-400',
  AUTH_ERROR: 'bg-red-400',
  DISCONNECTED: 'bg-slate-500',
  ERROR: 'bg-red-400',
};

interface HeaderProps {
  onRefresh: () => void;
  refreshing: boolean;
}

export function Header({ onRefresh, refreshing }: HeaderProps) {
  const wsState = useStore((s) => s.wsState);
  const lastTickAt = useStore((s) => s.lastTickAt);
  const marketStatus = useStore((s) => s.marketStatus);
  const reduceMotion = useReducedMotion();

  const stateColor = WS_STATE_COLORS[wsState];
  const stateBg = WS_STATE_BG[wsState];
  const isLive = wsState === 'LIVE';

  return (
    <header className="sticky top-0 z-40 bg-bg-primary/80 backdrop-blur-xl border-b border-border">
      <div className="px-4 lg:px-6 py-3">
        <div className="flex items-center justify-between gap-4">
          {/* Logo / Title */}
          <div className="flex items-center gap-3">
            <div className="relative w-8 h-8 flex items-center justify-center">
              <div className="absolute inset-0 rounded border border-blue-500/30 bg-blue-500/5" />
              <div className="absolute inset-1 rounded-sm border border-blue-500/20" />
              <div className="w-2 h-2 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(59,130,246,0.6)]" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wider text-white leading-none">
                {reduceMotion ? (
                  'FOXYE INDIA ALPHA'
                ) : (
                  <StaggerText text="FOXYE INDIA ALPHA" className="text-glow" />
                )}
              </h1>
              <p className="text-[10px] text-slate-500 mt-0.5 tracking-widest font-mono">
                VEST VENTURE TERMINAL
              </p>
            </div>
          </div>

          {/* Right side: status + refresh */}
          <div className="flex items-center gap-3">
            {/* Market status badge */}
            {marketStatus && (
              <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded border border-border bg-bg-tertiary/50">
                <span className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  marketStatus.isOpen ? 'bg-emerald-400' : 'bg-slate-500'
                )} />
                <span className="text-[10px] font-mono text-slate-400 tracking-wider">
                  {marketStatus.session}
                </span>
                <span className="text-[10px] font-mono text-slate-600">
                  {marketStatus.currentTimeIST}
                </span>
              </div>
            )}

            {/* WS status */}
            <div className="flex items-center gap-2 px-2.5 py-1 rounded border border-border bg-bg-tertiary/50">
              {isLive ? (
                <LivePulse size="sm" />
              ) : (
                <span className={cn('w-1.5 h-1.5 rounded-full', stateBg)} />
              )}
              <span className={cn('text-[10px] font-mono font-medium tracking-wider', stateColor)}>
                {wsState}
              </span>
            </div>

            {/* Last tick */}
            <div className="hidden md:flex items-center gap-1.5 text-[10px] font-mono text-slate-500">
              <Radio className="w-3 h-3" />
              <span>LAST TICK: {timeAgo(lastTickAt ?? 0)}</span>
            </div>

            {/* Refresh button */}
            <button
              onClick={onRefresh}
              disabled={refreshing}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-border bg-bg-tertiary/50 hover:border-blue-500/40 hover:bg-blue-500/5 transition-colors text-[10px] font-mono text-slate-400 hover:text-slate-200"
            >
              <motion.div
                animate={refreshing ? { rotate: 360 } : {}}
                transition={refreshing ? { duration: 0.8, repeat: Infinity, ease: 'linear' } : {}}
              >
                <RefreshCw className="w-3 h-3" />
              </motion.div>
              <span className="hidden sm:inline">SYNC</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

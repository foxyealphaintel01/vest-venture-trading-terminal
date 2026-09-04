import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useOptionChain } from '@/hooks/useOptionChain';
import { useStore } from '@/store/marketStore';
import { FadeIn, SlideUp, AnimatedNumber } from '@/animations/AnimatedComponents';
import { cn } from '@/utils/cn';
import { formatPrice } from '@/utils/market';
import type { IndexSymbol } from '@/types';

const SYMBOLS: IndexSymbol[] = ['NIFTY 50', 'BANK NIFTY', 'SENSEX'];

export function PCRPage() {
  const [symbol, setSymbol] = useState<IndexSymbol>('NIFTY 50');
  const optionChain = useStore((s) => s.optionChain);
  const loading = useStore((s) => s.loadingOptionChain);
  const error = useStore((s) => s.optionChainError);
  const { loaded } = useOptionChain(symbol);
  const reduceMotion = useReducedMotion();

  const pcr = optionChain?.pcr;
  const volumePCR = optionChain ? calculateVolumePCR(optionChain.rows) : null;

  return (
    <div className="space-y-4">
      <SlideUp>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-lg font-bold text-white tracking-wide">PUT-CALL RATIO</h2>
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

      {!loading && (error || !pcr) && loaded && (
        <div className="glass-panel p-8 text-center">
          <p className="text-sm font-mono text-slate-400">DATA UNAVAILABLE</p>
          {error && <p className="text-xs font-mono text-slate-600 mt-2">{error}</p>}
        </div>
      )}

      {!loading && pcr && (
        <FadeIn>
          <div className="grid lg:grid-cols-2 gap-4">
            {/* OI PCR Gauge */}
            <PCRGauge
              label="OI PCR"
              value={pcr}
              description="Put Open Interest / Call Open Interest"
            />

            {/* Volume PCR Gauge */}
            <PCRGauge
              label="VOLUME PCR"
              value={volumePCR ?? 0}
              description="Put Volume / Call Volume"
              disabled={volumePCR === null}
            />

            {/* Interpretation */}
            <div className="glass-panel p-4 lg:col-span-2">
              <h3 className="text-xs font-mono text-slate-500 tracking-wider mb-3">INTERPRETATION</h3>
              <div className="grid sm:grid-cols-3 gap-3">
                <InterpretationCard
                  label="BEARISH"
                  range="PCR < 0.7"
                  active={pcr < 0.7}
                  color="text-red-400"
                  desc="More call OI — bullish positioning"
                />
                <InterpretationCard
                  label="NEUTRAL"
                  range="0.7 - 1.3"
                  active={pcr >= 0.7 && pcr <= 1.3}
                  color="text-slate-300"
                  desc="Balanced market sentiment"
                />
                <InterpretationCard
                  label="BULLISH"
                  range="PCR > 1.3"
                  active={pcr > 1.3}
                  color="text-emerald-400"
                  desc="More put OI — bearish hedging"
                />
              </div>
            </div>
          </div>
        </FadeIn>
      )}
    </div>
  );
}

function PCRGauge({
  label,
  value,
  description,
  disabled,
}: {
  label: string;
  value: number;
  description: string;
  disabled?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const pct = Math.min((value / 2) * 100, 100);
  const angle = (pct / 100) * 180 - 90;

  return (
    <div className="glass-panel p-6 flex flex-col items-center">
      <h3 className="text-xs font-mono text-slate-500 tracking-wider mb-1">{label}</h3>
      <p className="text-[10px] font-mono text-slate-600 mb-4">{description}</p>

      <div className="relative w-48 h-24">
        {/* Arc background */}
        <svg className="w-full h-full" viewBox="0 0 200 100">
          <path
            d="M 10 90 A 90 90 0 0 1 190 90"
            fill="none"
            stroke="#1e293b"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <motion.path
            d="M 10 90 A 90 90 0 0 1 190 90"
            fill="none"
            stroke={disabled ? '#475569' : value > 1 ? '#10b981' : value < 0.7 ? '#ef4444' : '#3b82f6'}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray="283"
            initial={reduceMotion ? false : { strokeDashoffset: 283 }}
            animate={{ strokeDashoffset: 283 - (283 * pct) / 100 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        </svg>
        {/* Needle */}
        <div
          className="absolute bottom-0 left-1/2 origin-bottom"
          style={{ transform: `translateX(-50%) rotate(${angle}deg)`, height: '70px' }}
        >
          <div className="w-0.5 h-full bg-slate-400 mx-auto" />
        </div>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-slate-600 border border-slate-400" />
      </div>

      <div className="mt-2 text-center">
        {disabled ? (
          <p className="text-2xl font-bold terminal-text text-slate-600">N/A</p>
        ) : (
          <AnimatedNumber
            value={value}
            decimals={2}
            className="text-2xl font-bold terminal-text text-white"
          />
        )}
      </div>
      <div className="flex justify-between w-full mt-2 text-[9px] font-mono text-slate-600">
        <span>0.0</span>
        <span>1.0</span>
        <span>2.0+</span>
      </div>
    </div>
  );
}

function InterpretationCard({
  label,
  range,
  active,
  color,
  desc,
}: {
  label: string;
  range: string;
  active: boolean;
  color: string;
  desc: string;
}) {
  return (
    <div
      className={cn(
        'p-3 rounded border transition-colors',
        active ? 'border-blue-500/30 bg-blue-500/5' : 'border-border bg-bg-tertiary/30'
      )}
    >
      <p className={cn('text-xs font-mono font-bold tracking-wider', active ? color : 'text-slate-500')}>
        {label}
      </p>
      <p className="text-[10px] font-mono text-slate-600 mt-1">{range}</p>
      <p className="text-[10px] text-slate-500 mt-1">{desc}</p>
    </div>
  );
}

function calculateVolumePCR(rows: { call: { volume: number } | null; put: { volume: number } | null }[]) {
  let putVol = 0;
  let callVol = 0;
  rows.forEach((r) => {
    if (r.call) callVol += r.call.volume;
    if (r.put) putVol += r.put.volume;
  });
  return callVol > 0 ? putVol / callVol : null;
}

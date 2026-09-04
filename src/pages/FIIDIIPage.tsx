import { motion, useReducedMotion } from 'framer-motion';
import { useFIIDIIData } from '@/hooks/useDataHooks';
import { useStore } from '@/store/marketStore';
import { FadeIn, SlideUp, AnimatedNumber } from '@/animations/AnimatedComponents';
import { cn } from '@/utils/cn';
import { formatCompact } from '@/utils/market';

export function FIIDIIPage() {
  const fiiDii = useStore((s) => s.fiiDii);
  const { loaded } = useFIIDIIData();
  const reduceMotion = useReducedMotion();

  if (!loaded) {
    return (
      <div className="glass-panel p-8 text-center">
        <p className="text-sm font-mono text-slate-400 animate-pulse">CONNECTING...</p>
      </div>
    );
  }

  if (!fiiDii) {
    return (
      <div className="glass-panel p-8 text-center">
        <p className="text-sm font-mono text-slate-400">NOT AVAILABLE</p>
        <p className="text-xs font-mono text-slate-600 mt-2">FII/DII DATA NOT CONFIGURED</p>
      </div>
    );
  }

  const maxValue = Math.max(fiiDii.fiiBuy, fiiDii.fiiSell, fiiDii.diiBuy, fiiDii.diiSell, 1);

  return (
    <div className="space-y-4">
      <SlideUp>
        <h2 className="text-lg font-bold text-white tracking-wide">FII / DII ACTIVITY</h2>
        <p className="text-xs font-mono text-slate-500 mt-1">Date: {fiiDii.date} | Source: {fiiDii.source}</p>
      </SlideUp>

      <FadeIn>
        <div className="grid lg:grid-cols-2 gap-4">
          {/* FII Card */}
          <div className="glass-panel p-6">
            <h3 className="text-sm font-bold text-white tracking-wide mb-4">FII (Foreign Institutional Investors)</h3>

            <div className="space-y-4">
              <BarRow label="BUY" value={fiiDii.fiiBuy} max={maxValue} color="bg-emerald-500" reduceMotion={reduceMotion} />
              <BarRow label="SELL" value={fiiDii.fiiSell} max={maxValue} color="bg-red-500" reduceMotion={reduceMotion} />
              <div className="pt-3 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">NET</span>
                  <span className={cn(
                    'text-lg font-bold terminal-text',
                    fiiDii.fiiNet >= 0 ? 'text-emerald-400' : 'text-red-400'
                  )}>
                    {fiiDii.fiiNet >= 0 ? '+' : ''}{formatCompact(Math.abs(fiiDii.fiiNet))}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* DII Card */}
          <div className="glass-panel p-6">
            <h3 className="text-sm font-bold text-white tracking-wide mb-4">DII (Domestic Institutional Investors)</h3>

            <div className="space-y-4">
              <BarRow label="BUY" value={fiiDii.diiBuy} max={maxValue} color="bg-emerald-500" reduceMotion={reduceMotion} />
              <BarRow label="SELL" value={fiiDii.diiSell} max={maxValue} color="bg-red-500" reduceMotion={reduceMotion} />
              <div className="pt-3 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">NET</span>
                  <span className={cn(
                    'text-lg font-bold terminal-text',
                    fiiDii.diiNet >= 0 ? 'text-emerald-400' : 'text-red-400'
                  )}>
                    {fiiDii.diiNet >= 0 ? '+' : ''}{formatCompact(Math.abs(fiiDii.diiNet))}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Combined net */}
          <div className="glass-panel p-6 lg:col-span-2">
            <h3 className="text-xs font-mono text-slate-500 tracking-wider mb-3">COMBINED NET FLOW</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] font-mono text-slate-500 mb-1">FII NET</p>
                <AnimatedNumber
                  value={fiiDii.fiiNet}
                  decimals={0}
                  className={cn('text-2xl font-bold terminal-text', fiiDii.fiiNet >= 0 ? 'text-emerald-400' : 'text-red-400')}
                />
              </div>
              <div>
                <p className="text-[10px] font-mono text-slate-500 mb-1">DII NET</p>
                <AnimatedNumber
                  value={fiiDii.diiNet}
                  decimals={0}
                  className={cn('text-2xl font-bold terminal-text', fiiDii.diiNet >= 0 ? 'text-emerald-400' : 'text-red-400')}
                />
              </div>
            </div>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}

function BarRow({
  label,
  value,
  max,
  color,
  reduceMotion,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  reduceMotion: boolean | null;
}) {
  const widthPct = max > 0 ? (value / max) * 100 : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-mono text-slate-400">{label}</span>
        <span className="text-xs font-mono text-slate-300">{formatCompact(value)}</span>
      </div>
      <div className="h-3 bg-bg-tertiary/50 rounded-sm overflow-hidden">
        <motion.div
          initial={reduceMotion ? false : { width: 0 }}
          animate={{ width: `${widthPct}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className={cn('h-full rounded-sm', color)}
        />
      </div>
    </div>
  );
}

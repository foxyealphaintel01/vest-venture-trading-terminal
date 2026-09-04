import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useStore } from '@/store/marketStore';
import { FadeIn, SlideUp, LivePulse } from '@/animations/AnimatedComponents';
import { cn } from '@/utils/cn';
import { timeAgo } from '@/utils/market';
import type { ServiceHealth, ServiceStatus } from '@/types';

const STATUS_CONFIG: Record<ServiceStatus, { color: string; bg: string; label: string }> = {
  CONNECTED: { color: 'text-blue-400', bg: 'bg-blue-400', label: 'CONNECTED' },
  LIVE: { color: 'text-emerald-400', bg: 'bg-emerald-400', label: 'LIVE' },
  STALE: { color: 'text-orange-400', bg: 'bg-orange-400', label: 'STALE' },
  DISCONNECTED: { color: 'text-slate-500', bg: 'bg-slate-500', label: 'DISCONNECTED' },
  ERROR: { color: 'text-red-400', bg: 'bg-red-400', label: 'ERROR' },
  CONFIGURED: { color: 'text-blue-400', bg: 'bg-blue-400', label: 'CONFIGURED' },
  'NOT CONFIGURED': { color: 'text-slate-500', bg: 'bg-slate-600', label: 'NOT CONFIGURED' },
  'AUTH REQUIRED': { color: 'text-red-400', bg: 'bg-red-400', label: 'AUTH REQUIRED' },
};

export function SystemStatusPage() {
  const services = useStore((s) => s.services);
  const wsState = useStore((s) => s.wsState);
  const wsError = useStore((s) => s.wsError);
  const [expanded, setExpanded] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  const serviceList = Object.values(services);

  return (
    <div className="space-y-4">
      <SlideUp>
        <h2 className="text-lg font-bold text-white tracking-wide">SYSTEM STATUS</h2>
        <p className="text-xs font-mono text-slate-500 mt-1">
          WebSocket State: <span className={cn(STATUS_CONFIG[wsState as ServiceStatus]?.color ?? 'text-slate-500')}>{wsState}</span>
        </p>
      </SlideUp>

      <div className="grid gap-3">
        {serviceList.map((svc, i) => (
          <FadeIn key={svc.name} delay={i * 0.05}>
            <ServiceRow
              service={svc}
              isExpanded={expanded === svc.name}
              onToggle={() => setExpanded(expanded === svc.name ? null : svc.name)}
              reduceMotion={reduceMotion}
              wsError={svc.name === 'WEBSOCKET' ? wsError : null}
            />
          </FadeIn>
        ))}
      </div>
    </div>
  );
}

function ServiceRow({
  service,
  isExpanded,
  onToggle,
  reduceMotion,
  wsError,
}: {
  service: ServiceHealth;
  isExpanded: boolean;
  onToggle: () => void;
  reduceMotion: boolean | null;
  wsError: string | null;
}) {
  const config = STATUS_CONFIG[service.status];
  const isLive = service.status === 'LIVE';

  return (
    <div className="glass-panel glass-panel-hover overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3"
      >
        <div className="flex items-center gap-3">
          {isLive ? (
            <LivePulse size="sm" />
          ) : (
            <span className={cn('w-1.5 h-1.5 rounded-full', config.bg)} />
          )}
          <span className="text-xs font-mono font-medium text-slate-300 tracking-wider">
            {service.name}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className={cn('text-[10px] font-mono font-bold tracking-wider', config.color)}>
            {config.label}
          </span>
          <motion.div
            animate={{ rotate: isExpanded ? 180 : 0 }}
            transition={{ duration: 0.2 }}
            className="text-slate-600"
          >
            <svg width="10" height="6" viewBox="0 0 10 6" fill="none">
              <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </motion.div>
        </div>
      </button>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={reduceMotion ? { height: 'auto' } : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={reduceMotion ? { height: 'auto' } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-2 border-t border-border space-y-2">
              <DetailRow label="STATUS" value={config.label} valueClass={config.color} />
              <DetailRow
                label="LAST SUCCESSFUL UPDATE"
                value={service.lastSuccess ? timeAgo(service.lastSuccess) : 'never'}
              />
              <DetailRow
                label="LAST ERROR"
                value={service.lastError ?? wsError ?? 'none'}
                valueClass={service.lastError ? 'text-red-300' : 'text-slate-500'}
              />
              <DetailRow
                label="RECONNECT ATTEMPTS"
                value={service.reconnectAttempts.toString()}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DetailRow({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] font-mono text-slate-600 tracking-wider">{label}</span>
      <span className={cn('text-[10px] font-mono', valueClass ?? 'text-slate-400')}>{value}</span>
    </div>
  );
}

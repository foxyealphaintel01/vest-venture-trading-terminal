import { motion, useReducedMotion } from 'framer-motion';
import { Activity, BarChart3, Layers, Gauge, Target, TrendingUp, Search, Server, Newspaper } from 'lucide-react';
import { cn } from '@/utils/cn';

export type PageId = 'MARKET' | 'OPTION CHAIN' | 'OI' | 'PCR' | 'MAX PAIN' | 'FII/DII' | 'NEWS' | 'STOCK SEARCH' | 'SYSTEM STATUS';

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'MARKET', label: 'MARKET', icon: Activity },
  { id: 'OPTION CHAIN', label: 'OPTION CHAIN', icon: Layers },
  { id: 'OI', label: 'OI', icon: BarChart3 },
  { id: 'PCR', label: 'PCR', icon: Gauge },
  { id: 'MAX PAIN', label: 'MAX PAIN', icon: Target },
  { id: 'FII/DII', label: 'FII/DII', icon: TrendingUp },
  { id: 'NEWS', label: 'NEWS', icon: Newspaper },
  { id: 'STOCK SEARCH', label: 'STOCK SEARCH', icon: Search },
  { id: 'SYSTEM STATUS', label: 'SYSTEM STATUS', icon: Server },
];

interface NavigationProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
}

export function Navigation({ activePage, onNavigate }: NavigationProps) {
  const reduceMotion = useReducedMotion();

  return (
    <>
      {/* Desktop nav */}
      <nav className="hidden lg:flex items-center gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={cn(
                'relative px-3 py-1.5 text-xs font-medium transition-colors duration-200 flex items-center gap-1.5 rounded',
                active
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
              {active && !reduceMotion && (
                <motion.div
                  layoutId="nav-active"
                  className="absolute inset-0 -z-10 rounded border border-blue-500/30 bg-blue-500/10"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              {active && reduceMotion && (
                <div className="absolute inset-0 -z-10 rounded border border-blue-500/30 bg-blue-500/10" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-bg-secondary/95 backdrop-blur-lg border-t border-border">
        <div className="flex items-center justify-around overflow-x-auto scrollbar-thin">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-2 py-2 text-[10px] font-medium whitespace-nowrap transition-colors',
                  active ? 'text-blue-400' : 'text-slate-500'
                )}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}

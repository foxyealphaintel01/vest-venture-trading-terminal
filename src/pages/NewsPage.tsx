import { useNews } from '@/hooks/useDataHooks';
import { useStore } from '@/store/marketStore';
import { FadeIn, SlideUp } from '@/animations/AnimatedComponents';
import { timeAgo } from '@/utils/market';
import { cn } from '@/utils/cn';
import { Newspaper } from 'lucide-react';

const CATEGORY_COLORS: Record<string, string> = {
  MARKETS: 'text-blue-400 border-blue-500/20 bg-blue-500/5',
  ECONOMY: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5',
  CORPORATE: 'text-purple-400 border-purple-500/20 bg-purple-500/5',
  GLOBAL: 'text-amber-400 border-amber-500/20 bg-amber-500/5',
  CRYPTO: 'text-orange-400 border-orange-500/20 bg-orange-500/5',
  DEFAULT: 'text-slate-400 border-slate-500/20 bg-slate-500/5',
};

export function NewsPage() {
  const news = useStore((s) => s.news);
  const { loaded } = useNews();

  if (!loaded) {
    return (
      <div className="glass-panel p-8 text-center">
        <p className="text-sm font-mono text-slate-400 animate-pulse">CONNECTING...</p>
      </div>
    );
  }

  if (news.length === 0) {
    return (
      <div className="glass-panel p-8 text-center">
        <Newspaper className="w-8 h-8 text-slate-600 mx-auto mb-3" />
        <p className="text-sm font-mono text-slate-400">NEWS PROVIDER NOT CONFIGURED</p>
        <p className="text-xs font-mono text-slate-600 mt-2">
          Configure a news API to display market headlines
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SlideUp>
        <h2 className="text-lg font-bold text-white tracking-wide">MARKET NEWS</h2>
      </SlideUp>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {news.map((item, i) => {
          const categoryColor = CATEGORY_COLORS[item.category] ?? CATEGORY_COLORS.DEFAULT;
          return (
            <FadeIn key={item.id} delay={i * 0.05}>
              <article className="glass-panel glass-panel-hover p-4 h-full flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <span className={cn('text-[9px] font-mono font-bold tracking-wider px-2 py-0.5 rounded border', categoryColor)}>
                    {item.category}
                  </span>
                  <span className="text-[9px] font-mono text-slate-600 ml-auto">
                    {timeAgo(item.timestamp)}
                  </span>
                </div>
                <h3 className="text-sm font-medium text-slate-200 leading-snug mb-2">
                  {item.headline}
                </h3>
                {item.summary && (
                  <p className="text-xs text-slate-500 leading-relaxed mb-3">
                    {item.summary}
                  </p>
                )}
                <div className="mt-auto pt-2 border-t border-border">
                  <span className="text-[10px] font-mono text-slate-500">{item.source}</span>
                </div>
              </article>
            </FadeIn>
          );
        })}
      </div>
    </div>
  );
}

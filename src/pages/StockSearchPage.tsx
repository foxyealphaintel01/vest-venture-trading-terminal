import { useState, useCallback } from 'react';
import { useStockSearch } from '@/hooks/useDataHooks';
import { FadeIn, SlideUp, AnimatedNumber } from '@/animations/AnimatedComponents';
import { cn } from '@/utils/cn';
import { formatPrice, formatCompact } from '@/utils/market';
import { Search } from 'lucide-react';

const POPULAR_STOCKS = ['RELIANCE', 'TCS', 'INFY', 'HDFC', 'ICICI', 'SBIN', 'ITC', 'BHARTIARTL'];

export function StockSearchPage() {
  const { results, loading, error, searched, search } = useStockSearch();
  const [query, setQuery] = useState('');

  const handleSearch = useCallback(() => {
    search(query);
  }, [query, search]);

  const handlePopular = useCallback((stock: string) => {
    setQuery(stock);
    search(stock);
  }, [search]);

  return (
    <div className="space-y-4">
      <SlideUp>
        <h2 className="text-lg font-bold text-white tracking-wide mb-3">STOCK SEARCH</h2>

        {/* Search bar */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search stock (e.g. RELIANCE, TCS, INFY)..."
              className="w-full pl-10 pr-4 py-2.5 bg-bg-tertiary/50 border border-border rounded text-sm text-white placeholder-slate-600 font-mono focus:outline-none focus:border-blue-500/40 focus:bg-bg-tertiary transition-colors"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={loading}
            className="px-4 py-2.5 bg-blue-500/10 border border-blue-500/30 rounded text-sm font-mono text-blue-300 hover:bg-blue-500/20 transition-colors disabled:opacity-50"
          >
            {loading ? 'SEARCHING...' : 'SEARCH'}
          </button>
        </div>

        {/* Popular stocks */}
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          <span className="text-[10px] font-mono text-slate-600">POPULAR:</span>
          {POPULAR_STOCKS.map((s) => (
            <button
              key={s}
              onClick={() => handlePopular(s)}
              className="px-2.5 py-1 text-[10px] font-mono text-slate-400 border border-border rounded hover:border-blue-500/30 hover:text-blue-300 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      </SlideUp>

      {error && (
        <FadeIn>
          <div className="glass-panel border-red-500/20 bg-red-500/5 p-4">
            <p className="text-xs font-mono text-red-300">{error}</p>
          </div>
        </FadeIn>
      )}

      {searched && !error && results.length === 0 && !loading && (
        <div className="glass-panel p-8 text-center">
          <p className="text-sm font-mono text-slate-400">NO RESULTS FOUND</p>
          <p className="text-xs font-mono text-slate-600 mt-2">Try a different search term</p>
        </div>
      )}

      {results.length > 0 && (
        <FadeIn>
          <div className="glass-panel overflow-x-auto scrollbar-thin">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="border-b border-border text-[10px] tracking-wider text-slate-500">
                  <th className="px-4 py-2 text-left">SYMBOL</th>
                  <th className="px-4 py-2 text-left">EXCHANGE</th>
                  <th className="px-4 py-2 text-right">LTP</th>
                  <th className="px-4 py-2 text-right">CHANGE</th>
                  <th className="px-4 py-2 text-right">VOLUME</th>
                  <th className="px-4 py-2 text-right">DAY HIGH</th>
                  <th className="px-4 py-2 text-right">DAY LOW</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => {
                  const isUp = r.percentageChange >= 0;
                  return (
                    <tr key={`${r.symbol}-${r.exchange}`} className="border-b border-border/30 hover:bg-slate-800/20 transition-colors">
                      <td className="px-4 py-2.5 text-white font-bold">{r.symbol}</td>
                      <td className="px-4 py-2.5 text-slate-500">{r.exchange}</td>
                      <td className="px-4 py-2.5 text-right text-slate-300">
                        <AnimatedNumber value={r.ltp} decimals={2} />
                      </td>
                      <td className={cn('px-4 py-2.5 text-right', isUp ? 'text-emerald-400' : 'text-red-400')}>
                        {r.change >= 0 ? '+' : ''}{formatPrice(r.change)} ({r.percentageChange >= 0 ? '+' : ''}{r.percentageChange.toFixed(2)}%)
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-500">{formatCompact(r.volume)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-400">{formatPrice(r.dayHigh)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-400">{formatPrice(r.dayLow)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </FadeIn>
      )}
    </div>
  );
}

import { useEffect, useState, useCallback } from 'react';
import { useStore } from '@/store/marketStore';
import { UpstoxProvider } from '@/providers/UpstoxProvider';
import {
  fetchCachedNews,
  saveNewsItems,
  fetchCachedFIIDII,
  saveFIIDII,
  fetchStockSnapshots,
  saveStockSnapshot,
} from '@/services/dbService';

let providerInstance: UpstoxProvider | null = null;
function getProvider(): UpstoxProvider {
  if (!providerInstance) providerInstance = new UpstoxProvider();
  return providerInstance;
}

export function useNews() {
  const setNews = useStore((s) => s.setNews);
  const setServiceHealth = useStore((s) => s.setServiceHealth);
  const [loaded, setLoaded] = useState(false);

  const fetch = useCallback(async () => {
    // Load cached news from database first
    const cached = await fetchCachedNews();
    if (cached.length > 0) {
      setNews(cached);
      setServiceHealth('NEWS', {
        status: 'CONFIGURED',
        lastSuccess: Date.now(),
      });
    }

    const provider = getProvider();
    if (!provider.isConfigured()) {
      setServiceHealth('NEWS', { status: 'NOT CONFIGURED' });
      setLoaded(true);
      return;
    }

    try {
      const news = await provider.getNews();
      if (news.length > 0) {
        setNews(news);
        setServiceHealth('NEWS', {
          status: 'CONFIGURED',
          lastSuccess: Date.now(),
        });
        saveNewsItems(news).catch(() => {});
      } else if (cached.length === 0) {
        setServiceHealth('NEWS', { status: 'NOT CONFIGURED' });
      }
    } catch {
      if (cached.length === 0) {
        setServiceHealth('NEWS', { status: 'NOT CONFIGURED' });
      }
    } finally {
      setLoaded(true);
    }
  }, [setNews, setServiceHealth]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { fetch, loaded };
}

export function useFIIDIIData() {
  const setFiiDii = useStore((s) => s.setFiiDii);
  const setServiceHealth = useStore((s) => s.setServiceHealth);
  const [loaded, setLoaded] = useState(false);

  const fetch = useCallback(async () => {
    // Load cached data from database first
    const cached = await fetchCachedFIIDII();
    if (cached) {
      setFiiDii(cached);
      setServiceHealth('FII/DII', {
        status: 'CONNECTED',
        lastSuccess: Date.now(),
      });
    }

    const provider = getProvider();
    if (!provider.isConfigured()) {
      setServiceHealth('FII/DII', { status: 'NOT CONFIGURED' });
      setLoaded(true);
      return;
    }

    try {
      const data = await provider.getFIIDII();
      if (data) {
        setFiiDii(data);
        setServiceHealth('FII/DII', {
          status: 'LIVE',
          lastSuccess: Date.now(),
          lastError: null,
        });
        saveFIIDII(data).catch(() => {});
      } else {
        setServiceHealth('FII/DII', { status: 'NOT CONFIGURED' });
      }
    } catch {
      setServiceHealth('FII/DII', { status: 'ERROR' });
      if (!cached) setFiiDii(null);
    } finally {
      setLoaded(true);
    }
  }, [setFiiDii, setServiceHealth]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { fetch, loaded };
}

export function useStockSearch() {
  const [results, setResults] = useState<import('@/types').StockSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const search = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults([]);
      setSearched(false);
      return;
    }

    // Try cached snapshots first for instant results
    const cached = await fetchStockSnapshots([query.toUpperCase()]);
    if (cached.length > 0) {
      setResults(cached);
      setSearched(true);
    }

    const provider = getProvider();
    if (!provider.isConfigured()) {
      setError('UPSTOX BACKEND NOT CONFIGURED');
      setSearched(true);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await provider.searchStock(query);
      setResults(data);
      // Persist to database
      data.forEach((stock) => saveStockSnapshot(stock).catch(() => {}));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'SEARCH FAILED');
    } finally {
      setLoading(false);
      setSearched(true);
    }
  }, []);

  return { results, loading, error, searched, search };
}

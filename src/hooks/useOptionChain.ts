import { useEffect, useState, useCallback } from 'react';
import { useStore } from '@/store/marketStore';
import { UpstoxProvider } from '@/providers/UpstoxProvider';
import type { InstrumentKey, IndexSymbol } from '@/types';
import { fetchCachedOptionChain, saveOptionChainSnapshot } from '@/services/dbService';

let providerInstance: UpstoxProvider | null = null;

function getProvider(): UpstoxProvider {
  if (!providerInstance) providerInstance = new UpstoxProvider();
  return providerInstance;
}

const UNDERLYING_MAP: Record<IndexSymbol, InstrumentKey> = {
  'NIFTY 50': 'NSE_INDEX|Nifty 50',
  'BANK NIFTY': 'NSE_INDEX|Nifty Bank',
  SENSEX: 'BSE_INDEX|SENSEX',
  'INDIA VIX': 'NSE_INDEX|India VIX',
};

export function useOptionChain(symbol: IndexSymbol, expiry?: string) {
  const setOptionChain = useStore((s) => s.setOptionChain);
  const setLoading = useStore((s) => s.setLoadingOptionChain);
  const setError = useStore((s) => s.setOptionChainError);
  const setServiceHealth = useStore((s) => s.setServiceHealth);
  const [loaded, setLoaded] = useState(false);

  const fetch = useCallback(async () => {
    // Load cached option chain from database first
    const cached = await fetchCachedOptionChain(symbol);
    if (cached) {
      setOptionChain(cached);
      setLoaded(true);
    }

    const provider = getProvider();
    if (!provider.isConfigured()) {
      setError('UPSTOX BACKEND NOT CONFIGURED');
      setServiceHealth('OPTION CHAIN', { status: 'NOT CONFIGURED' });
      setLoaded(true);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const underlying = UNDERLYING_MAP[symbol];
      const data = await provider.getOptionChain(underlying, expiry);
      setOptionChain(data);
      setServiceHealth('OPTION CHAIN', {
        status: 'LIVE',
        lastSuccess: Date.now(),
        lastError: null,
      });
      saveOptionChainSnapshot(data).catch(() => {});
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'UNKNOWN ERROR';
      setError(msg);
      setServiceHealth('OPTION CHAIN', {
        status: 'ERROR',
        lastError: msg,
      });
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [symbol, expiry, setOptionChain, setLoading, setError, setServiceHealth]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { fetch, loaded };
}

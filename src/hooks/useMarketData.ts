import { useEffect, useRef, useCallback } from 'react';
import { useStore } from '@/store/marketStore';
import { UpstoxProvider } from '@/providers/UpstoxProvider';
import type { InstrumentKey, WSState } from '@/types';
import { getMarketStatus } from '@/utils/market';
import { fetchCachedQuotes, upsertQuotes, logServiceHealth } from '@/services/dbService';

const INSTRUMENT_KEYS: InstrumentKey[] = [
  'NSE_INDEX|Nifty 50',
  'NSE_INDEX|Nifty Bank',
  'BSE_INDEX|SENSEX',
  'NSE_INDEX|India VIX',
];

let providerInstance: UpstoxProvider | null = null;

function getProvider(): UpstoxProvider {
  if (!providerInstance) providerInstance = new UpstoxProvider();
  return providerInstance;
}

const WS_STATE_TO_SERVICE: Record<WSState, 'CONNECTED' | 'LIVE' | 'STALE' | 'DISCONNECTED' | 'ERROR' | 'CONFIGURED'> = {
  CONNECTING: 'CONNECTED',
  CONNECTED: 'CONNECTED',
  SUBSCRIBING: 'CONNECTED',
  LIVE: 'LIVE',
  STALE: 'STALE',
  RECONNECTING: 'DISCONNECTED',
  AUTH_ERROR: 'ERROR',
  DISCONNECTED: 'DISCONNECTED',
  ERROR: 'ERROR',
};

export function useMarketData() {
  const store = useStore;
  const unsubRef = useRef<(() => void) | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchQuotes = useCallback(async () => {
    const provider = getProvider();
    if (!provider.isConfigured()) {
      store.getState().setQuotesError('UPSTOX BACKEND NOT CONFIGURED');
      store.getState().setServiceHealth('UPSTOX API', { status: 'NOT CONFIGURED' });
      store.getState().setServiceHealth('MARKET DATA', { status: 'NOT CONFIGURED' });
      return;
    }

    store.getState().setLoadingQuotes(true);
    store.getState().setQuotesError(null);
    try {
      const quotes = await provider.getQuotes(INSTRUMENT_KEYS);
      quotes.forEach((q) => {
        store.getState().setQuote(q.instrumentKey, q);
        store.getState().setSubscriptionStatus(q.instrumentKey, {
          subscribed: true,
          lastTick: q.lastUpdated,
          state: 'LIVE',
        });
      });
      // Persist to database
      upsertQuotes(quotes).catch(() => {});
      store.getState().setServiceHealth('UPSTOX API', {
        status: 'CONNECTED',
        lastSuccess: Date.now(),
        lastError: null,
      });
      store.getState().setServiceHealth('MARKET DATA', {
        status: 'LIVE',
        lastSuccess: Date.now(),
        lastError: null,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'UNKNOWN ERROR';
      store.getState().setQuotesError(msg);
      store.getState().setServiceHealth('UPSTOX API', {
        status: msg.includes('AUTH') ? 'AUTH REQUIRED' : 'ERROR',
        lastError: msg,
      });
      store.getState().setServiceHealth('MARKET DATA', {
        status: 'ERROR',
        lastError: msg,
      });
    } finally {
      store.getState().setLoadingQuotes(false);
    }
  }, []);

  const connectWebSocket = useCallback(() => {
    const provider = getProvider();
    if (!provider.isConfigured()) {
      store.getState().setWsState('ERROR');
      store.getState().setWsError('UPSTOX BACKEND NOT CONFIGURED');
      return;
    }

    const { unsubscribe } = provider.subscribeMarketData(INSTRUMENT_KEYS, {
      onTick: (key, data) => {
        store.getState().updateQuote(key, data);
        store.getState().setSubscriptionStatus(key, {
          lastTick: Date.now(),
          state: 'LIVE',
        });
      },
      onStateChange: (state) => {
        store.getState().setWsState(state);
        const serviceStatus = WS_STATE_TO_SERVICE[state];
        store.getState().setServiceHealth('WEBSOCKET', {
          status: serviceStatus,
          lastSuccess: state === 'LIVE' ? Date.now() : undefined as any,
        });
        if (state === 'RECONNECTING' || state === 'ERROR') {
          const svc = store.getState().services['WEBSOCKET'];
          store.getState().setServiceHealth('WEBSOCKET', {
            reconnectAttempts: (svc?.reconnectAttempts ?? 0) + 1,
          });
        }
      },
      onError: (error) => {
        store.getState().setWsError(error);
        if (error.includes('AUTH')) {
          store.getState().setServiceHealth('WEBSOCKET', {
            status: 'ERROR',
            lastError: error,
          });
        }
      },
    });

    unsubRef.current = unsubscribe;
  }, []);

  const manualRefresh = useCallback(async () => {
    await fetchQuotes();
  }, [fetchQuotes]);

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    // Load cached quotes from database first (instant display)
    fetchCachedQuotes().then((cached) => {
      if (cached.length > 0) {
        cached.forEach((q) => {
          store.getState().setQuote(q.instrumentKey, q);
          store.getState().setSubscriptionStatus(q.instrumentKey, {
            subscribed: true,
            lastTick: q.lastUpdated,
            state: 'STALE',
          });
        });
        store.getState().setServiceHealth('DATABASE', {
          status: 'CONNECTED',
          lastSuccess: Date.now(),
        });
      }
    });

    // Then fetch fresh data from API
    fetchQuotes();
    connectWebSocket();

    // Local time-based market status (updates every second for IST clock)
    const status = getMarketStatus();
    store.getState().setMarketStatus(status);

    intervalRef.current = setInterval(() => {
      store.getState().setMarketStatus(getMarketStatus());
    }, 1000);

    // REST polling fallback every 10 seconds (keeps data fresh even if WS fails)
    pollIntervalRef.current = setInterval(() => {
      fetchQuotes();
    }, 10000);

    return () => {
      if (unsubRef.current) unsubRef.current();
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { fetchQuotes, connectWebSocket, manualRefresh };
}

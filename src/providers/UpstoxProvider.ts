import type {
  Quote,
  OptionChainData,
  FIIDIIData,
  NewsItem,
  StockSearchResult,
  MarketStatusInfo,
  InstrumentKey,
  WSState,
} from '@/types';
import type {
  MarketDataProvider,
  SubscribeCallbacks,
} from '@/providers/MarketDataProvider';
import { normalizeQuote, buildOptionChain, normalizeOptionContract } from '@/services/normalizers';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const API_BASE = SUPABASE_URL
  ? `${SUPABASE_URL}/functions/v1`
  : '';

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (SUPABASE_ANON_KEY) {
    headers['Authorization'] = `Bearer ${SUPABASE_ANON_KEY}`;
  }
  return headers;
}

async function apiCall<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_BASE) {
    throw new Error('UPSTOX BACKEND NOT CONFIGURED');
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { ...authHeaders(), ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    let message = `HTTP ${res.status}`;
    try {
      const json = JSON.parse(body);
      message = json.error || json.message || message;
    } catch {
      if (body) message = body;
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export class UpstoxProvider implements MarketDataProvider {
  name = 'Upstox';
  private wsState: WSState = 'DISCONNECTED';
  private authState: 'authenticated' | 'unauthenticated' | 'unknown' = 'unknown';
  private callbacks: SubscribeCallbacks | null = null;
  private subscribedKeys: InstrumentKey[] = [];
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private staleTimers = new Map<InstrumentKey, ReturnType<typeof setTimeout>>();

  isConfigured(): boolean {
    return !!API_BASE;
  }

  getAuthState() {
    return this.authState;
  }

  async getQuote(instrumentKey: InstrumentKey): Promise<Quote> {
    const data = await apiCall<{ quotes: Quote[] }>(
      `/upstox-api/quotes?keys=${encodeURIComponent(instrumentKey)}`
    );
    this.authState = 'authenticated';
    if (data.quotes.length === 0) throw new Error('NO DATA FOR INSTRUMENT');
    return data.quotes[0];
  }

  async getQuotes(keys: InstrumentKey[]): Promise<Quote[]> {
    const data = await apiCall<{ quotes: Quote[] }>(
      `/upstox-api/quotes`,
      {
        method: 'POST',
        body: JSON.stringify({ keys }),
      }
    );
    this.authState = 'authenticated';
    return data.quotes;
  }

  async getOptionChain(
    underlying: InstrumentKey,
    expiry?: string
  ): Promise<OptionChainData> {
    const params = new URLSearchParams({ underlying });
    if (expiry) params.set('expiry', expiry);
    else params.set('expiry', 'current_month');

    const data = await apiCall<{
      underlyingPrice: number;
      expiry: string;
      contracts: ReturnType<typeof normalizeOptionContract>[];
    }>(`/upstox-api/optionchain?${params.toString()}`);

    const contracts = data.contracts.map(normalizeOptionContract);
    const symbol = instrumentKeyToSymbolLocal(underlying);
    return buildOptionChain(symbol, data.underlyingPrice, data.expiry, contracts);
  }

  async getFIIDII(): Promise<FIIDIIData | null> {
    try {
      const data = await apiCall<{ fiiDii: FIIDIIData | null }>(`/fred-data`);
      return data.fiiDii;
    } catch {
      return null;
    }
  }

  async getNews(): Promise<NewsItem[]> {
    try {
      const data = await apiCall<{ news: NewsItem[] }>(`/telegram-news?limit=30`);
      return data.news;
    } catch {
      return [];
    }
  }

  async searchStock(query: string): Promise<StockSearchResult[]> {
    const data = await apiCall<{ results: StockSearchResult[] }>(
      `/upstox-api/search?q=${encodeURIComponent(query)}`
    );
    return data.results;
  }

  async getMarketStatus(): Promise<MarketStatusInfo> {
    const data = await apiCall<{ status: MarketStatusInfo }>(`/upstox-api/market-status`);
    return data.status;
  }

  subscribeMarketData(
    keys: InstrumentKey[],
    callbacks: SubscribeCallbacks
  ): { unsubscribe: () => void } {
    this.callbacks = callbacks;
    this.subscribedKeys = keys;
    this.startPolling();
    return {
      unsubscribe: () => {
        this.stopPolling();
      },
    };
  }

  private startPolling() {
    this.setWsState('CONNECTING');

    const poll = async () => {
      if (!this.subscribedKeys.length) return;

      try {
        const data = await apiCall<{ ticks: Array<{ instrumentKey: string; data: Partial<Quote> }> }>(
          `/upstox-ws?keys=${encodeURIComponent(this.subscribedKeys.join(','))}`
        );

        this.setWsState('LIVE');
        this.authState = 'authenticated';

        for (const tick of data.ticks) {
          const key = tick.instrumentKey as InstrumentKey;
          this.callbacks?.onTick(key, tick.data);
          this.resetStaleTimer(key);
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'POLLING ERROR';
        if (msg.includes('AUTH')) {
          this.setWsState('AUTH_ERROR');
          this.authState = 'unauthenticated';
          this.callbacks?.onError('UPSTOX AUTHENTICATION REQUIRED');
        } else {
          this.setWsState('STALE');
          this.callbacks?.onError(msg);
        }
      }
    };

    poll();
    this.pollTimer = setInterval(poll, 3000);
  }

  private stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.staleTimers.forEach((t) => clearTimeout(t));
    this.staleTimers.clear();
    this.setWsState('DISCONNECTED');
  }

  private resetStaleTimer(key: InstrumentKey) {
    const existing = this.staleTimers.get(key);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      this.setWsState('STALE');
      this.callbacks?.onError(`MARKET DATA STALE: ${key}`);
    }, 8000);
    this.staleTimers.set(key, timer);
  }

  private setWsState(state: WSState) {
    this.wsState = state;
    this.callbacks?.onStateChange(state);
  }
}

function instrumentKeyToSymbolLocal(key: InstrumentKey) {
  const map: Record<InstrumentKey, 'NIFTY 50' | 'BANK NIFTY' | 'SENSEX' | 'INDIA VIX'> = {
    'NSE_INDEX|Nifty 50': 'NIFTY 50',
    'NSE_INDEX|Nifty Bank': 'BANK NIFTY',
    'BSE_INDEX|SENSEX': 'SENSEX',
    'NSE_INDEX|India VIX': 'INDIA VIX',
  };
  return map[key];
}

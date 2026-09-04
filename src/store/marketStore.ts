import { create } from './tinyStore';
import type {
  Quote,
  WSState,
  ServiceHealth,
  InstrumentKey,
  SubscriptionStatus,
  OptionChainData,
  FIIDIIData,
  NewsItem,
  MarketStatusInfo,
} from '@/types';

export interface AppState {
  quotes: Partial<Record<InstrumentKey, Quote>>;
  wsState: WSState;
  wsError: string | null;
  lastTickAt: number | null;
  subscriptions: Partial<Record<InstrumentKey, SubscriptionStatus>>;
  services: Record<string, ServiceHealth>;
  optionChain: OptionChainData | null;
  fiiDii: FIIDIIData | null;
  news: NewsItem[];
  marketStatus: MarketStatusInfo | null;
  loadingQuotes: boolean;
  loadingOptionChain: boolean;
  optionChainError: string | null;
  quotesError: string | null;
}

export interface AppActions {
  setQuote: (key: InstrumentKey, quote: Quote) => void;
  updateQuote: (key: InstrumentKey, data: Partial<Quote>) => void;
  setWsState: (state: WSState) => void;
  setWsError: (error: string | null) => void;
  setLastTick: (timestamp: number) => void;
  setSubscriptionStatus: (key: InstrumentKey, status: Partial<SubscriptionStatus>) => void;
  setServiceHealth: (name: string, health: Partial<ServiceHealth>) => void;
  setOptionChain: (data: OptionChainData | null) => void;
  setFiiDii: (data: FIIDIIData | null) => void;
  setNews: (news: NewsItem[]) => void;
  setMarketStatus: (status: MarketStatusInfo | null) => void;
  setLoadingQuotes: (loading: boolean) => void;
  setLoadingOptionChain: (loading: boolean) => void;
  setOptionChainError: (error: string | null) => void;
  setQuotesError: (error: string | null) => void;
  markStale: (key: InstrumentKey) => void;
}

export type Store = AppState & AppActions;

const initialServices: Record<string, ServiceHealth> = {
  'UPSTOX API': {
    name: 'UPSTOX API',
    status: 'NOT CONFIGURED',
    lastSuccess: null,
    lastError: null,
    reconnectAttempts: 0,
  },
  WEBSOCKET: {
    name: 'WEBSOCKET',
    status: 'DISCONNECTED',
    lastSuccess: null,
    lastError: null,
    reconnectAttempts: 0,
  },
  'MARKET DATA': {
    name: 'MARKET DATA',
    status: 'NOT CONFIGURED',
    lastSuccess: null,
    lastError: null,
    reconnectAttempts: 0,
  },
  'OPTION CHAIN': {
    name: 'OPTION CHAIN',
    status: 'NOT CONFIGURED',
    lastSuccess: null,
    lastError: null,
    reconnectAttempts: 0,
  },
  NEWS: {
    name: 'NEWS',
    status: 'NOT CONFIGURED',
    lastSuccess: null,
    lastError: null,
    reconnectAttempts: 0,
  },
  DATABASE: {
    name: 'DATABASE',
    status: 'CONNECTED',
    lastSuccess: Date.now(),
    lastError: null,
    reconnectAttempts: 0,
  },
  'FII/DII': {
    name: 'FII/DII',
    status: 'NOT CONFIGURED',
    lastSuccess: null,
    lastError: null,
    reconnectAttempts: 0,
  },
};

const initialState: AppState = {
  quotes: {},
  wsState: 'DISCONNECTED',
  wsError: null,
  lastTickAt: null,
  subscriptions: {},
  services: initialServices,
  optionChain: null,
  fiiDii: null,
  news: [],
  marketStatus: null,
  loadingQuotes: false,
  loadingOptionChain: false,
  optionChainError: null,
  quotesError: null,
};

export const useStore = create<Store>((set, get) => ({
  ...initialState,

  setQuote: (key, quote) =>
    set((s) => ({
      quotes: { ...s.quotes, [key]: quote },
      lastTickAt: Date.now(),
    })),

  updateQuote: (key, data) =>
    set((s) => {
      const existing = s.quotes[key];
      if (!existing) return {};
      return {
        quotes: {
          ...s.quotes,
          [key]: { ...existing, ...data, lastUpdated: Date.now() },
        },
        lastTickAt: Date.now(),
      };
    }),

  setWsState: (state) => set({ wsState: state }),

  setWsError: (error) => set({ wsError: error }),

  setLastTick: (timestamp) => set({ lastTickAt: timestamp }),

  setSubscriptionStatus: (key, status) =>
    set((s) => ({
      subscriptions: {
        ...s.subscriptions,
        [key]: {
          instrumentKey: key,
          subscribed: true,
          lastTick: null,
          state: 'DISCONNECTED',
          ...s.subscriptions[key],
          ...status,
        },
      },
    })),

  setServiceHealth: (name, health) =>
    set((s) => ({
      services: {
        ...s.services,
        [name]: { ...s.services[name], ...health, name: name as ServiceHealth['name'] },
      },
    })),

  setOptionChain: (data) => set({ optionChain: data }),
  setFiiDii: (data) => set({ fiiDii: data }),
  setNews: (news) => set({ news }),
  setMarketStatus: (status) => set({ marketStatus: status }),
  setLoadingQuotes: (loading) => set({ loadingQuotes: loading }),
  setLoadingOptionChain: (loading) => set({ loadingOptionChain: loading }),
  setOptionChainError: (error) => set({ optionChainError: error }),
  setQuotesError: (error) => set({ quotesError: error }),

  markStale: (key) =>
    set((s) => {
      const sub = s.subscriptions[key];
      return {
        subscriptions: {
          ...s.subscriptions,
          [key]: { ...(sub as SubscriptionStatus), state: 'STALE' as const },
        },
      };
    }),
}));

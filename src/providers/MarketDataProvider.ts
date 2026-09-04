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

export interface SubscribeCallbacks {
  onTick: (instrumentKey: InstrumentKey, data: Partial<Quote>) => void;
  onStateChange: (state: WSState) => void;
  onError: (error: string) => void;
}

export interface MarketDataProvider {
  name: string;

  getQuote(instrumentKey: InstrumentKey): Promise<Quote>;
  getQuotes(keys: InstrumentKey[]): Promise<Quote[]>;

  getOptionChain(
    underlying: InstrumentKey,
    expiry?: string
  ): Promise<OptionChainData>;

  getFIIDII(): Promise<FIIDIIData | null>;
  getNews(): Promise<NewsItem[]>;
  searchStock(query: string): Promise<StockSearchResult[]>;
  getMarketStatus(): Promise<MarketStatusInfo>;

  subscribeMarketData(
    keys: InstrumentKey[],
    callbacks: SubscribeCallbacks
  ): { unsubscribe: () => void };

  isConfigured(): boolean;
  getAuthState(): 'authenticated' | 'unauthenticated' | 'unknown';
}

// Core market data types

export type InstrumentKey =
  | 'NSE_INDEX|Nifty 50'
  | 'NSE_INDEX|Nifty Bank'
  | 'BSE_INDEX|SENSEX'
  | 'NSE_INDEX|India VIX';

export type IndexSymbol = 'NIFTY 50' | 'BANK NIFTY' | 'SENSEX' | 'INDIA VIX';

export interface Quote {
  symbol: IndexSymbol;
  instrumentKey: InstrumentKey;
  ltp: number;
  absoluteChange: number;
  percentageChange: number;
  previousClose: number;
  dayHigh: number;
  dayLow: number;
  openPrice: number;
  lastUpdated: number; // epoch ms
  source: 'upstox' | 'dhan' | 'unknown';
}

export interface OptionContract {
  strike: number;
  expiry: string;
  optionType: 'CE' | 'PE';
  ltp: number;
  change: number;
  oi: number;
  oiChange: number;
  volume: number;
  iv: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  bid: number;
  ask: number;
  instrumentKey: string;
}

export interface OptionChainRow {
  strike: number;
  call: OptionContract | null;
  put: OptionContract | null;
}

export interface OptionChainData {
  underlying: IndexSymbol;
  underlyingPrice: number;
  expiry: string;
  rows: OptionChainRow[];
  maxCallOIStrike: number | null;
  maxPutOIStrike: number | null;
  pcr: number | null;
  maxPain: number | null;
  fetchedAt: number;
}

export interface FIIDIIData {
  date: string;
  fiiBuy: number;
  fiiSell: number;
  fiiNet: number;
  diiBuy: number;
  diiSell: number;
  diiNet: number;
  source: string;
}

export interface NewsItem {
  id: string;
  headline: string;
  source: string;
  timestamp: number;
  category: string;
  url?: string;
  summary?: string;
}

export interface StockSearchResult {
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  ltp: number;
  change: number;
  percentageChange: number;
  volume: number;
  dayHigh: number;
  dayLow: number;
  lastUpdated: number;
}

export type WSState =
  | 'CONNECTING'
  | 'CONNECTED'
  | 'SUBSCRIBING'
  | 'LIVE'
  | 'STALE'
  | 'RECONNECTING'
  | 'AUTH_ERROR'
  | 'DISCONNECTED'
  | 'ERROR';

export type MarketSessionState =
  | 'PRE-MARKET'
  | 'MARKET OPEN'
  | 'POST-MARKET'
  | 'MARKET CLOSED';

export type ServiceName =
  | 'UPSTOX API'
  | 'WEBSOCKET'
  | 'MARKET DATA'
  | 'OPTION CHAIN'
  | 'NEWS'
  | 'DATABASE'
  | 'FII/DII';

export type ServiceStatus =
  | 'CONNECTED'
  | 'LIVE'
  | 'STALE'
  | 'DISCONNECTED'
  | 'ERROR'
  | 'CONFIGURED'
  | 'NOT CONFIGURED'
  | 'AUTH REQUIRED';

export interface ServiceHealth {
  name: ServiceName;
  status: ServiceStatus;
  lastSuccess: number | null;
  lastError: string | null;
  reconnectAttempts: number;
}

export interface SubscriptionStatus {
  instrumentKey: InstrumentKey;
  subscribed: boolean;
  lastTick: number | null;
  state: WSState;
}

export interface MarketStatusInfo {
  session: MarketSessionState;
  isOpen: boolean;
  currentTimeIST: string;
  nextEvent: string;
}

export interface WorldIndex {
  id: string;
  name: string;
  country: string;
  last: number;
  high: number;
  low: number;
  change: number;
  changePercent: number;
  performance: {
    week: number | null;
    month: number | null;
    ytd: number | null;
    year: number | null;
    threeYear: number | null;
  } | null;
  fetchedAt: number;
}

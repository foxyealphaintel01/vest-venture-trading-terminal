import type {
  Quote,
  OptionChainData,
  OptionContract,
  OptionChainRow,
  IndexSymbol,
  InstrumentKey,
} from '@/types';

export interface RawUpstoxQuote {
  instrument_token?: string;
  last_price?: number;
  close_price?: number;
  ohlc?: {
    open?: number;
    high?: number;
    low?: number;
    close?: number;
  };
  net_change?: number;
  timestamp?: string;
}

export interface RawUpstoxOptionContract {
  instrument_key?: string;
  strike_price?: number;
  expiry?: string;
  option_type?: string;
  last_price?: number;
  change?: number;
  bid_price?: number;
  ask_price?: number;
  bids?: Array<{ quantity?: number; price?: number }>;
  asks?: Array<{ quantity?: number; price?: number }>;
  total_buy_quantity?: number;
  total_sell_quantity?: number;
  volume?: number;
  oi?: number;
  oi_change?: number;
  iv?: number;
  greeks?: {
    delta?: number;
    gamma?: number;
    theta?: number;
    vega?: number;
  };
  market_data?: {
    ltp?: number;
    volume?: number;
    oi?: number;
    close_price?: number;
    bid_price?: number;
    ask_price?: number;
    prev_oi?: number;
  };
  option_greeks?: {
    delta?: number;
    gamma?: number;
    theta?: number;
    vega?: number;
    iv?: number;
  };
}

const SYMBOL_MAP: Record<InstrumentKey, IndexSymbol> = {
  'NSE_INDEX|Nifty 50': 'NIFTY 50',
  'NSE_INDEX|Nifty Bank': 'BANK NIFTY',
  'BSE_INDEX|SENSEX': 'SENSEX',
  'NSE_INDEX|India VIX': 'INDIA VIX',
};

export function instrumentKeyToSymbol(key: InstrumentKey): IndexSymbol {
  return SYMBOL_MAP[key];
}

export function normalizeQuote(
  raw: RawUpstoxQuote,
  instrumentKey: InstrumentKey,
  source: 'upstox' | 'dhan' = 'upstox'
): Quote {
  const symbol = SYMBOL_MAP[instrumentKey];
  const previousClose = raw.ohlc?.close ?? raw.close_price ?? 0;
  const ltp = raw.last_price ?? 0;
  const absoluteChange = raw.net_change ?? (previousClose > 0 ? ltp - previousClose : 0);
  const percentageChange =
    previousClose > 0 ? (absoluteChange / previousClose) * 100 : 0;

  return {
    symbol,
    instrumentKey,
    ltp,
    absoluteChange,
    percentageChange,
    previousClose,
    dayHigh: raw.ohlc?.high ?? ltp,
    dayLow: raw.ohlc?.low ?? ltp,
    openPrice: raw.ohlc?.open ?? ltp,
    lastUpdated: raw.timestamp ? new Date(raw.timestamp).getTime() : Date.now(),
    source,
  };
}

export function normalizeOptionContract(
  raw: RawUpstoxOptionContract
): OptionContract {
  const optionType = (raw.option_type === 'CE' ? 'CE' : 'PE') as 'CE' | 'PE';
  const md = raw.market_data;
  const gk = raw.option_greeks;
  return {
    strike: raw.strike_price ?? 0,
    expiry: raw.expiry ?? '',
    optionType,
    ltp: md?.ltp ?? raw.last_price ?? 0,
    change: raw.change ?? (md ? (md.ltp ?? 0) - (md.close_price ?? 0) : 0),
    oi: md?.oi ?? raw.oi ?? 0,
    oiChange: md && md.oi && md.prev_oi ? md.oi - md.prev_oi : (raw.oi_change ?? 0),
    volume: md?.volume ?? raw.volume ?? 0,
    iv: gk?.iv ?? raw.iv ?? 0,
    delta: gk?.delta ?? raw.greeks?.delta ?? 0,
    gamma: gk?.gamma ?? raw.greeks?.gamma ?? 0,
    theta: gk?.theta ?? raw.greeks?.theta ?? 0,
    vega: gk?.vega ?? raw.greeks?.vega ?? 0,
    bid: md?.bid_price ?? raw.bid_price ?? 0,
    ask: md?.ask_price ?? raw.ask_price ?? 0,
    instrumentKey: raw.instrument_key ?? '',
  };
}

export function buildOptionChain(
  underlying: IndexSymbol,
  underlyingPrice: number,
  expiry: string,
  contracts: OptionContract[]
): OptionChainData {
  const calls = contracts.filter((c) => c.optionType === 'CE' && c.expiry === expiry);
  const puts = contracts.filter((c) => c.optionType === 'PE' && c.expiry === expiry);

  const callMap = new Map<number, OptionContract>();
  calls.forEach((c) => callMap.set(c.strike, c));
  const putMap = new Map<number, OptionContract>();
  puts.forEach((c) => putMap.set(c.strike, c));

  const strikes = Array.from(
    new Set([...callMap.keys(), ...putMap.keys()])
  ).sort((a, b) => a - b);

  const rows: OptionChainRow[] = strikes.map((strike) => ({
    strike,
    call: callMap.get(strike) ?? null,
    put: putMap.get(strike) ?? null,
  }));

  let maxCallOIStrike: number | null = null;
  let maxCallOI = -1;
  let maxPutOIStrike: number | null = null;
  let maxPutOI = -1;

  let totalCallOI = 0;
  let totalPutOI = 0;

  rows.forEach((row) => {
    if (row.call && row.call.oi > maxCallOI) {
      maxCallOI = row.call.oi;
      maxCallOIStrike = row.strike;
    }
    if (row.put && row.put.oi > maxPutOI) {
      maxPutOI = row.put.oi;
      maxPutOIStrike = row.strike;
    }
    if (row.call) totalCallOI += row.call.oi;
    if (row.put) totalPutOI += row.put.oi;
  });

  const pcr = totalCallOI > 0 ? totalPutOI / totalCallOI : null;
  const maxPain = calculateMaxPain(rows);

  return {
    underlying,
    underlyingPrice,
    expiry,
    rows,
    maxCallOIStrike,
    maxPutOIStrike,
    pcr,
    maxPain,
    fetchedAt: Date.now(),
  };
}

export function calculateMaxPain(rows: OptionChainRow[]): number | null {
  if (rows.length === 0) return null;

  let minPain = Infinity;
  let maxPainStrike: number | null = null;

  for (const targetRow of rows) {
    let pain = 0;
    for (const row of rows) {
      if (row.call && row.strike <= targetRow.strike) {
        pain += row.call.oi * (targetRow.strike - row.strike);
      }
      if (row.put && row.strike >= targetRow.strike) {
        pain += row.put.oi * (row.strike - targetRow.strike);
      }
    }
    if (pain < minPain) {
      minPain = pain;
      maxPainStrike = targetRow.strike;
    }
  }

  return maxPainStrike;
}

export function calculatePCR(rows: OptionChainRow[]): number | null {
  let totalPutOI = 0;
  let totalCallOI = 0;
  rows.forEach((row) => {
    if (row.call) totalCallOI += row.call.oi;
    if (row.put) totalPutOI += row.put.oi;
  });
  return totalCallOI > 0 ? totalPutOI / totalCallOI : null;
}

export function calculateVolumePCR(rows: OptionChainRow[]): number | null {
  let totalPutVol = 0;
  let totalCallVol = 0;
  rows.forEach((row) => {
    if (row.call) totalCallVol += row.call.volume;
    if (row.put) totalPutVol += row.put.volume;
  });
  return totalCallVol > 0 ? totalPutVol / totalCallVol : null;
}

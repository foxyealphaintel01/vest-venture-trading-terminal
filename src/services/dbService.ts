import { supabase, isSupabaseConfigured } from '@/services/supabaseClient';
import type { Quote, OptionChainData, FIIDIIData, NewsItem, StockSearchResult, InstrumentKey } from '@/types';

// ---- Index Quotes ----

export async function fetchCachedQuotes(): Promise<Quote[]> {
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await supabase
    .from('index_quotes')
    .select('*')
    .order('last_updated', { ascending: false });
  if (error || !data) return [];
  return data.map(rowToQuote);
}

export async function upsertQuote(quote: Quote): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const { error } = await supabase
    .from('index_quotes')
    .upsert({
      instrument_key: quote.instrumentKey,
      symbol: quote.symbol,
      ltp: quote.ltp,
      absolute_change: quote.absoluteChange,
      percentage_change: quote.percentageChange,
      previous_close: quote.previousClose,
      day_high: quote.dayHigh,
      day_low: quote.dayLow,
      open_price: quote.openPrice,
      source: quote.source,
      last_updated: quote.lastUpdated,
    }, { onConflict: 'instrument_key' });
  if (error) console.warn('Failed to upsert quote:', error.message);
}

export async function upsertQuotes(quotes: Quote[]): Promise<void> {
  if (!isSupabaseConfigured() || quotes.length === 0) return;
  const { error } = await supabase
    .from('index_quotes')
    .upsert(quotes.map(q => ({
      instrument_key: q.instrumentKey,
      symbol: q.symbol,
      ltp: q.ltp,
      absolute_change: q.absoluteChange,
      percentage_change: q.percentageChange,
      previous_close: q.previousClose,
      day_high: q.dayHigh,
      day_low: q.dayLow,
      open_price: q.openPrice,
      source: q.source,
      last_updated: q.lastUpdated,
    })), { onConflict: 'instrument_key' });
  if (error) console.warn('Failed to upsert quotes:', error.message);
}

function rowToQuote(row: any): Quote {
  return {
    symbol: row.symbol,
    instrumentKey: row.instrument_key as InstrumentKey,
    ltp: Number(row.ltp),
    absoluteChange: Number(row.absolute_change),
    percentageChange: Number(row.percentage_change),
    previousClose: Number(row.previous_close),
    dayHigh: Number(row.day_high),
    dayLow: Number(row.day_low),
    openPrice: Number(row.open_price),
    lastUpdated: Number(row.last_updated),
    source: row.source,
  };
}

// ---- Option Chain ----

export async function fetchCachedOptionChain(underlying: string): Promise<OptionChainData | null> {
  if (!isSupabaseConfigured()) return null;
  const { data, error } = await supabase
    .from('option_chain_snapshots')
    .select('*')
    .eq('underlying', underlying)
    .order('fetched_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return {
    underlying: data.underlying,
    underlyingPrice: Number(data.underlying_price),
    expiry: data.expiry,
    rows: data.rows_json ?? [],
    maxCallOIStrike: data.max_call_oi_strike ? Number(data.max_call_oi_strike) : null,
    maxPutOIStrike: data.max_put_oi_strike ? Number(data.max_put_oi_strike) : null,
    pcr: data.pcr ? Number(data.pcr) : null,
    maxPain: data.max_pain ? Number(data.max_pain) : null,
    fetchedAt: Number(data.fetched_at),
  };
}

export async function saveOptionChainSnapshot(chain: OptionChainData): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const { error } = await supabase
    .from('option_chain_snapshots')
    .insert({
      underlying: chain.underlying,
      expiry: chain.expiry,
      underlying_price: chain.underlyingPrice,
      max_call_oi_strike: chain.maxCallOIStrike,
      max_put_oi_strike: chain.maxPutOIStrike,
      pcr: chain.pcr,
      max_pain: chain.maxPain,
      rows_json: chain.rows,
      fetched_at: chain.fetchedAt,
    });
  if (error) console.warn('Failed to save option chain snapshot:', error.message);
}

// ---- FII/DII ----

export async function fetchCachedFIIDII(): Promise<FIIDIIData | null> {
  if (!isSupabaseConfigured()) return null;
  const { data, error } = await supabase
    .from('fii_dii_data')
    .select('*')
    .order('date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return {
    date: data.date,
    fiiBuy: Number(data.fii_buy),
    fiiSell: Number(data.fii_sell),
    fiiNet: Number(data.fii_net),
    diiBuy: Number(data.dii_buy),
    diiSell: Number(data.dii_sell),
    diiNet: Number(data.dii_net),
    source: data.source,
  };
}

export async function saveFIIDII(data: FIIDIIData): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const { error } = await supabase
    .from('fii_dii_data')
    .upsert({
      date: data.date,
      fii_buy: data.fiiBuy,
      fii_sell: data.fiiSell,
      fii_net: data.fiiNet,
      dii_buy: data.diiBuy,
      dii_sell: data.diiSell,
      dii_net: data.diiNet,
      source: data.source,
    }, { onConflict: 'date' });
  if (error) console.warn('Failed to save FII/DII:', error.message);
}

// ---- News ----

export async function fetchCachedNews(): Promise<NewsItem[]> {
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await supabase
    .from('news_cache')
    .select('*')
    .order('timestamp', { ascending: false })
    .limit(50);
  if (error || !data) return [];
  return data.map((row: any) => ({
    id: row.id,
    headline: row.headline,
    source: row.source,
    timestamp: Number(row.timestamp),
    category: row.category,
    url: row.url ?? undefined,
    summary: row.summary ?? undefined,
  }));
}

export async function saveNewsItems(items: NewsItem[]): Promise<void> {
  if (!isSupabaseConfigured() || items.length === 0) return;
  const { error } = await supabase
    .from('news_cache')
    .upsert(items.map(item => ({
      id: item.id,
      headline: item.headline,
      source: item.source,
      timestamp: item.timestamp,
      category: item.category,
      url: item.url ?? null,
      summary: item.summary ?? null,
    })), { onConflict: 'id' });
  if (error) console.warn('Failed to save news:', error.message);
}

// ---- Stock Snapshots ----

export async function fetchStockSnapshots(symbols: string[]): Promise<StockSearchResult[]> {
  if (!isSupabaseConfigured() || symbols.length === 0) return [];
  const { data, error } = await supabase
    .from('stock_snapshots')
    .select('*')
    .in('symbol', symbols)
    .order('last_updated', { ascending: false });
  if (error || !data) return [];
  return data.map((row: any) => ({
    symbol: row.symbol,
    name: row.name ?? row.symbol,
    exchange: row.exchange,
    ltp: Number(row.ltp),
    change: Number(row.change),
    percentageChange: Number(row.percentage_change),
    volume: Number(row.volume),
    dayHigh: Number(row.day_high),
    dayLow: Number(row.day_low),
    lastUpdated: Number(row.last_updated),
  }));
}

export async function saveStockSnapshot(stock: StockSearchResult): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const { error } = await supabase
    .from('stock_snapshots')
    .upsert({
      symbol: stock.symbol,
      name: stock.name,
      exchange: stock.exchange,
      ltp: stock.ltp,
      change: stock.change,
      percentage_change: stock.percentageChange,
      volume: stock.volume,
      day_high: stock.dayHigh,
      day_low: stock.dayLow,
      last_updated: stock.lastUpdated,
    }, { onConflict: 'symbol' });
  if (error) console.warn('Failed to save stock snapshot:', error.message);
}

// ---- Service Health ----

export async function logServiceHealth(
  serviceName: string,
  status: string,
  lastSuccess: number | null,
  lastError: string | null,
  reconnectAttempts: number
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const { error } = await supabase
    .from('service_health_log')
    .insert({
      service_name: serviceName,
      status,
      last_success: lastSuccess,
      last_error: lastError,
      reconnect_attempts: reconnectAttempts,
    });
  if (error) console.warn('Failed to log service health:', error.message);
}

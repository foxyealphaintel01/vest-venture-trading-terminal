/*
# Vest Venture — Foxye India Alpha: Market Terminal Schema

1. Purpose
   This schema supports a realtime Indian stock-market monitoring terminal.
   It persists market data snapshots, option chain records, FII/DII activity,
   cached news articles, stock search results, and service health diagnostics.
   The app is single-tenant (no sign-in screen), so all policies allow
   anon + authenticated access.

2. New Tables
   - `index_quotes`: Latest quote snapshots for NIFTY 50, BANK NIFTY, SENSEX, INDIA VIX.
     Columns: id, instrument_key (unique), symbol, ltp, absolute_change,
     percentage_change, previous_close, day_high, day_low, open_price,
     source, last_updated, created_at.
   - `option_chain_snapshots`: Full option chain data per underlying + expiry.
     Columns: id, underlying, expiry, underlying_price, max_call_oi_strike,
     max_put_oi_strike, pcr, max_pain, rows_json (JSONB), fetched_at, created_at.
   - `fii_dii_data`: Daily FII/DII buy/sell/net figures.
     Columns: id, date (unique), fii_buy, fii_sell, fii_net, dii_buy, dii_sell,
     dii_net, source, created_at.
   - `news_cache`: Cached market news articles.
     Columns: id (uuid), headline, source, timestamp, category, url, summary,
     created_at.
   - `stock_snapshots`: Latest stock search results.
     Columns: id, symbol, name, exchange, ltp, change, percentage_change,
     volume, day_high, day_low, last_updated, created_at.
   - `service_health_log`: Service status diagnostics.
     Columns: id, service_name, status, last_success, last_error,
     reconnect_attempts, created_at.

3. Security
   - RLS enabled on every table.
   - All policies use `TO anon, authenticated` with `USING (true)` / `WITH CHECK (true)`
     because this is a single-tenant public-data app with no sign-in screen.
   - No user_id columns, no auth.uid() checks.

4. Indexes
   - index_quotes: unique on instrument_key.
   - option_chain_snapshots: on (underlying, expiry).
   - fii_dii_data: unique on date.
   - news_cache: on timestamp desc.
   - stock_snapshots: on symbol.
   - service_health_log: on (service_name, created_at desc).
*/

-- Index Quotes
CREATE TABLE IF NOT EXISTS index_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_key text NOT NULL,
  symbol text NOT NULL,
  ltp numeric NOT NULL DEFAULT 0,
  absolute_change numeric NOT NULL DEFAULT 0,
  percentage_change numeric NOT NULL DEFAULT 0,
  previous_close numeric NOT NULL DEFAULT 0,
  day_high numeric NOT NULL DEFAULT 0,
  day_low numeric NOT NULL DEFAULT 0,
  open_price numeric NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT 'unknown',
  last_updated bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_index_quotes_instrument
  ON index_quotes (instrument_key);

ALTER TABLE index_quotes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_index_quotes" ON index_quotes;
CREATE POLICY "anon_select_index_quotes" ON index_quotes FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_index_quotes" ON index_quotes;
CREATE POLICY "anon_insert_index_quotes" ON index_quotes FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_index_quotes" ON index_quotes;
CREATE POLICY "anon_update_index_quotes" ON index_quotes FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_index_quotes" ON index_quotes;
CREATE POLICY "anon_delete_index_quotes" ON index_quotes FOR DELETE
  TO anon, authenticated USING (true);

-- Option Chain Snapshots
CREATE TABLE IF NOT EXISTS option_chain_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  underlying text NOT NULL,
  expiry text NOT NULL,
  underlying_price numeric NOT NULL DEFAULT 0,
  max_call_oi_strike numeric,
  max_put_oi_strike numeric,
  pcr numeric,
  max_pain numeric,
  rows_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  fetched_at bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_option_chain_underlying_expiry
  ON option_chain_snapshots (underlying, expiry);

ALTER TABLE option_chain_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_option_chain" ON option_chain_snapshots;
CREATE POLICY "anon_select_option_chain" ON option_chain_snapshots FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_option_chain" ON option_chain_snapshots;
CREATE POLICY "anon_insert_option_chain" ON option_chain_snapshots FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_option_chain" ON option_chain_snapshots;
CREATE POLICY "anon_update_option_chain" ON option_chain_snapshots FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_option_chain" ON option_chain_snapshots;
CREATE POLICY "anon_delete_option_chain" ON option_chain_snapshots FOR DELETE
  TO anon, authenticated USING (true);

-- FII/DII Data
CREATE TABLE IF NOT EXISTS fii_dii_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date text NOT NULL,
  fii_buy numeric NOT NULL DEFAULT 0,
  fii_sell numeric NOT NULL DEFAULT 0,
  fii_net numeric NOT NULL DEFAULT 0,
  dii_buy numeric NOT NULL DEFAULT 0,
  dii_sell numeric NOT NULL DEFAULT 0,
  dii_net numeric NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT 'unknown',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_fii_dii_date
  ON fii_dii_data (date);

ALTER TABLE fii_dii_data ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_fii_dii" ON fii_dii_data;
CREATE POLICY "anon_select_fii_dii" ON fii_dii_data FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_fii_dii" ON fii_dii_data;
CREATE POLICY "anon_insert_fii_dii" ON fii_dii_data FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_fii_dii" ON fii_dii_data;
CREATE POLICY "anon_update_fii_dii" ON fii_dii_data FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_fii_dii" ON fii_dii_data;
CREATE POLICY "anon_delete_fii_dii" ON fii_dii_data FOR DELETE
  TO anon, authenticated USING (true);

-- News Cache
CREATE TABLE IF NOT EXISTS news_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  headline text NOT NULL,
  source text NOT NULL,
  timestamp bigint NOT NULL DEFAULT 0,
  category text NOT NULL DEFAULT 'GENERAL',
  url text,
  summary text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_news_cache_timestamp
  ON news_cache (timestamp DESC);

ALTER TABLE news_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_news" ON news_cache;
CREATE POLICY "anon_select_news" ON news_cache FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_news" ON news_cache;
CREATE POLICY "anon_insert_news" ON news_cache FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_news" ON news_cache;
CREATE POLICY "anon_update_news" ON news_cache FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_news" ON news_cache;
CREATE POLICY "anon_delete_news" ON news_cache FOR DELETE
  TO anon, authenticated USING (true);

-- Stock Snapshots
CREATE TABLE IF NOT EXISTS stock_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  name text,
  exchange text NOT NULL DEFAULT 'NSE',
  ltp numeric NOT NULL DEFAULT 0,
  change numeric NOT NULL DEFAULT 0,
  percentage_change numeric NOT NULL DEFAULT 0,
  volume numeric NOT NULL DEFAULT 0,
  day_high numeric NOT NULL DEFAULT 0,
  day_low numeric NOT NULL DEFAULT 0,
  last_updated bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_snapshots_symbol
  ON stock_snapshots (symbol);

ALTER TABLE stock_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_stock_snapshots" ON stock_snapshots;
CREATE POLICY "anon_select_stock_snapshots" ON stock_snapshots FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_stock_snapshots" ON stock_snapshots;
CREATE POLICY "anon_insert_stock_snapshots" ON stock_snapshots FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_stock_snapshots" ON stock_snapshots;
CREATE POLICY "anon_update_stock_snapshots" ON stock_snapshots FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_stock_snapshots" ON stock_snapshots;
CREATE POLICY "anon_delete_stock_snapshots" ON stock_snapshots FOR DELETE
  TO anon, authenticated USING (true);

-- Service Health Log
CREATE TABLE IF NOT EXISTS service_health_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name text NOT NULL,
  status text NOT NULL,
  last_success bigint,
  last_error text,
  reconnect_attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_health_name_created
  ON service_health_log (service_name, created_at DESC);

ALTER TABLE service_health_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_service_health" ON service_health_log;
CREATE POLICY "anon_select_service_health" ON service_health_log FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_service_health" ON service_health_log;
CREATE POLICY "anon_insert_service_health" ON service_health_log FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_service_health" ON service_health_log;
CREATE POLICY "anon_update_service_health" ON service_health_log FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_service_health" ON service_health_log;
CREATE POLICY "anon_delete_service_health" ON service_health_log FOR DELETE
  TO anon, authenticated USING (true);
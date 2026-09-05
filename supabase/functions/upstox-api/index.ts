import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const UPSTOX_API_BASE = "https://api.upstox.com/v2";
const WORLD_INDICES = [
  { id: "DJI", name: "Dow Jones", country: "US", symbol: "%5EDJI" },
  { id: "SP500", name: "S&P 500", country: "US", symbol: "%5EGSPC" },
  { id: "NASDAQ", name: "Nasdaq", country: "US", symbol: "%5EIXIC" },
  { id: "RUSSELL", name: "Small Cap 2000", country: "US", symbol: "%5ERUT" },
  { id: "VIX", name: "S&P 500 VIX", country: "US", symbol: "%5EVIX" },
  { id: "TSX", name: "S&P/TSX", country: "CA", symbol: "%5EGSPTSE" },
  { id: "FTSE", name: "FTSE 100", country: "GB", symbol: "%5EFTSE" },
  { id: "DAX", name: "DAX", country: "DE", symbol: "%5EGDAXI" },
  { id: "NIKKEI", name: "Nikkei 225", country: "JP", symbol: "%5EN225" },
  { id: "HANGSENG", name: "Hang Seng", country: "HK", symbol: "%5EHSI" },
];

function getAccessToken(): string {
  const token = Deno.env.get("UPSTOX_ANALYTICS_TOKEN") || Deno.env.get("UPSTOX_ACCESS_TOKEN");
  if (!token) throw new Error("UPSTOX ACCESS TOKEN NOT CONFIGURED");
  return token;
}

function upstoxHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "Authorization": `Bearer ${getAccessToken()}`,
  };
}

async function upstoxFetch(path: string): Promise<any> {
  const url = `${UPSTOX_API_BASE}${path}`;
  const res = await fetch(url, { headers: upstoxHeaders() });
  const body = await res.json();

  if (!res.ok) {
    const msg = body?.errors?.[0]?.errorCode
      ? `${body.errors[0].errorCode}: ${body.errors[0].message}`
      : body?.message || `UPSTOX API ERROR (HTTP ${res.status})`;
    throw new Error(msg);
  }

  if (body.status === "error") {
    const msg = body?.errors?.[0]?.message || "UPSTOX API RETURNED ERROR";
    throw new Error(msg);
  }

  return body.data;
}

// ---- Normalizers ----

function normalizeQuote(instrumentKey: string, raw: any) {
  const symbolMap: Record<string, string> = {
    "NSE_INDEX|Nifty 50": "NIFTY 50",
    "NSE_INDEX|Nifty Bank": "BANK NIFTY",
    "BSE_INDEX|SENSEX": "SENSEX",
    "NSE_INDEX|India VIX": "INDIA VIX",
  };

  const ohlc = raw.ohlc || {};
  const previousClose = ohlc.close ?? raw.close_price ?? 0;
  const ltp = raw.last_price ?? 0;
  const absoluteChange = raw.net_change ?? (previousClose > 0 ? ltp - previousClose : 0);
  const percentageChange = previousClose > 0 ? (absoluteChange / previousClose) * 100 : 0;

  return {
    symbol: symbolMap[instrumentKey] ?? instrumentKey,
    instrumentKey,
    ltp,
    absoluteChange,
    percentageChange,
    previousClose,
    dayHigh: ohlc.high ?? ltp,
    dayLow: ohlc.low ?? ltp,
    openPrice: ohlc.open ?? ltp,
    lastUpdated: Date.now(),
    source: "upstox" as const,
  };
}

function lookupQuote(data: any, key: string): any | null {
  if (data[key]) return data[key];
  const colonKey = key.replace("|", ":");
  if (data[colonKey]) return data[colonKey];
  const pipeKey = key.replace(":", "|");
  if (data[pipeKey]) return data[pipeKey];
  return null;
}

function normalizeOptionContract(raw: any, strike: number, expiry: string, forcedType: string) {
  const md = raw.market_data || {};
  const gk = raw.option_greeks || {};
  return {
    instrument_key: raw.instrument_key || "",
    strike_price: strike,
    expiry: expiry,
    option_type: forcedType,
    last_price: md.ltp ?? 0,
    change: (md.ltp ?? 0) - (md.close_price ?? 0),
    bid_price: md.bid_price ?? 0,
    ask_price: md.ask_price ?? 0,
    volume: md.volume ?? 0,
    oi: md.oi ?? 0,
    oi_change: md.oi && md.prev_oi ? md.oi - md.prev_oi : 0,
    iv: gk.iv ?? 0,
    greeks: {
      delta: gk.delta ?? 0,
      gamma: gk.gamma ?? 0,
      theta: gk.theta ?? 0,
      vega: gk.vega ?? 0,
    },
  };
}

function flattenOptionChain(data: any): any[] {
  const contracts: any[] = [];

  if (!Array.isArray(data)) return contracts;

  for (const entry of data) {
    const strike = entry.strike_price ?? 0;
    const expiry = entry.expiry ?? "";
    const callOpts = entry.call_options;
    const putOpts = entry.put_options;

    if (callOpts && typeof callOpts === "object" && !Array.isArray(callOpts)) {
      contracts.push(normalizeOptionContract(callOpts, strike, expiry, "CE"));
    } else if (Array.isArray(callOpts)) {
      for (const c of callOpts) {
        contracts.push(normalizeOptionContract(c, strike, expiry, "CE"));
      }
    }

    if (putOpts && typeof putOpts === "object" && !Array.isArray(putOpts)) {
      contracts.push(normalizeOptionContract(putOpts, strike, expiry, "PE"));
    } else if (Array.isArray(putOpts)) {
      for (const p of putOpts) {
        contracts.push(normalizeOptionContract(p, strike, expiry, "PE"));
      }
    }
  }

  return contracts;
}

// ---- Route Handlers ----

async function handleQuotes(req: Request, url: URL): Promise<Response> {
  const keysParam = url.searchParams.get("keys");
  let keys: string[];

  if (keysParam) {
    keys = keysParam.split(",");
  } else if (req.method === "POST") {
    const body = await req.json();
    keys = body.keys;
  } else {
    keys = [
      "NSE_INDEX|Nifty 50",
      "NSE_INDEX|Nifty Bank",
      "BSE_INDEX|SENSEX",
      "NSE_INDEX|India VIX",
    ];
  }

  const instrumentKey = keys.join(",");
  const data = await upstoxFetch(
    `/market-quote/quotes?instrument_key=${encodeURIComponent(instrumentKey)}`
  );

  const quotes = keys.map((k) => {
    const raw = lookupQuote(data, k);
    if (!raw) return null;
    return normalizeQuote(k, raw);
  }).filter(Boolean);

  return jsonResponse({ quotes });
}

async function handleOptionChain(req: Request, url: URL): Promise<Response> {
  const underlying = url.searchParams.get("underlying") || "NSE_INDEX|Nifty 50";
  const expiry = url.searchParams.get("expiry") || "current_month";

  const data = await upstoxFetch(
    `/option/chain?instrument_key=${encodeURIComponent(underlying)}&expiry_date=${encodeURIComponent(expiry)}`
  );

  // Flatten paired call_options/put_options into a flat list of contracts
  const contracts = flattenOptionChain(data);

  // Get underlying price from the chain data or fetch separately
  let underlyingPrice = 0;
  if (Array.isArray(data) && data.length > 0) {
    const first = data[0];
    if (first?.underlying_spot_price) {
      underlyingPrice = first.underlying_spot_price;
    } else if (first?.underlying_price) {
      underlyingPrice = first.underlying_price;
    }
  }
  if (underlyingPrice === 0) {
    try {
      const quoteData = await upstoxFetch(
        `/market-quote/quotes?instrument_key=${encodeURIComponent(underlying)}`
      );
      const raw = lookupQuote(quoteData, underlying);
      if (raw) underlyingPrice = raw.last_price ?? 0;
    } catch { /* ignore */ }
  }

  // Determine the expiry from the first contract
  const actualExpiry = contracts.length > 0 ? contracts[0].expiry : expiry;

  return jsonResponse({
    underlyingPrice,
    expiry: actualExpiry,
    contracts,
  });
}

async function handleWorldIndices(): Promise<Response> {
  const indices = await Promise.all(WORLD_INDICES.map(async (index) => {
    try {
      const response = await fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/${index.symbol}?range=3y&interval=1d`,
        { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" } }
      );
      if (!response.ok) return { ...index, last: 0, high: 0, low: 0, change: 0, changePercent: 0, performance: null };
      const body = await response.json();
      const result = body?.chart?.result?.[0];
      const meta = result?.meta;
      const closes: number[] = (result?.indicators?.quote?.[0]?.close || []).filter((value: unknown): value is number => typeof value === "number");
      const last = meta?.regularMarketPrice ?? closes.at(-1) ?? 0;
      const previous = meta?.previousClose ?? closes.at(-2) ?? last;
      const change = last - previous;
      const performance = (days: number): number | null => {
        if (closes.length <= days) return null;
        const base = closes[closes.length - 1 - days];
        return base ? ((last - base) / base) * 100 : null;
      };
      return {
        ...index,
        last,
        high: meta?.regularMarketDayHigh ?? 0,
        low: meta?.regularMarketDayLow ?? 0,
        change,
        changePercent: previous ? (change / previous) * 100 : 0,
        performance: { week: performance(5), month: performance(21), ytd: performance(252), year: performance(252), threeYear: performance(756) },
        fetchedAt: Date.now(),
      };
    } catch {
      return { ...index, last: 0, high: 0, low: 0, change: 0, changePercent: 0, performance: null };
    }
  }));
  return jsonResponse({ indices });
}

async function handleMarketStatus(url: URL): Promise<Response> {
  const exchange = url.searchParams.get("exchange") || "NSE";

  try {
    const data = await upstoxFetch(`/market/status/${exchange}`);

    const statusMap: Record<string, string> = {
      "NORMAL_OPEN": "MARKET OPEN",
      "PRE_OPEN": "PRE-MARKET",
      "PRE_CLOSE": "POST-MARKET",
      "CLOSE": "MARKET CLOSED",
      "POST_CLOSE": "MARKET CLOSED",
    };

    const session = statusMap[data?.status] || "MARKET CLOSED";

    return jsonResponse({
      status: {
        session,
        isOpen: session === "MARKET OPEN",
        currentTimeIST: new Date().toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }),
        nextEvent: data?.status || "",
      },
    });
  } catch (e) {
    // Fall back to time-based detection
    return jsonResponse({
      status: {
        session: "MARKET CLOSED",
        isOpen: false,
        currentTimeIST: new Date().toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }),
        nextEvent: "Unable to fetch from API",
      },
    });
  }
}

async function handleSearch(url: URL): Promise<Response> {
  const query = url.searchParams.get("q") || "";
  if (!query.trim()) return jsonResponse({ results: [] });

  // Upstox doesn't have a direct search endpoint, but we can use the instrument master
  // For now, we'll try to get a quote for common stock keys
  // Map common stock names to instrument keys
  const stockMap: Record<string, string> = {
    "RELIANCE": "NSE_EQ|INE002A01018",
    "TCS": "NSE_EQ|INE467A01029",
    "INFY": "NSE_EQ|INE009A01021",
    "HDFCBANK": "NSE_EQ|INE040A01034",
    "ICICIBANK": "NSE_EQ|INE090A01021",
    "SBIN": "NSE_EQ|INE062A01020",
    "ITC": "NSE_EQ|INE154A01025",
    "BHARTIARTL": "NSE_EQ|INE397D01024",
    "WIPRO": "NSE_EQ|INE075A01022",
    "LT": "NSE_EQ|INE018A01030",
    "HINDUNILVR": "NSE_EQ|INE030A01027",
    "KOTAKBANK": "NSE_EQ|INE237A01028",
    "AXISBANK": "NSE_EQ|INE238A01034",
    "MARUTI": "NSE_EQ|INE585A01010",
    "ASIANPAINT": "NSE_EQ|INE021A01026",
    "BAJFINANCE": "NSE_EQ|INE296A01040",
    "HCLTECH": "NSE_EQ|INE860A01027",
    "SUNPHARMA": "NSE_EQ|INE044A01037",
    "TATAMOTORS": "NSE_EQ|INE015A01026",
    "TATASTEEL": "NSE_EQ|INE081A01024",
    "ULTRACEMCO": "NSE_EQ|INE112A01028",
    "NESTLEIND": "NSE_EQ|INE215A01028",
    "NTPC": "NSE_EQ|INE123A01023",
    "ONGC": "NSE_EQ|INE113A01031",
    "POWERGRID": "NSE_EQ|INE752E01010",
  };

  const upperQuery = query.toUpperCase().trim();
  const instrumentKey = stockMap[upperQuery];

  if (!instrumentKey) {
    // Try partial match
    const matches = Object.entries(stockMap)
      .filter(([sym]) => sym.includes(upperQuery))
      .slice(0, 10);

    if (matches.length === 0) return jsonResponse({ results: [] });

    const results = [];
    for (const [sym, key] of matches) {
      try {
        const data = await upstoxFetch(
          `/market-quote/quotes?instrument_key=${encodeURIComponent(key)}`
        );
        const raw = data[key];
        if (raw) {
          const ohlc = raw.ohlc || {};
          const ltp = raw.last_price ?? 0;
          const prevClose = ohlc.close ?? 0;
          const change = ltp - prevClose;
          const pctChange = prevClose > 0 ? (change / prevClose) * 100 : 0;
          results.push({
            symbol: sym,
            name: sym,
            exchange: "NSE",
            ltp,
            change,
            percentageChange: pctChange,
            volume: raw.volume ?? 0,
            dayHigh: ohlc.high ?? ltp,
            dayLow: ohlc.low ?? ltp,
            lastUpdated: Date.now(),
          });
        }
      } catch { /* ignore individual failures */ }
    }
    return jsonResponse({ results });
  }

  try {
    const data = await upstoxFetch(
      `/market-quote/quotes?instrument_key=${encodeURIComponent(instrumentKey)}`
    );
    const raw = data[instrumentKey];
    if (!raw) return jsonResponse({ results: [] });

    const ohlc = raw.ohlc || {};
    const ltp = raw.last_price ?? 0;
    const prevClose = ohlc.close ?? 0;
    const change = ltp - prevClose;
    const pctChange = prevClose > 0 ? (change / prevClose) * 100 : 0;

    return jsonResponse({
      results: [{
        symbol: upperQuery,
        name: upperQuery,
        exchange: "NSE",
        ltp,
        change,
        percentageChange: pctChange,
        volume: raw.volume ?? 0,
        dayHigh: ohlc.high ?? ltp,
        dayLow: ohlc.low ?? ltp,
        lastUpdated: Date.now(),
      }],
    });
  } catch (e) {
    return jsonResponse({ results: [], error: e instanceof Error ? e.message : "SEARCH FAILED" });
  }
}

// ---- Helpers ----

async function handleDebug(url: URL): Promise<Response> {
  const token = getAccessToken();
  const headers = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "Authorization": `Bearer ${token}`,
  };

  const key = url.searchParams.get("key") || "NSE_INDEX|Nifty 50";
  const endpoint = url.searchParams.get("endpoint") || "quotes";

  let upstoxUrl = "";
  if (endpoint === "quotes") {
    upstoxUrl = `${UPSTOX_API_BASE}/market-quote/quotes?instrument_key=${encodeURIComponent(key)}`;
  } else if (endpoint === "optionchain") {
    const expiry = url.searchParams.get("expiry") || "current_week";
    upstoxUrl = `${UPSTOX_API_BASE}/option/chain?instrument_key=${encodeURIComponent(key)}&expiry_date=${encodeURIComponent(expiry)}`;
  } else if (endpoint === "marketstatus") {
    upstoxUrl = `${UPSTOX_API_BASE}/market/status/NSE`;
  }

  const res = await fetch(upstoxUrl, { headers });
  const rawText = await res.text();
  let rawBody: any = rawText;
  try { rawBody = JSON.parse(rawText); } catch { /* keep text */ }

  return jsonResponse({
    debug: {
      upstoxUrl,
      httpStatus: res.status,
      tokenLength: token.length,
      tokenPrefix: token.substring(0, 10) + "...",
      rawBody,
    },
  });
}

function jsonResponse(data: any, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function errorResponse(message: string, status = 500): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ---- Main Handler ----

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.replace("/upstox-api", "");

    switch (path) {
      case "/quotes":
        return await handleQuotes(req, url);
      case "/quote":
        return await handleQuotes(req, url);
      case "/optionchain":
        return await handleOptionChain(req, url);
      case "/market-status":
        return await handleMarketStatus(url);
      case "/world-indices":
        return await handleWorldIndices();
      case "/search":
        return await handleSearch(url);
      case "/health":
        return jsonResponse({ status: "ok", configured: !!getAccessToken() });
      case "/debug":
        return await handleDebug(url);
      default:
        // Default to quotes
        return await handleQuotes(req, url);
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "UNKNOWN ERROR";
    if (msg.includes("NOT CONFIGURED") || msg.includes("ACCESS TOKEN")) {
      return errorResponse("UPSTOX AUTHENTICATION REQUIRED", 401);
    }
    return errorResponse(msg, 500);
  }
});

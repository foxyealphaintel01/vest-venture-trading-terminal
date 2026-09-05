import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const TELEGRAM_API_BASE = "https://api.telegram.org";
const UPSTOX_API_BASE = "https://api.upstox.com/v2";

type TelegramMessage = {
  message_id: number;
  date: number;
  text?: string;
  caption?: string;
  chat?: { id?: number | string };
};

type QuoteSnapshot = {
  symbol: string;
  ltp: number;
  change: number;
  percentageChange: number;
  previousClose: number;
  open: number;
  high: number;
  low: number;
};

const INSTRUMENTS: Record<string, { label: string; key: string }> = {
  NIFTY: { label: "NIFTY 50", key: "NSE_INDEX|Nifty 50" },
  "NIFTY50": { label: "NIFTY 50", key: "NSE_INDEX|Nifty 50" },
  BANKNIFTY: { label: "BANK NIFTY", key: "NSE_INDEX|Nifty Bank" },
  "BANK NIFTY": { label: "BANK NIFTY", key: "NSE_INDEX|Nifty Bank" },
  SENSEX: { label: "SENSEX", key: "BSE_INDEX|SENSEX" },
  VIX: { label: "INDIA VIX", key: "NSE_INDEX|India VIX" },
  "INDIA VIX": { label: "INDIA VIX", key: "NSE_INDEX|India VIX" },
  RELIANCE: { label: "RELIANCE", key: "NSE_EQ|INE002A01018" },
  TCS: { label: "TCS", key: "NSE_EQ|INE467A01029" },
  INFY: { label: "INFY", key: "NSE_EQ|INE009A01021" },
  HDFCBANK: { label: "HDFC BANK", key: "NSE_EQ|INE040A01034" },
  ICICIBANK: { label: "ICICI BANK", key: "NSE_EQ|INE090A01021" },
  SBIN: { label: "SBI", key: "NSE_EQ|INE062A01020" },
  ITC: { label: "ITC", key: "NSE_EQ|INE154A01025" },
  TATAMOTORS: { label: "TATA MOTORS", key: "NSE_EQ|INE015A01026" },
  BHARTIARTL: { label: "BHARTI AIRTEL", key: "NSE_EQ|INE397D01024" },
};

function getBotToken(): string {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) throw new Error("TELEGRAM BOT TOKEN NOT CONFIGURED");
  return token;
}

function getChatId(): string {
  const chatId = Deno.env.get("TELEGRAM_CHAT_ID");
  if (!chatId) throw new Error("TELEGRAM CHAT ID NOT CONFIGURED");
  return chatId;
}

function getSupabaseAdmin() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("SUPABASE SERVICE ROLE NOT CONFIGURED");
  return createClient(url, key, { auth: { persistSession: false } });
}

function getUpstoxToken(): string {
  const token = Deno.env.get("UPSTOX_ANALYTICS_TOKEN") || Deno.env.get("UPSTOX_ACCESS_TOKEN");
  if (!token) throw new Error("UPSTOX TOKEN NOT CONFIGURED");
  return token;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function errorResponse(message: string, status = 500): Response {
  return jsonResponse({ error: message }, status);
}

async function telegramRequest(method: string, body: Record<string, unknown>): Promise<any> {
  const response = await fetch(`${TELEGRAM_API_BASE}/bot${getBotToken()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new Error(result.description || `TELEGRAM ${method} FAILED`);
  }
  return result.result;
}

async function upstoxFetch(path: string): Promise<any> {
  const response = await fetch(`${UPSTOX_API_BASE}${path}`, {
    headers: {
      "Accept": "application/json",
      "Authorization": `Bearer ${getUpstoxToken()}`,
    },
  });
  const body = await response.json();
  if (!response.ok || body.status === "error") {
    throw new Error(body?.errors?.[0]?.message || body?.message || "UPSTOX REQUEST FAILED");
  }
  return body.data;
}

function lookupQuote(data: any, key: string): any | null {
  return data[key] || data[key.replace("|", ":")] || data[key.replace(":", "|")] || null;
}

async function getQuote(instrument: { label: string; key: string }): Promise<QuoteSnapshot> {
  const data = await upstoxFetch(`/market-quote/quotes?instrument_key=${encodeURIComponent(instrument.key)}`);
  const raw = lookupQuote(data, instrument.key);
  if (!raw) throw new Error(`NO DATA FOR ${instrument.label}`);
  const ohlc = raw.ohlc || {};
  const previousClose = ohlc.close ?? raw.close_price ?? 0;
  const ltp = raw.last_price ?? 0;
  const change = raw.net_change ?? (ltp - previousClose);
  return {
    symbol: instrument.label,
    ltp,
    change,
    percentageChange: previousClose > 0 ? (change / previousClose) * 100 : 0,
    previousClose,
    open: ohlc.open ?? ltp,
    high: ohlc.high ?? ltp,
    low: ohlc.low ?? ltp,
  };
}

function findInstrument(input: string): { label: string; key: string } | null {
  const normalized = input.trim().toUpperCase();
  return INSTRUMENTS[normalized] || null;
}

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value);
}

function formatSigned(value: number): string {
  return `${value >= 0 ? "+" : ""}${formatPrice(value)}`;
}

function trendLabel(quote: QuoteSnapshot): string {
  if (quote.ltp > quote.open) return "BULLISH - price above open";
  if (quote.ltp < quote.open) return "BEARISH - price below open";
  return "FLAT - price near open";
}

function scanMessage(quote: QuoteSnapshot): string {
  const direction = quote.change >= 0 ? "LONG BIAS" : "SHORT BIAS";
  const score = quote.change === 0 ? 50 : quote.change > 0 ? 60 : 40;
  return [
    `SCAN REPORT - ${quote.symbol}`,
    `Price: ${formatPrice(quote.ltp)}`,
    "",
    "Indian Market Data:",
    `- Change: ${formatSigned(quote.change)} (${quote.percentageChange.toFixed(2)}%)`,
    `- Open: ${formatPrice(quote.open)}`,
    `- Day High: ${formatPrice(quote.high)}`,
    `- Day Low: ${formatPrice(quote.low)}`,
    `- Trend: ${trendLabel(quote)}`,
    "",
    `LONG Score: ${score}/100`,
    `SHORT Score: ${100 - score}/100`,
    `Bias: ${direction}`,
    "",
    "For education only. Do your own research before trading.",
  ].join("\n");
}

function optionKeyboard(symbol: string): Record<string, unknown> {
  return {
    inline_keyboard: [
      [
        { text: "Current Weekly", callback_data: `oc|${symbol}|current_week` },
        { text: "Next Weekly", callback_data: `oc|${symbol}|next_week` },
      ],
      [{ text: "Current Monthly", callback_data: `oc|${symbol}|current_month` }],
    ],
  };
}

function optionSymbolName(symbol: string): string {
  return symbol === "BANKNIFTY" ? "BANK NIFTY" : symbol;
}

async function optionChainMessage(symbol: string, expiry: string): Promise<string> {
  const instrument = findInstrument(symbol);
  if (!instrument || !["NIFTY", "NIFTY50", "BANKNIFTY", "BANK NIFTY", "SENSEX"].includes(symbol)) {
    throw new Error("Use NIFTY, BANKNIFTY, or SENSEX for option chain");
  }
  const data = await upstoxFetch(
    `/option/chain?instrument_key=${encodeURIComponent(instrument.key)}&expiry_date=${encodeURIComponent(expiry)}`
  );
  if (!Array.isArray(data) || data.length === 0) {
    return `OPTION CHAIN - ${optionSymbolName(symbol)}\nNo contracts available for ${expiry}. Try Current Monthly.`;
  }

  const spot = data[0]?.underlying_spot_price ?? 0;
  const rows = data
    .map((entry: any) => ({
      strike: entry.strike_price ?? 0,
      call: entry.call_options?.market_data?.ltp ?? 0,
      put: entry.put_options?.market_data?.ltp ?? 0,
      callOi: entry.call_options?.market_data?.oi ?? 0,
      putOi: entry.put_options?.market_data?.oi ?? 0,
    }))
    .sort((a: { strike: number }, b: { strike: number }) => Math.abs(a.strike - spot) - Math.abs(b.strike - spot))
    .slice(0, 9)
    .sort((a: { strike: number }, b: { strike: number }) => a.strike - b.strike);

  const lines = [
    `OPTION CHAIN - ${optionSymbolName(symbol)}`,
    `Expiry: ${expiry}`,
    `Spot: ${formatPrice(spot)}`,
    "",
    "Strike       Call LTP     Put LTP       Call OI       Put OI",
  ];
  for (const row of rows) {
    lines.push(`${String(row.strike).padEnd(12)} ${String(formatPrice(row.call)).padEnd(12)} ${String(formatPrice(row.put)).padEnd(12)} ${String(formatPrice(row.callOi)).padEnd(13)} ${formatPrice(row.putOi)}`);
  }
  lines.push("", "Use /optionchain to choose another expiry.");
  return lines.join("\n");
}

function categorizeMessage(text: string): string {
  const upper = text.toUpperCase();
  if (upper.includes("NIFTY") || upper.includes("BANKNIFTY") || upper.includes("SENSEX") || upper.includes("INDEX") || upper.includes("STOCK")) return "MARKETS";
  if (upper.includes("RBI") || upper.includes("GDP") || upper.includes("INFLATION") || upper.includes("RATE") || upper.includes("ECONOM")) return "ECONOMY";
  if (upper.includes("EARNINGS") || upper.includes("QUARTER") || upper.includes("RESULT") || upper.includes("CORP")) return "CORPORATE";
  if (upper.includes("GLOBAL") || upper.includes("US ") || upper.includes("FED") || upper.includes("CHINA") || upper.includes("OIL")) return "GLOBAL";
  return "DEFAULT";
}

function extractHeadline(text: string): string {
  const first = text.split("\n").find((line) => line.trim())?.trim() || text.trim();
  return first.length > 120 ? `${first.substring(0, 117)}...` : first;
}

function extractSummary(text: string): string | undefined {
  const lines = text.split("\n").filter((line) => line.trim());
  if (lines.length <= 1) return undefined;
  const summary = lines.slice(1).join(" ").trim();
  return summary.length > 200 ? `${summary.substring(0, 197)}...` : summary;
}

async function cacheMessage(message: TelegramMessage): Promise<void> {
  const text = message.text || message.caption || "";
  if (!text.trim() || text.startsWith("/")) return;
  const { error } = await getSupabaseAdmin().from("news_cache").insert({
    headline: extractHeadline(text),
    source: "TELEGRAM",
    timestamp: message.date * 1000,
    category: categorizeMessage(text),
    summary: extractSummary(text) || null,
  });
  if (error) throw new Error(`NEWS CACHE FAILED: ${error.message}`);
}

async function handleCommand(message: TelegramMessage): Promise<void> {
  const chatId = String(message.chat?.id ?? "");
  if (chatId !== getChatId()) return;
  const text = (message.text || "").trim();
  const [command, ...args] = text.split(/\s+/);
  const normalized = command.toLowerCase().split("@")[0];

  if (normalized === "/start" || normalized === "/help") {
    await telegramRequest("sendMessage", {
      chat_id: chatId,
      text: [
        "SAFU AI - Indian Market Terminal",
        "",
        "/scan NIFTY - live index or stock report",
        "/optionchain - choose NIFTY, BANKNIFTY, or SENSEX",
        "/help - show commands",
        "",
        "Supported: NIFTY, BANKNIFTY, SENSEX, VIX, RELIANCE, TCS, INFY, HDFCBANK, ICICIBANK, SBIN, ITC, TATAMOTORS, BHARTIARTL",
      ].join("\n"),
      reply_markup: {
        keyboard: [[{ text: "/scan NIFTY" }, { text: "/scan BANKNIFTY" }], [{ text: "/optionchain" }, { text: "/help" }]],
        resize_keyboard: true,
      },
    });
    return;
  }

  if (normalized === "/scan") {
    const instrument = findInstrument(args.join(" "));
    if (!instrument) {
      await telegramRequest("sendMessage", { chat_id: chatId, text: "Usage: /scan NIFTY\nTry NIFTY, BANKNIFTY, SENSEX, or a supported NSE stock." });
      return;
    }
    try {
      const quote = await getQuote(instrument);
      await telegramRequest("sendMessage", { chat_id: chatId, text: scanMessage(quote) });
    } catch (error) {
      await telegramRequest("sendMessage", { chat_id: chatId, text: `SCAN FAILED\n${error instanceof Error ? error.message : "Market data unavailable"}` });
    }
    return;
  }

  if (normalized === "/optionchain") {
    const symbol = (args[0] || "NIFTY").toUpperCase();
    if (!findInstrument(symbol) || !["NIFTY", "NIFTY50", "BANKNIFTY", "SENSEX"].includes(symbol)) {
      await telegramRequest("sendMessage", { chat_id: chatId, text: "Usage: /optionchain NIFTY\nSupported: NIFTY, BANKNIFTY, SENSEX" });
      return;
    }
    await telegramRequest("sendMessage", {
      chat_id: chatId,
      text: `Choose expiry for ${optionSymbolName(symbol)}:`,
      reply_markup: optionKeyboard(symbol),
    });
    return;
  }

  if (text.startsWith("/")) {
    await telegramRequest("sendMessage", { chat_id: chatId, text: "Unknown command. Try /help" });
  }
}

async function handleCallback(callback: any): Promise<void> {
  const chatId = String(callback.message?.chat?.id ?? "");
  if (chatId !== getChatId()) return;
  const [prefix, symbol, expiry] = String(callback.data || "").split("|");
  if (prefix !== "oc" || !symbol || !expiry) return;
  await telegramRequest("answerCallbackQuery", { callback_query_id: callback.id, text: "Loading option chain" });
  try {
    const text = await optionChainMessage(symbol, expiry);
    await telegramRequest("editMessageText", {
      chat_id: chatId,
      message_id: callback.message.message_id,
      text,
      reply_markup: optionKeyboard(symbol),
    });
  } catch (error) {
    await telegramRequest("sendMessage", { chat_id: chatId, text: `OPTION CHAIN FAILED\n${error instanceof Error ? error.message : "Data unavailable"}` });
  }
}

async function handleWebhook(update: any): Promise<void> {
  if (update.callback_query) {
    await handleCallback(update.callback_query);
    return;
  }
  const message: TelegramMessage | undefined = update.message || update.channel_post;
  if (!message) return;
  await cacheMessage(message);
  if (message.text?.startsWith("/")) await handleCommand(message);
}

async function fetchNews(limit: number): Promise<any[]> {
  const cached = await getSupabaseAdmin().from("news_cache").select("*").order("timestamp", { ascending: false }).limit(limit);
  if (!cached.error && cached.data?.length) {
    return cached.data.map((row: any) => ({
      id: row.id,
      headline: row.headline,
      source: row.source,
      timestamp: Number(row.timestamp),
      category: row.category,
      url: row.url ?? undefined,
      summary: row.summary ?? undefined,
    }));
  }

  const chatId = getChatId();
  const chatResponse = await telegramRequest("getChat", { chat_id: chatId });
  const updatesResponse = await telegramRequest("getUpdates", { limit: Math.min(limit * 2, 100), offset: -Math.min(limit * 2, 100) });
  const items: any[] = [];
  for (const update of updatesResponse) {
    const message: TelegramMessage | undefined = update.message || update.channel_post;
    const text = message?.text || message?.caption || "";
    if (!message || !text.trim() || text.startsWith("/")) continue;
    items.push({
      id: `tg-${message.message_id}`,
      headline: extractHeadline(text),
      source: "TELEGRAM",
      timestamp: message.date * 1000,
      category: categorizeMessage(text),
      summary: extractSummary(text),
    });
  }
  return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, limit).map((item) => ({ ...item, chatInfo: chatResponse }));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const path = url.pathname.replace("/telegram-news", "");

    if (path === "/health") return jsonResponse({ status: "ok", configured: !!getBotToken() && !!getChatId() });

    if (path === "/setup") {
      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      if (!supabaseUrl) throw new Error("SUPABASE URL NOT CONFIGURED");
      const webhookUrl = `${supabaseUrl}/functions/v1/telegram-news/webhook`;
      const result = await telegramRequest("setWebhook", { url: webhookUrl, allowed_updates: ["message", "channel_post", "callback_query"] });
      return jsonResponse({ configured: result, webhookUrl });
    }

    if (path === "/webhook" && req.method === "POST") {
      const update = await req.json();
      await handleWebhook(update);
      return jsonResponse({ ok: true });
    }

    const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") || "30", 10), 1), 50);
    const news = await fetchNews(limit);
    return jsonResponse({ news });
  } catch (error) {
    const message = error instanceof Error ? error.message : "UNKNOWN ERROR";
    return errorResponse(message, message.includes("NOT CONFIGURED") ? 401 : 500);
  }
});

/*
  Telegram News Edge Function
  Fetches recent messages from a Telegram channel via the Bot API
  and returns them as market news items.
*/

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const TELEGRAM_API_BASE = "https://api.telegram.org";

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

interface TelegramMessage {
  message_id: number;
  date: number;
  text?: string;
  caption?: string;
  entities?: any[];
  media?: any;
}

function categorizeMessage(text: string): string {
  const upper = text.toUpperCase();
  if (upper.includes("NIFTY") || upper.includes("BANKNIFTY") || upper.includes("SENSEX") || upper.includes("INDEX") || upper.includes("STOCK")) {
    return "MARKETS";
  }
  if (upper.includes("RBI") || upper.includes("GDP") || upper.includes("INFLATION") || upper.includes("RATE") || upper.includes("ECONOM")) {
    return "ECONOMY";
  }
  if (upper.includes("EARNINGS") || upper.includes("QUARTER") || upper.includes("RESULT") || upper.includes("CORP")) {
    return "CORPORATE";
  }
  if (upper.includes("GLOBAL") || upper.includes("US ") || upper.includes("FED") || upper.includes("CHINA") || upper.includes("OIL")) {
    return "GLOBAL";
  }
  if (upper.includes("CRYPTO") || upper.includes("BITCOIN") || upper.includes("ETHEREUM")) {
    return "CRYPTO";
  }
  return "DEFAULT";
}

function extractHeadline(text: string): string {
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length === 0) return text.trim();
  const firstLine = lines[0].trim();
  if (firstLine.length > 120) return firstLine.substring(0, 117) + "...";
  return firstLine;
}

function extractSummary(text: string): string | undefined {
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length <= 1) return undefined;
  const summary = lines.slice(1).join(" ").trim();
  if (summary.length > 200) return summary.substring(0, 197) + "...";
  return summary;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.replace("/telegram-news", "");
    const limit = parseInt(url.searchParams.get("limit") || "30", 10);

    if (path === "/health") {
      return jsonResponse({
        status: "ok",
        configured: !!getBotToken() && !!getChatId(),
      });
    }

    const botToken = getBotToken();
    const chatId = getChatId();

    // Fetch recent messages from the configured chat/channel
    const fetchUrl = `${TELEGRAM_API_BASE}/bot${botToken}/getChat?chat_id=${encodeURIComponent(chatId)}`;
    const chatRes = await fetch(fetchUrl);
    const chatBody = await chatRes.json();

    if (!chatRes.ok || !chatBody.ok) {
      throw new Error(chatBody.description || "TELEGRAM CHAT ACCESS FAILED");
    }

    // Get recent updates/messages
    // Use getUpdates as a fallback if the chat is a channel
    const updatesUrl = `${TELEGRAM_API_BASE}/bot${botToken}/getUpdates?limit=${Math.min(limit * 2, 100)}&offset=-${Math.min(limit * 2, 100)}`;
    const updatesRes = await fetch(updatesUrl);
    const updatesBody = await updatesRes.json();

    if (!updatesRes.ok || !updatesBody.ok) {
      throw new Error(updatesBody.description || "TELEGRAM UPDATES FETCH FAILED");
    }

    const updates = updatesBody.result || [];
    const seenIds = new Set<string>();
    const newsItems: any[] = [];

    for (const update of updates) {
      const msg: TelegramMessage | undefined = update.message || update.channel_post;
      if (!msg) continue;

      const text = msg.text || msg.caption || "";
      if (!text.trim()) continue;

      const id = `tg-${msg.message_id}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);

      const headline = extractHeadline(text);
      const summary = extractSummary(text);
      const category = categorizeMessage(text);

      newsItems.push({
        id,
        headline,
        source: "TELEGRAM",
        timestamp: msg.date * 1000,
        category,
        summary,
      });
    }

    // Sort by timestamp descending and limit
    newsItems.sort((a, b) => b.timestamp - a.timestamp);
    const limited = newsItems.slice(0, limit);

    return jsonResponse({
      news: limited,
      chatInfo: {
        title: chatBody.result?.title || "Telegram Channel",
        type: chatBody.result?.type || "unknown",
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "UNKNOWN ERROR";
    if (msg.includes("NOT CONFIGURED")) {
      return errorResponse(msg, 401);
    }
    return errorResponse(msg, 500);
  }
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const UPSTOX_API_BASE = "https://api.upstox.com/v2";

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

function normalizeTick(instrumentKey: string, raw: any) {
  const ohlc = raw.ohlc || {};
  const previousClose = ohlc.close ?? raw.close_price ?? 0;
  const ltp = raw.last_price ?? 0;
  const absoluteChange = raw.net_change ?? (previousClose > 0 ? ltp - previousClose : 0);
  const percentageChange = previousClose > 0 ? (absoluteChange / previousClose) * 100 : 0;

  return {
    ltp,
    absoluteChange,
    percentageChange,
    previousClose,
    dayHigh: ohlc.high ?? ltp,
    dayLow: ohlc.low ?? ltp,
    openPrice: ohlc.open ?? ltp,
    lastUpdated: Date.now(),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const keysParam = url.searchParams.get("keys");

    let keys: string[];
    if (keysParam) {
      keys = keysParam.split(",").filter(Boolean);
    } else if (req.method === "POST") {
      const body = await req.json();
      keys = body.keys || [];
    } else {
      keys = [
        "NSE_INDEX|Nifty 50",
        "NSE_INDEX|Nifty Bank",
        "BSE_INDEX|SENSEX",
        "NSE_INDEX|India VIX",
      ];
    }

    if (keys.length === 0) {
      return jsonResponse({ ticks: [] });
    }

    const instrumentKey = keys.join(",");
    const res = await fetch(
      `${UPSTOX_API_BASE}/market-quote/quotes?instrument_key=${encodeURIComponent(instrumentKey)}`,
      { headers: upstoxHeaders() }
    );

    const body = await res.json();

    if (!res.ok) {
      const msg = body?.errors?.[0]?.message || `UPSTOX API ERROR (HTTP ${res.status})`;
      return errorResponse(msg, res.status === 401 ? 401 : 500);
    }

    if (body.status === "error") {
      const msg = body?.errors?.[0]?.message || "UPSTOX API RETURNED ERROR";
      return errorResponse(msg, 500);
    }

    const data = body.data || {};
    const ticks = keys.map((k) => {
      const raw = data[k] || data[k.replace("|", ":")] || data[k.replace(":", "|")];
      if (!raw) return null;
      return { instrumentKey: k, data: normalizeTick(k, raw) };
    }).filter(Boolean);

    return jsonResponse({ ticks });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "UNKNOWN ERROR";
    if (msg.includes("NOT CONFIGURED") || msg.includes("ACCESS TOKEN")) {
      return errorResponse("UPSTOX AUTHENTICATION REQUIRED", 401);
    }
    return errorResponse(msg, 500);
  }
});

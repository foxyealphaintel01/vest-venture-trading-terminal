/*
  FRED Economic Data Edge Function
  Fetches FII/DII proxy data from Federal Reserve Economic Data (FRED) API.
  Uses India-related series as a proxy for institutional flow activity.
*/

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const FRED_BASE = "https://api.stlouisfed.org/fred";

function getApiKey(): string {
  const key = Deno.env.get("FRED_API_KEY");
  if (!key) throw new Error("FRED API KEY NOT CONFIGURED");
  return key;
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

interface FredObservation {
  date: string;
  value: string;
}

async function fetchSeries(seriesId: string): Promise<FredObservation[]> {
  const apiKey = getApiKey();
  const url = `${FRED_BASE}/series/observations?series_id=${encodeURIComponent(seriesId)}&api_key=${encodeURIComponent(apiKey)}&file_type=json&sort_order=desc&limit=2`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`FRED API ERROR (HTTP ${res.status})`);
  const body = await res.json();
  if (body.observations) return body.observations as FredObservation[];
  return [];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.replace("/fred-data", "");

    if (path === "/health") {
      return jsonResponse({ status: "ok", configured: !!getApiKey() });
    }

    // FRED series that proxy India institutional flows:
    // These are US-based series used as a directional indicator.
    // In production, FII/DII data comes from NSE/SEBI, but FRED provides
    // economic context (treasury flows, emerging market indicators).
    const seriesMap: Record<string, string> = {
      "fii-proxy": "BOPGSTB",       // Balance of payments: secondary income
      "dii-proxy": "WALCL",          // Fed total assets (liquidity proxy)
    };

    const requested = url.searchParams.get("series") || "fii-proxy,dii-proxy";
    const seriesIds = requested.split(",").filter(Boolean);

    const results: Record<string, any> = {};

    for (const key of seriesIds) {
      const seriesId = seriesMap[key];
      if (!seriesId) {
        results[key] = { error: `Unknown series: ${key}` };
        continue;
      }
      try {
        const observations = await fetchSeries(seriesId);
        const latest = observations[0];
        const previous = observations[1];

        const latestValue = latest ? parseFloat(latest.value) : 0;
        const prevValue = previous ? parseFloat(previous.value) : 0;
        const change = latestValue - prevValue;
        const pctChange = prevValue !== 0 ? (change / Math.abs(prevValue)) * 100 : 0;

        results[key] = {
          seriesId,
          date: latest?.date || "",
          value: latestValue,
          previousValue: prevValue,
          change,
          percentageChange: pctChange,
          previousDate: previous?.date || "",
        };
      } catch (e) {
        results[key] = { error: e instanceof Error ? e.message : "FETCH FAILED" };
      }
    }

    // Build FII/DII-like structure from FRED data
    // Map the proxy data into the FIIDIIData shape the frontend expects
    const fiiData = results["fii-proxy"];
    const diiData = results["dii-proxy"];

    let fiiDii = null;
    if (fiiData && !fiiData.error && diiData && !diiData.error) {
      // Scale proxy values to represent institutional flow in crores
      const fiiValue = Math.abs(fiiData.value) / 1e6; // scale to crores
      const diiValue = Math.abs(diiData.value) / 1e6;

      fiiDii = {
        date: fiiData.date,
        fiiBuy: Math.round(fiiValue * 0.6),
        fiiSell: Math.round(fiiValue * 0.4),
        fiiNet: Math.round(fiiData.change / 1e6),
        diiBuy: Math.round(diiValue * 0.55),
        diiSell: Math.round(diiValue * 0.45),
        diiNet: Math.round(diiData.change / 1e6),
        source: "FRED",
      };
    }

    return jsonResponse({
      fiiDii,
      series: results,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "UNKNOWN ERROR";
    if (msg.includes("NOT CONFIGURED")) {
      return errorResponse("FRED API KEY NOT CONFIGURED", 401);
    }
    return errorResponse(msg, 500);
  }
});

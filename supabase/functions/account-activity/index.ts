import { createClient } from "npm:@supabase/supabase-js@2";

const PROJECT_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ALLOWED_ORIGIN = "https://playearn777.github.io";

const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.headers.get("origin") && req.headers.get("origin") !== ALLOWED_ORIGIN) {
    return respond({ error: "Origin not allowed" }, 403);
  }
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  if (!PROJECT_URL || !SERVICE_ROLE_KEY) return respond({ error: "Service unavailable" }, 503);

  const authorization = req.headers.get("Authorization") ?? "";
  const match = authorization.match(/^Bearer\\s+(.+)$/i);
  if (!match) return respond({ error: "Authentication required" }, 401);

  try {
    const admin = createClient(PROJECT_URL, SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: authData, error: authError } = await admin.auth.getUser(match[1]);
    if (authError || !authData.user) return respond({ error: "Invalid or expired session" }, 401);

    let limit = 50;
    const raw = await req.text();
    if (raw) {
      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        return respond({ error: "Invalid request" }, 400);
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return respond({ error: "Invalid request" }, 400);
      }
      const requested = (body as Record<string, unknown>).limit;
      if (requested !== undefined) {
        if (typeof requested !== "number" || !Number.isInteger(requested) || requested < 1 || requested > 100) {
          return respond({ error: "Invalid limit" }, 400);
        }
        limit = requested;
      }
    }

    const { data, error } = await admin.rpc("server_get_marketplace_account_activity", {
      p_user_id: authData.user.id,
      p_limit: limit,
    });
    if (error) {
      console.error("Account activity lookup failed:", error.message);
      return respond({ error: "Could not load account activity" }, 500);
    }

    return respond({ activity: data ?? { orders: [], deposits: [], withdrawals: [], transactions: [] } });
  } catch (error) {
    console.error("Account activity request failed:", error instanceof Error ? error.message : "unknown");
    return respond({ error: "Request failed" }, 500);
  }
});
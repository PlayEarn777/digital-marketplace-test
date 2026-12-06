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
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
Deno.serve(async (req: Request) => {
  if (req.headers.get("origin") && req.headers.get("origin") !== ALLOWED_ORIGIN) return respond({ error: "Origin not allowed" }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  if (!PROJECT_URL || !SERVICE_ROLE_KEY) return respond({ error: "Service unavailable" }, 503);
  const authorization = req.headers.get("Authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return respond({ error: "Authentication required" }, 401);
  try {
    const admin = createClient(PROJECT_URL, SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: authData, error: authError } = await admin.auth.getUser(match[1]);
    if (authError || !authData.user) return respond({ error: "Invalid or expired session" }, 401);
    const { data: profile, error: profileError } = await admin.rpc("server_get_marketplace_current_profile", { p_user_id: authData.user.id });
    if (profileError) {
      console.error("Current profile lookup failed:", profileError.message);
      return respond({ error: "Could not load account profile" }, 500);
    }
    if (!profile) return respond({ error: "Account profile not found" }, 404);
    return respond({ profile });
  } catch (error) {
    console.error("Current profile request failed:", error instanceof Error ? error.message : "unknown");
    return respond({ error: "Request failed" }, 500);
  }
});
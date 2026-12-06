import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://playearn777.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "Sign in required" });
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return reply(500, { error: "Server configuration unavailable" });
  const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return reply(401, { error: "Invalid session" });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply(400, { error: "Invalid JSON" }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return reply(400, { error: "Invalid request" });
  const productId = body.product_id;
  const quantity = body.quantity;
  const requestKey = body.request_key;
  if (typeof productId !== "string" || !productId.trim() || productId.length > 180 ||
      !Number.isSafeInteger(quantity) || Number(quantity) < 1 || Number(quantity) > 1000 || !isUuid(requestKey)) {
    return reply(400, { error: "Invalid purchase request" });
  }
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const result = await admin.rpc("server_create_catalog_purchase", {
    p_user_id: data.user.id, p_product_id: productId, p_quantity: Number(quantity), p_request_key: requestKey
  });
  if (result.error) {
    const known = ["Product unavailable", "Insufficient stock", "Insufficient wallet balance", "Buyer profile not found", "Wallet not found"];
    const safe = known.find((m) => (result.error?.message || "").includes(m));
    return reply(safe ? 409 : 400, { error: safe || "Purchase could not be completed" });
  }
  return reply(200, { ok: true, data: result.data });
});

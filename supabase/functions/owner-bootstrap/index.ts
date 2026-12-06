import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://playearn777.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aa = enc.encode(a);
  const bb = enc.encode(b);
  let diff = aa.length ^ bb.length;
  const n = Math.max(aa.length, bb.length);
  for (let i = 0; i < n; i++) {
    diff |= (aa[i % Math.max(aa.length, 1)] ?? 0) ^ (bb[i % Math.max(bb.length, 1)] ?? 0);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const bootstrapSecret = Deno.env.get("OWNER_BOOTSTRAP_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!bootstrapSecret || bootstrapSecret.length < 32 || !supabaseUrl || !serviceKey) {
    return json(503, { error: "Owner setup is not configured" });
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return json(401, { error: "Sign in before owner setup" });

  let body: { bootstrap_secret?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid request" });
  }
  if (typeof body.bootstrap_secret !== "string" || body.bootstrap_secret.length > 512 ||
      !constantTimeEqual(body.bootstrap_secret, bootstrapSecret)) {
    return json(403, { error: "Owner setup credentials are invalid" });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: userError } = await admin.auth.getUser(match[1]);
  if (userError || !userData.user) return json(401, { error: "Session is invalid; please sign in again" });

  const { data: claimed, error: claimError } = await admin.rpc("claim_initial_marketplace_owner", {
    p_user_id: userData.user.id,
  });
  if (claimError) {
    console.error("Owner claim failed:", claimError.message);
    return json(409, { error: "Owner setup could not be completed. It may already have been claimed." });
  }
  if (claimed !== true) return json(409, { error: "The initial owner has already been set up" });

  return json(200, { success: true, message: "Initial owner setup completed. Sign out and sign in again to refresh permissions." });
});

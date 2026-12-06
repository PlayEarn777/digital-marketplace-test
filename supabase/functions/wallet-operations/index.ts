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
function validAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1000000 &&
    Math.abs(Math.round(value * 100) - value * 100) < 1e-8;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return reply(401, { error: "Sign in required" });
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return reply(500, { error: "Server configuration unavailable" });
  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return reply(401, { error: "Invalid session" });
  const userId = authData.user.id;
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply(400, { error: "Invalid request" });
  } catch { return reply(400, { error: "Invalid JSON" }); }
  const action = body.action;
  let result;
  if (action === "create_deposit") {
    if (!validAmount(body.amount) || typeof body.payment_method !== "string" || !body.payment_method.trim() || body.payment_method.length > 60 || !isUuid(body.request_key)) {
      return reply(400, { error: "Check the amount, payment method and request key" });
    }
    const methodsResult = await admin.rpc("server_get_payment_methods");
    if (methodsResult.error || !Array.isArray(methodsResult.data) ||
        !methodsResult.data.some((item: Record<string, unknown>) => item.active === true && item.name === body.payment_method)) {
      return reply(400, { error: "Select an active payment method" });
    }
    const proof = body.proof_path;
    if (proof !== undefined && proof !== null && (typeof proof !== "string" || !proof.startsWith(userId + "/") || proof.includes("..") || proof.length > 500)) return reply(400, { error: "Invalid proof file path" });
    const reference = body.payment_reference;
    if (reference !== undefined && reference !== null && (typeof reference !== "string" || reference.length > 180)) return reply(400, { error: "Invalid payment reference" });
    const customerMessage = body.customer_message;
    if (customerMessage !== undefined && customerMessage !== null && (typeof customerMessage !== "string" || customerMessage.length > 1000)) return reply(400, { error: "Deposit message must be 1000 characters or fewer" });
    result = await admin.rpc("server_create_deposit", {
      p_user_id: userId, p_amount: body.amount, p_payment_method: body.payment_method,
      p_payment_reference: reference ?? null, p_proof_path: proof ?? null, p_request_key: body.request_key,
      p_customer_message: customerMessage ?? null,
    });
  } else if (action === "create_withdrawal") {
    if (!validAmount(body.amount) || typeof body.payment_method !== "string" || !body.payment_method.trim() || body.payment_method.length > 60 ||
        typeof body.destination !== "string" || !body.destination.trim() || body.destination.length > 500 || !isUuid(body.request_key)) return reply(400, { error: "Check the amount, payment method, destination and request key" });
    result = await admin.rpc("server_create_withdrawal", {
      p_user_id: userId, p_amount: body.amount, p_payment_method: body.payment_method,
      p_destination: body.destination, p_request_key: body.request_key,
    });
  } else if (action === "get_payment_methods") {
    result = await admin.rpc("server_get_payment_methods");
  } else if (action === "get_admin_wallet_queue") {
    result = await admin.rpc("server_get_wallet_admin_queue", { p_actor_id: userId });
  } else if (action === "save_payment_methods") {
    if (!Array.isArray(body.methods) || body.methods.length > 10) return reply(400, { error: "Invalid payment methods" });
    result = await admin.rpc("server_save_payment_methods", { p_actor_id: userId, p_methods: body.methods });
  } else if (action === "get_deposit_proof_url") {
    if (!isUuid(body.deposit_id)) return reply(400, { error: "Invalid deposit" });
    const pathResult = await admin.rpc("server_get_deposit_proof_path", { p_actor_id: userId, p_deposit_id: body.deposit_id });
    if (pathResult.error) result = pathResult;
    else if (!pathResult.data) return reply(404, { error: "No proof file attached" });
    else {
      const signed = await admin.storage.from("marketplace-private").createSignedUrl(pathResult.data, 90);
      if (signed.error) result = signed;
      else return reply(200, { ok: true, data: { signed_url: signed.data.signedUrl } });
    }
  } else if (action === "get_payment_methods") {
    result = await admin.rpc("server_get_payment_methods");
  } else if (action === "get_admin_wallet_queue") {
    result = await admin.rpc("server_get_wallet_admin_queue", { p_actor_id: userId });
  } else if (action === "save_payment_methods") {
    if (!Array.isArray(body.methods) || body.methods.length > 10) return reply(400, { error: "Invalid payment methods" });
    result = await admin.rpc("server_save_payment_methods", { p_actor_id: userId, p_methods: body.methods });
  } else if (action === "get_deposit_proof_url") {
    if (!isUuid(body.deposit_id)) return reply(400, { error: "Invalid deposit" });
    const pathResult = await admin.rpc("server_get_deposit_proof_path", { p_actor_id: userId, p_deposit_id: body.deposit_id });
    if (pathResult.error) result = pathResult;
    else if (!pathResult.data) return reply(404, { error: "No proof file attached" });
    else { const signed = await admin.storage.from("marketplace-private").createSignedUrl(pathResult.data, 90);
      if (signed.error) result = signed; else return reply(200, { ok: true, data: { signed_url: signed.data.signedUrl } }); }
  } else if (action === "search_wallet_users") {
    if (typeof body.query !== "string" || body.query.trim().length < 2 || body.query.length > 80) return reply(400, { error: "Enter at least 2 characters to search" });
    result = await admin.rpc("server_search_wallet_users", { p_actor_id: userId, p_query: body.query.trim() });
  } else if (action === "admin_credit_wallet") {
    if (!isUuid(body.user_id) || !validAmount(body.amount) || typeof body.reason !== "string" || !body.reason.trim() || body.reason.length > 200) return reply(400, { error: "Check customer, amount and reason" });
    result = await admin.rpc("server_adjust_wallet_balance", { p_actor_id: userId, p_user_id: body.user_id, p_amount: body.amount, p_reason: body.reason.trim() });
  } else if (action === "admin_customer_details") {
    if (!isUuid(body.user_id)) return reply(400, { error: "Invalid customer" });
    const allowed = await admin.rpc("server_is_wallet_admin", { p_user_id: userId });
    if (allowed.error || allowed.data !== true) return reply(403, { error: "Administrator access required" });
    const [userResult, profileResult, walletResult] = await Promise.all([
      admin.auth.admin.getUserById(body.user_id),
      admin.from("profiles").select("id,username,display_name,telegram_id,referral_code,created_at").eq("id", body.user_id).maybeSingle(),
      admin.from("wallet_accounts").select("balance").eq("user_id", body.user_id).maybeSingle()
    ]);
    if (userResult.error || !userResult.data?.user || profileResult.error || !profileResult.data) return reply(404, { error: "Customer not found" });
    return reply(200, { ok: true, data: { email: userResult.data.user.email ?? null, profile: profileResult.data, balance: walletResult.data?.balance ?? 0 } });
  } else if (action === "admin_message_customer") {
    if (!isUuid(body.user_id) || typeof body.message !== "string" || !body.message.trim() || body.message.length > 10000) return reply(400, { error: "Enter a customer and message (maximum 10,000 characters)" });
    const allowed = await admin.rpc("server_is_wallet_admin", { p_user_id: userId });
    if (allowed.error || allowed.data !== true) return reply(403, { error: "Administrator access required" });
    const customer = await admin.from("profiles").select("id").eq("id", body.user_id).maybeSingle();
    if (customer.error || !customer.data) return reply(404, { error: "Customer not found" });
    let thread = await admin.from("support_threads").select("id").eq("user_id", body.user_id).in("status", ["open","pending"]).order("updated_at", {ascending:false}).limit(1).maybeSingle();
    if (thread.error) return reply(400, { error: "Could not open customer conversation" });
    let threadId = thread.data?.id;
    if (!threadId) {
      const created = await admin.from("support_threads").insert({ user_id: body.user_id, subject: "Message from marketplace admin", status: "open" }).select("id").single();
      if (created.error) return reply(400, { error: "Could not create customer conversation" });
      threadId = created.data.id;
    }
    const sent = await admin.from("support_messages").insert({ thread_id: threadId, sender_id: userId, sender_type: "admin", body: body.message.trim() }).select("id").single();
    if (sent.error) return reply(400, { error: "Message could not be sent" });
    await admin.from("support_threads").update({ updated_at: new Date().toISOString(), status: "open" }).eq("id", threadId);
    return reply(200, { ok: true, data: { thread_id: threadId, message_id: sent.data.id } });
  } else if (action === "review_deposit") {
    if (!isUuid(body.deposit_id) || !["approve", "reject"].includes(String(body.decision))) return reply(400, { error: "Invalid deposit review" });
    result = await admin.rpc("server_review_deposit", { p_actor_id: userId, p_deposit_id: body.deposit_id, p_decision: body.decision });
  } else if (action === "review_withdrawal") {
    if (!isUuid(body.withdrawal_id) || !["approve", "reject", "paid"].includes(String(body.decision))) return reply(400, { error: "Invalid withdrawal review" });
    result = await admin.rpc("server_review_withdrawal", { p_actor_id: userId, p_withdrawal_id: body.withdrawal_id, p_decision: body.decision });
  } else return reply(400, { error: "Unknown action" });

  if (result.error) {
    const message = result.error.message || "";
    const safeMessages = ["Insufficient wallet balance", "Deposit already reviewed", "Withdrawal is not pending",
      "Only approved withdrawals can be marked paid", "Withdrawal cannot be rejected", "Administrator access required",
      "Request key already used for a different deposit", "Request key already used for a different withdrawal", "Invalid payment method fields", "Payment methods must be an array", "Too many payment methods", "Payment method IDs must be unique", "Deposit not found", "Customer not found", "Enter at least 2 characters to search", "Enter a valid credit amount (maximum 1,000,000; 2 decimal places)", "Enter a reason (maximum 200 characters)"];
    const safe = safeMessages.find((item) => message.includes(item));
    return reply(safe ? 409 : 400, { error: safe || "Request could not be processed" });
  }
  return reply(200, { ok: true, data: result.data });
});
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {
  "Access-Control-Allow-Origin": "https://playearn777.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function reply(status:number, body:Record<string,unknown>) {
  return new Response(JSON.stringify(body), {status,headers});
}
Deno.serve(async (req:Request) => {
  if (req.method==="OPTIONS") return new Response("ok",{headers});
  if (req.method!=="POST") return reply(405,{error:"Method not allowed"});
  const authHeader=req.headers.get("Authorization")||"";
  const token=authHeader.startsWith("Bearer ")?authHeader.slice(7):"";
  if (!token) return reply(401,{error:"Sign in required"});
  const url=Deno.env.get("SUPABASE_URL");
  const anon=Deno.env.get("SUPABASE_ANON_KEY");
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url||!anon||!service) return reply(500,{error:"Server configuration unavailable"});
  const auth=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await auth.auth.getUser(token);
  if (error||!data.user) return reply(401,{error:"Invalid session"});
  let body:Record<string,unknown>;
  try { body=await req.json(); if (!body||typeof body!=="object"||Array.isArray(body)) return reply(400,{error:"Invalid request"}); }
  catch { return reply(400,{error:"Invalid JSON"}); }
  const username=typeof body.username==="string"?body.username.trim():"";
  const displayName=typeof body.display_name==="string"?body.display_name.trim():"";
  const referralCode=typeof body.referral_code==="string"?body.referral_code.trim():"";
  if (!/^[A-Za-z0-9_]{3,32}$/.test(username)||displayName.length>80||referralCode.length>32)
    return reply(400,{error:"Check your username or profile details"});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const result=await admin.rpc("initialize_marketplace_profile",{
    p_user_id:data.user.id,p_username:username,p_display_name:displayName||null,p_referral_code:referralCode||null,
  });
  if (result.error) {
    const msg=result.error.message||"";
    if (msg.includes("Username already taken")) return reply(409,{error:"Username already taken"});
    if (msg.includes("Referral code is invalid")) return reply(400,{error:"Referral code is invalid"});
    if (msg.includes("Username must")) return reply(400,{error:"Username must be 3-32 letters, numbers or underscores"});
    return reply(400,{error:"Profile setup could not be completed"});
  }
  return reply(200,{ok:true,data:result.data});
});
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://playearn777.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-supabase-api-version","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
function reply(status:number,body:Record<string,unknown>){return new Response(JSON.stringify(body),{status,headers:cors});}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply(405,{error:"Method not allowed"});
 const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!token)return reply(401,{error:"Sign in required"});
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),bot=Deno.env.get("TELEGRAM_BOT_TOKEN"),secret=Deno.env.get("TELEGRAM_WEBHOOK_SECRET");
 if(!url||!anon||!service||!bot||!secret||secret.length<32||!/^[A-Za-z0-9_-]{32,256}$/.test(secret))return reply(503,{error:"Telegram bot or webhook secret is not configured"});
 const auth=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});const {data,error}=await auth.auth.getUser(token);if(error||!data.user)return reply(401,{error:"Invalid session"});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});const role=await admin.rpc("server_is_wallet_admin",{p_user_id:data.user.id});if(role.error||role.data!==true)return reply(403,{error:"Administrator access required"});
 const endpoint=url+"/functions/v1/telegram-bot-webhook";
 const response=await fetch("https://api.telegram.org/bot"+bot+"/setWebhook",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:endpoint,secret_token:secret,allowed_updates:["message"],drop_pending_updates:false})});
 const result=await response.json().catch(()=>({}));if(!response.ok||result.ok!==true)return reply(502,{error:"Telegram could not register the webhook"});
 return reply(200,{ok:true,data:{webhook_configured:true}});
});
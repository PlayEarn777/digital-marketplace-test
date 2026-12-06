import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://playearn777.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-supabase-api-version","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
function reply(status:number,body:Record<string,unknown>){return new Response(JSON.stringify(body),{status,headers:cors});}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply(405,{error:"Method not allowed"});
 const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!token)return reply(401,{error:"Sign in required"});if(!url||!anon||!service)return reply(503,{error:"Server configuration unavailable"});
 const client=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await client.auth.getUser(token);if(error||!data.user)return reply(401,{error:"Invalid session"});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 let body:Record<string,unknown>;try{body=await req.json();}catch{return reply(400,{error:"Invalid JSON"});}
 if(body.action==="create_link"){const r=await admin.rpc("server_create_telegram_link_challenge",{p_user_id:data.user.id});if(r.error)return reply(400,{error:r.error.message});return reply(200,{ok:true,data:r.data});}
 if(body.action==="status"){const r=await admin.rpc("server_get_telegram_link_status",{p_user_id:data.user.id});if(r.error)return reply(500,{error:"Could not load Telegram link status"});return reply(200,{ok:true,data:r.data||{linked:false}});}
 return reply(400,{error:"Unknown action"});
});
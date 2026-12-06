import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
function equalSecret(a:string,b:string){const x=new TextEncoder().encode(a),y=new TextEncoder().encode(b);let d=x.length^y.length;for(let i=0;i<Math.max(x.length,y.length);i++)d|=(x[i]||0)^(y[i]||0);return d===0;}
async function sendMessage(token:string,chatId:number|string,text:string){const r=await fetch("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chatId,text,disable_web_page_preview:true})});if(!r.ok)throw new Error("Telegram sendMessage failed");}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return new Response("Method not allowed",{status:405});
 const secret=Deno.env.get("TELEGRAM_WEBHOOK_SECRET"),botToken=Deno.env.get("TELEGRAM_BOT_TOKEN"),url=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!secret||secret.length<32||!botToken||!url||!service)return new Response("Not configured",{status:503});
 if(!equalSecret(req.headers.get("x-telegram-bot-api-secret-token")||"",secret))return new Response("Unauthorized",{status:401});
 let update:Record<string,any>;try{update=await req.json();}catch{return new Response("Bad request",{status:400});}
 const msg=update.message;if(!msg||!msg.chat?.id||!msg.from?.id||typeof msg.text!=="string")return new Response("ok");
 const text=msg.text.trim(),match=text.match(/^\/start(?:@\w+)?(?:\s+([A-Za-z0-9_-]{1,64}))?/);
 if(!match){if(text.startsWith("/"))await sendMessage(botToken,msg.chat.id,"Use /start to begin. To link your account, open the Telegram linking button in your marketplace profile.");return new Response("ok");}
 const linkToken=match[1];if(!linkToken){await sendMessage(botToken,msg.chat.id,"Welcome to Wholesale Market Worldwide. To connect this Telegram account, sign in to the marketplace, open your profile, and tap Connect Telegram.");return new Response("ok");}
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const linked=await admin.rpc("server_consume_telegram_link_challenge",{p_token:linkToken,p_telegram_id:String(msg.from.id),p_username:typeof msg.from.username==="string"?msg.from.username:null});
 if(linked.error||!linked.data?.linked){await sendMessage(botToken,msg.chat.id,"This link is invalid, expired, or already used. Please create a new link from your marketplace profile.");return new Response("ok");}
 await sendMessage(botToken,msg.chat.id,"Your Telegram account is now linked to Wholesale Market Worldwide. You can return to the marketplace.");return new Response("ok");
});
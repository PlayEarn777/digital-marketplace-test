import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.0";

const SUPABASE_URL = "https://xsplpdmycgzknpjujxes.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_F63PGutizwy3D1-GU6LoFw_bpvwQb9a";
const PROFILE_SETUP_URL = SUPABASE_URL + "/functions/v1/profile-setup";
const CURRENT_PROFILE_URL = SUPABASE_URL + "/functions/v1/current-profile";
const ACCOUNT_ACTIVITY_URL = SUPABASE_URL + "/functions/v1/account-activity";
const CATALOG_PURCHASE_URL = SUPABASE_URL + "/functions/v1/catalog-purchase";
const WALLET_OPERATIONS_URL = SUPABASE_URL + "/functions/v1/wallet-operations";
const TELEGRAM_ACCOUNT_URL = SUPABASE_URL + "/functions/v1/telegram-account";
const TELEGRAM_WEBHOOK_SETUP_URL = SUPABASE_URL + "/functions/v1/telegram-webhook-setup";
const OWNER_BOOTSTRAP_URL = SUPABASE_URL + "/functions/v1/owner-bootstrap";
const REDIRECT_URL = "https://playearn777.github.io/digital-marketplace-test/";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage
  }
});

function cleanError(error) {
  const message = String(error?.message || "Request failed");
  if (/invalid login credentials/i.test(message)) return "Email or password is incorrect.";
  if (/user already registered/i.test(message)) return "An account already exists for this email.";
  if (/password.*(weak|short|least)/i.test(message)) return "Choose a stronger password (at least 8 characters).";
  if (/username/i.test(message)) return message;
  return message;
}

async function postWithToken(url, accessToken, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + accessToken,
      "apikey": SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body || {})
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.error) {
    throw new Error(cleanError(result.error || "Request failed"));
  }
  return result;
}

async function setupProfile(accessToken, profile) {
  return postWithToken(PROFILE_SETUP_URL, accessToken, {
    username: profile.username,
    display_name: profile.displayName || profile.username,
    referral_code: profile.referralCode || null
  });
}

async function loadCurrentProfile(accessToken) {
  const result = await postWithToken(CURRENT_PROFILE_URL, accessToken, {});
  if (!result.profile || !result.profile.id) {
    throw new Error("The account profile could not be loaded.");
  }
  return result.profile;
}

async function currentSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(cleanError(error));
  return data.session;
}


async function readActiveCatalogRows(table, columns) {
  const pageSize = 500;
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error(cleanError(error));
    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

export const WMAuth = {
  async signUp({ email, password, username, displayName, referralCode }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanUsername = String(username || "").trim();

    if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("Enter a valid email address.");
    if (String(password || "").length < 8) throw new Error("Password must be at least 8 characters.");
    if (!/^[A-Za-z0-9_]{3,32}$/.test(cleanUsername)) {
      throw new Error("Username must be 3–32 letters, numbers, or underscores.");
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: REDIRECT_URL,
        data: { username: cleanUsername }
      }
    });
    if (error) throw new Error(cleanError(error));
    if (!data.session?.access_token || !data.user?.id) {
      throw new Error("Registration was created, but no active session was returned. Sign in after completing any required verification.");
    }

    await setupProfile(data.session.access_token, {
      username: cleanUsername,
      displayName,
      referralCode
    });
    const profile = await loadCurrentProfile(data.session.access_token);
    return { user: data.user, session: data.session, profile };
  },

  async signIn({ email, password }) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email || "").trim().toLowerCase(),
      password
    });
    if (error) throw new Error(cleanError(error));
    const profile = await loadCurrentProfile(data.session.access_token);
    return { ...data, profile };
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(cleanError(error));
  },

  async getSession() {
    return currentSession();
  },

  async getCurrentProfile() {
    const session = await currentSession();
    if (!session?.access_token) return null;
    return loadCurrentProfile(session.access_token);
  },

  async getAccountSnapshot() {
    const session = await currentSession();
    if (!session?.access_token) return null;
    const profile = await loadCurrentProfile(session.access_token);
    return { user: session.user, session, profile };
  },

  async getCatalog() {
    const [categoryRows, productRows] = await Promise.all([
      readActiveCatalogRows("catalog_categories", "id,data,sort_order"),
      readActiveCatalogRows("catalog_products", "id,category_id,data,sort_order")
    ]);
    const categories = categoryRows.map(row => ({ ...(row.data || {}), id: row.id }));
    const activeCategoryIds = new Set(categories.map(category => category.id));
    const products = productRows
      .filter(row => activeCategoryIds.has(row.category_id))
      .map(row => ({ ...(row.data || {}), id: row.id, cat: row.category_id }));
    return { categories, products };
  },

  async buyCatalogItem(productId, quantity, requestKey) {
    const session = await currentSession();
    if (!session?.access_token) throw new Error("Sign in before purchasing.");
    if (typeof productId !== "string" || !productId.trim() || productId.length > 180) throw new Error("Invalid product.");
    const qty = Number(quantity);
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 1000) throw new Error("Quantity must be between 1 and 1000.");
    if (typeof requestKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)) throw new Error("Invalid purchase request key.");
    const result = await postWithToken(CATALOG_PURCHASE_URL, session.access_token, {
      action: "buy_catalog_item", product_id: productId, quantity: qty, request_key: requestKey
    });
    if (!result.data || !result.data.order_id) throw new Error("Purchase confirmation was incomplete.");
    return result.data;
  },


  async uploadDepositProof(proofFile, requestKey) {
    const session = await currentSession();
    if (!session?.access_token || !session.user?.id) throw new Error("Sign in before uploading proof.");
    const mimeToExt = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf", "text/plain": "txt" };
    const ext = proofFile && mimeToExt[proofFile.type];
    if (!ext || proofFile.size <= 0 || proofFile.size > 10 * 1024 * 1024) throw new Error("Proof must be JPG, PNG, WEBP, PDF or TXT and no larger than 10 MB.");
    if (typeof requestKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)) throw new Error("Invalid deposit request key.");
    const path = session.user.id + "/" + requestKey + "/proof." + ext;
    const { error } = await supabase.storage.from("marketplace-private").upload(path, proofFile, { cacheControl: "3600", upsert: false, contentType: proofFile.type });
    if (error) throw new Error(cleanError(error));
    return path;
  },

  async walletAction(payload) { const session=await currentSession(); if(!session?.access_token)throw new Error("Sign in required."); const result=await postWithToken(WALLET_OPERATIONS_URL,session.access_token,payload); return result.data; },
  async getPaymentMethods() { return (await this.walletAction({action:"get_payment_methods"}))||[]; },
  async getAdminWalletQueue() { return this.walletAction({action:"get_admin_wallet_queue"}); },
  async searchWalletUsers(query) { return this.walletAction({action:"search_wallet_users",query}); },
  async adminCreditWallet(userId,amount,reason) { return this.walletAction({action:"admin_credit_wallet",user_id:userId,amount:Number(amount),reason}); },
  async reviewDeposit(id,decision) { return this.walletAction({action:"review_deposit",deposit_id:id,decision}); },
  async reviewWithdrawal(id,decision) { return this.walletAction({action:"review_withdrawal",withdrawal_id:id,decision}); },
  async savePaymentMethods(methods) { return this.walletAction({action:"save_payment_methods",methods}); },
  async getDepositProofUrl(id) { const x=await this.walletAction({action:"get_deposit_proof_url",deposit_id:id}); return x?.signed_url||""; },

  async claimInitialOwner(secret) { const session=await currentSession(); if(!session?.access_token)throw new Error("Sign in required."); if(typeof secret!=="string"||secret.length<8||secret.length>512)throw new Error("Enter the owner setup password saved in Supabase (at least 8 characters)."); return postWithToken(OWNER_BOOTSTRAP_URL,session.access_token,{bootstrap_secret:secret}); },
  async createTelegramLink() { const session=await currentSession(); if(!session?.access_token)throw new Error("Sign in required."); const r=await postWithToken(TELEGRAM_ACCOUNT_URL,session.access_token,{action:"create_link"}); return r.data; },
  async getTelegramLinkStatus() { const session=await currentSession(); if(!session?.access_token)return {linked:false}; const r=await postWithToken(TELEGRAM_ACCOUNT_URL,session.access_token,{action:"status"}); return r.data||{linked:false}; },
  async setupTelegramWebhook() { const session=await currentSession(); if(!session?.access_token)throw new Error("Sign in required."); return postWithToken(TELEGRAM_WEBHOOK_SETUP_URL,session.access_token,{}); },
  async createDeposit({ amount, paymentMethod, paymentReference, proofPath, customerMessage, requestKey }) {
    const session = await currentSession();
    if (!session?.access_token || !session.user?.id) throw new Error("Sign in before requesting a deposit.");
    const value = Number(amount), method = String(paymentMethod || "").trim(), note = String(customerMessage || "").trim();
    if (!Number.isFinite(value) || value <= 0 || value > 1000000 || Math.abs(Math.round(value * 100) - value * 100) > 1e-8) throw new Error("Enter a valid amount in USD.");
    if (!method || method.length > 60) throw new Error("Enter a payment method.");
    if (note.length > 1000) throw new Error("Message must be 1000 characters or fewer.");
    if (typeof requestKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)) throw new Error("Invalid deposit request key.");
    if (proofPath && (typeof proofPath !== "string" || !proofPath.startsWith(session.user.id + "/" + requestKey + "/") || proofPath.includes("..") || proofPath.length > 500)) throw new Error("Invalid proof file path.");
    const result = await postWithToken(WALLET_OPERATIONS_URL, session.access_token, { action: "create_deposit", amount: value, payment_method: method, payment_reference: paymentReference ? String(paymentReference).trim().slice(0,180) : null, proof_path: proofPath || null, customer_message: note || null, request_key: requestKey });
    return { ...(result.data || {}), proof_path: proofPath || null };
  },
  async createWithdrawal({ amount, paymentMethod, destination, requestKey }) {
    const session = await currentSession();
    if (!session?.access_token) throw new Error("Sign in before requesting a withdrawal.");
    const value = Number(amount), method = String(paymentMethod || "").trim(), target = String(destination || "").trim();
    if (!Number.isFinite(value) || value <= 0 || value > 1000000 || Math.abs(Math.round(value * 100) - value * 100) > 1e-8) throw new Error("Enter a valid amount in USD.");
    if (!method || method.length > 60 || !target || target.length > 500) throw new Error("Enter a payment method and destination.");
    if (typeof requestKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)) throw new Error("Invalid withdrawal request key.");
    const result = await postWithToken(WALLET_OPERATIONS_URL, session.access_token, { action: "create_withdrawal", amount: value, payment_method: method, destination: target, request_key: requestKey });
    return result.data;
  },

  async getAccountActivity(limit = 50) {
    const session = await currentSession();
    if (!session?.access_token) return null;
    const safeLimit = Number(limit);
    if (!Number.isInteger(safeLimit) || safeLimit < 1 || safeLimit > 100) {
      throw new Error("Activity limit must be between 1 and 100.");
    }
    const result = await postWithToken(ACCOUNT_ACTIVITY_URL, session.access_token, { limit: safeLimit });
    return result.activity;
  },

  async getSupportThread(){const s=await currentSession();if(!s?.user?.id)throw new Error("Sign in to contact support.");let {data,error}=await supabase.from("support_threads").select("id,user_id,subject,status,created_at,updated_at").eq("user_id",s.user.id).order("created_at",{ascending:false}).limit(1);if(error)throw new Error(cleanError(error));if(data?.length)return data[0];const x=await supabase.from("support_threads").insert({user_id:s.user.id,subject:"Customer support"}).select("id,user_id,subject,status,created_at,updated_at").single();if(x.error)throw new Error(cleanError(x.error));return x.data;},
  async supportSignedMessages(rows){return Promise.all((rows||[]).map(async m=>{if(m.attachment_path){const bucket=supabase.storage.from("support-attachments");const preview=await bucket.createSignedUrl(m.attachment_path,3600);const download=await bucket.createSignedUrl(m.attachment_path,3600,{download:m.attachment_name||true});m.attachment_url=preview.data?.signedUrl||null;m.attachment_download_url=download.data?.signedUrl||m.attachment_url;}return m;}));},
  async supportUpload(id,file,userId){if(!file)return null;if(file.size<=0)throw new Error("The selected file is empty.");const clean=String(file.name||"file").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,180);const path=id+"/"+userId+"/"+crypto.randomUUID()+"_"+clean;const up=await supabase.storage.from("support-attachments").upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});if(up.error)throw new Error(cleanError(up.error));return {path,name:file.name||clean,type:file.type||"application/octet-stream",size:file.size};},
  async getSupportMessages(id){const {data,error}=await supabase.from("support_messages").select("id,thread_id,sender_id,sender_type,body,attachment_path,attachment_name,attachment_type,attachment_size,created_at").eq("thread_id",id).order("created_at",{ascending:true}).limit(200);if(error)throw new Error(cleanError(error));return this.supportSignedMessages(data||[]);},
  async sendSupportMessage(id,body,file){const s=await currentSession(),b=String(body||"").trim();if(!s?.user?.id)throw new Error("Sign in required.");if(b.length>4000)throw new Error("Message must be no longer than 4000 characters.");if(!b&&!file)throw new Error("Write a message or attach a file.");const f=await this.supportUpload(id,file,s.user.id);const row={thread_id:id,sender_id:s.user.id,sender_type:"customer",body:b};if(f){row.attachment_path=f.path;row.attachment_name=f.name;row.attachment_type=f.type;row.attachment_size=f.size;}const {data,error}=await supabase.from("support_messages").insert(row).select("id,thread_id,sender_id,sender_type,body,attachment_path,attachment_name,attachment_type,attachment_size,created_at").single();if(error){if(f)await supabase.storage.from("support-attachments").remove([f.path]);throw new Error(cleanError(error));}await supabase.from("support_threads").update({updated_at:new Date().toISOString()}).eq("id",id);return (await this.supportSignedMessages([data]))[0];},
  async getAdminSupportInbox(){const {data:t,error:e}=await supabase.from("support_threads").select("id,user_id,subject,status,created_at,updated_at").order("updated_at",{ascending:false}).limit(100);if(e)throw new Error(cleanError(e));if(!t?.length)return [];const {data:m,error:me}=await supabase.from("support_messages").select("id,thread_id,sender_id,sender_type,body,attachment_path,attachment_name,attachment_type,attachment_size,created_at").in("thread_id",t.map(x=>x.id)).order("created_at",{ascending:true}).limit(1000);if(me)throw new Error(cleanError(me));const signed=await this.supportSignedMessages(m||[]);return t.map(x=>({...x,messages:signed.filter(y=>y.thread_id===x.id)}));},
  async adminReplySupport(id,body,file){const s=await currentSession(),b=String(body||"").trim();if(!s?.user?.id)throw new Error("Sign in required.");if(b.length>4000)throw new Error("Message must be no longer than 4000 characters.");if(!b&&!file)throw new Error("Write a reply or attach a file.");const f=await this.supportUpload(id,file,s.user.id);const row={thread_id:id,sender_id:s.user.id,sender_type:"admin",body:b};if(f){row.attachment_path=f.path;row.attachment_name=f.name;row.attachment_type=f.type;row.attachment_size=f.size;}const {data,error}=await supabase.from("support_messages").insert(row).select("id,thread_id,sender_id,sender_type,body,attachment_path,attachment_name,attachment_type,attachment_size,created_at").single();if(error){if(f)await supabase.storage.from("support-attachments").remove([f.path]);throw new Error(cleanError(error));}await supabase.from("support_threads").update({updated_at:new Date().toISOString()}).eq("id",id);return (await this.supportSignedMessages([data]))[0];},
  async orderSignedMessages(rows){return Promise.all((rows||[]).map(async m=>{if(m.attachment_path){const b=supabase.storage.from("order-delivery-files");const p=await b.createSignedUrl(m.attachment_path,3600);const d=await b.createSignedUrl(m.attachment_path,3600,{download:m.attachment_name||true});m.attachment_url=p.data?.signedUrl||null;m.attachment_download_url=d.data?.signedUrl||m.attachment_url;}return m;}));},
  async getOrderMessages(orderId){const {data,error}=await supabase.from("order_messages").select("id,order_id,sender_id,sender_type,body,attachment_path,attachment_name,attachment_type,attachment_size,created_at").eq("order_id",orderId).order("created_at",{ascending:true}).limit(300);if(error)throw new Error(cleanError(error));return this.orderSignedMessages(data||[]);},
  async sendOrderMessage(orderId,body,file,senderType){const s=await currentSession(),b=String(body||"").trim();if(!s?.user?.id)throw new Error("Sign in required.");if(b.length>4000)throw new Error("Message must be no longer than 4000 characters.");if(!b&&!file)throw new Error("Write a message or attach a file.");if(!["customer","admin"].includes(senderType))throw new Error("Invalid sender.");let f=null;if(file){if(file.size<=0)throw new Error("The selected file is empty.");const clean=String(file.name||"file").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,180);const path=orderId+"/"+s.user.id+"/"+crypto.randomUUID()+"_"+clean;const up=await supabase.storage.from("order-delivery-files").upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});if(up.error)throw new Error(cleanError(up.error));f={path,name:file.name||clean,type:file.type||"application/octet-stream",size:file.size};}const row={order_id:orderId,sender_id:s.user.id,sender_type:senderType,body:b};if(f){row.attachment_path=f.path;row.attachment_name=f.name;row.attachment_type=f.type;row.attachment_size=f.size;}const {data,error}=await supabase.from("order_messages").insert(row).select("id,order_id,sender_id,sender_type,body,attachment_path,attachment_name,attachment_type,attachment_size,created_at").single();if(error){if(f)await supabase.storage.from("order-delivery-files").remove([f.path]);throw new Error(cleanError(error));}await supabase.from("orders").update({updated_at:new Date().toISOString()}).eq("id",orderId);return (await this.orderSignedMessages([data]))[0];},
  async getAdminOrders(){const {data,error}=await supabase.from("orders").select("id,user_id,items,total,currency,status,created_at,updated_at,order_code").order("created_at",{ascending:false}).limit(100);if(error)throw new Error(cleanError(error));return data||[];},
  async updateOrderStatus(orderId,status){if(!["processing","delivered","cancelled"].includes(status))throw new Error("Invalid order status.");const {error}=await supabase.from("orders").update({status,updated_at:new Date().toISOString()}).eq("id",orderId);if(error)throw new Error(cleanError(error));return true;},
  async getNotifications(){const s=await currentSession();if(!s?.user?.id)return [];const {data,error}=await supabase.from("notifications").select("id,type,title,body,link,entity_id,created_at,read_at").order("created_at",{ascending:false}).limit(100);if(error)throw new Error(cleanError(error));return data||[];},
   async markOrderDeliveryRead(orderId){const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("type","order_delivery").eq("entity_id",orderId).is("read_at",null);if(error)throw new Error(cleanError(error));return true;},
  async markNotificationRead(id){const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("id",id);if(error)throw new Error(cleanError(error));return true;},
  async markAllNotificationsRead(){const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).is("read_at",null);if(error)throw new Error(cleanError(error));return true;},
  async requestPasswordReset(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(
      String(email || "").trim().toLowerCase(),
      { redirectTo: REDIRECT_URL + "?password-reset=1" }
    );
    if (error) throw new Error(cleanError(error));
    return true;
  },

  async updatePassword(password) {
    if (String(password || "").length < 8) throw new Error("Password must be at least 8 characters.");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(cleanError(error));
    return true;
  },

  onAuthStateChange(callback) {
    return supabase.auth.onAuthStateChange(callback);
  }
};

window.WMAuth = WMAuth;

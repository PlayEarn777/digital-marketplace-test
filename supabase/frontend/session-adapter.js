/*
 * Wholesale Market — trusted server session adapter
 *
 * This module is intentionally separate from index.html until all
 * local-only money, order, and admin actions have server replacements.
 * It never writes server roles or balances into wm_users / wm_session.
 */

const ROLE_MAP = Object.freeze({
  owner: "main",
  admin: "equal",
  staff: "sub",
  reseller: "reseller",
  customer: "user"
});

function normalizeServerProfile(profile, authUser) {
  if (!profile || !profile.id || !ROLE_MAP[profile.role]) {
    throw new Error("Trusted account profile is incomplete or has an unknown role.");
  }

  const permissions = Array.isArray(profile.permissions)
    ? profile.permissions.filter((key) =>
        ["products", "cats", "users", "orders", "deposits",
         "withdrawals", "support", "settings", "team"].includes(key))
    : [];

  const balance = Number(profile.balance);
  const markup = Number(profile.reseller_markup);
  const referralMarkup = Number(profile.referral_markup);
  const earned = Number(profile.earned_total);

  if (!Number.isFinite(balance) || balance < 0 ||
      !Number.isFinite(markup) || markup < 0 ||
      !Number.isFinite(referralMarkup) || referralMarkup < 0 ||
      !Number.isFinite(earned) || earned < 0) {
    throw new Error("Trusted account values are invalid.");
  }

  return Object.freeze({
    id: String(profile.id),
    username: String(profile.username || ""),
    email: String(authUser?.email || ""),
    displayName: String(profile.display_name || profile.username || ""),
    role: ROLE_MAP[profile.role],
    perms: Object.freeze(permissions),
    balance,
    markup,
    referralMarkup,
    earned,
    ref: String(profile.referral_code || ""),
    referredById: profile.referred_by ? String(profile.referred_by) : "",
    created: profile.created_at ? Date.parse(profile.created_at) : 0,
    authSource: "supabase",
    trustedProfile: true
  });
}

export const WMServerSession = Object.freeze({
  async get() {
    if (!window.WMAuth) throw new Error("Authentication client is not loaded.");
    const snapshot = await window.WMAuth.getAccountSnapshot();
    if (!snapshot) return null;
    return normalizeServerProfile(snapshot.profile, snapshot.user);
  },

  async signIn(credentials) {
    if (!window.WMAuth) throw new Error("Authentication client is not loaded.");
    const result = await window.WMAuth.signIn(credentials);
    return normalizeServerProfile(result.profile, result.user);
  },

  async signUp(details) {
    if (!window.WMAuth) throw new Error("Authentication client is not loaded.");
    const result = await window.WMAuth.signUp(details);
    return normalizeServerProfile(result.profile, result.user);
  },

  async signOut() {
    if (!window.WMAuth) throw new Error("Authentication client is not loaded.");
    await window.WMAuth.signOut();
    return null;
  },

  async getActivity(limit = 50) {
    if (!window.WMAuth) throw new Error("Authentication client is not loaded.");
    return window.WMAuth.getAccountActivity(limit);
  },

  async refresh() {
    return window.WMServerSession.get();
  }
});

window.WMServerSession = WMServerSession;

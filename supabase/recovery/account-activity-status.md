# Account activity endpoint status

Updated: 2026-12-06

## Deployed

- Edge Function: `account-activity`, version 2, ACTIVE, JWT verification enabled.
- URL: `https://svnhtntphdbmcyshrcgk.supabase.co/functions/v1/account-activity`
- Database RPC: `public.server_get_marketplace_account_activity(uuid, integer)`.
- Response contains only the authenticated user's orders, deposits, withdrawals, and wallet transactions.
- User ID is derived from `auth.getUser(accessToken)`; request body cannot choose another user.
- Result size is limited to 1–100 records per activity collection (default 50).
- Function uses service-role key only inside the Edge Function.
- Database RPC execution privileges verified: anon=false, authenticated=false, service_role=true.
- Security Advisor returned only the same six INFO notices for private service-only tables with RLS but no policies; no new finding.

## Frontend adapter

- `supabase/frontend/auth-client.js` now exposes `WMAuth.getAccountActivity(limit)`.
- `supabase/frontend/session-adapter.js` now exposes `WMServerSession.getActivity(limit)`.
- These files are still not loaded by `index.html`; the live UI is not wired.

## Not yet tested end-to-end

- No registered Auth users exist, so no real authenticated request could be exercised.
- No orders, deposits, withdrawals, or wallet transactions exist to validate populated response shapes.
- No real wallet action was performed.
- No payment-method/settings read endpoint or catalogue read endpoint is included here.
- Admin review/list workflows remain separate and must enforce admin roles server-side.

## Safety

- No legacy localStorage data was imported or overwritten.
- Existing catalogue seed arrays and product/category records were not changed.
- Live `main` branch and GitHub Pages site remain unchanged.

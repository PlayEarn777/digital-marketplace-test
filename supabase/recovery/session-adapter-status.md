# Trusted server session adapter status

Updated: 2026-12-06

## Added
- `supabase/frontend/session-adapter.js` translates the server profile into the existing UI's account field names.
- Role mapping is based only on the server-returned role: owner -> main, admin -> equal, staff -> sub, reseller -> reseller, customer -> user.
- Permissions are allow-listed against the current UI permission keys.
- Balance, markup, and earned totals are parsed and validated; invalid or unknown role/profile data fails closed.
- Exposes `window.WMServerSession` with get, signIn, signUp, signOut, and refresh methods.

## Safety boundary
- Does not write `wm_users`, `wm_session`, or any other legacy marketplace localStorage key.
- Does not set the app's global `ME` or patch `API.me()`.
- Does not enable local wallet, order, stock, or admin operations.
- `index.html` remains unchanged; this adapter is not yet loaded by the live site.
- This is a compatibility layer only, not end-to-end integration.

## Not yet verified
- No real Supabase auth user exists for an end-to-end sign-in/profile test.
- The existing UI still has local-only signup, password recovery, wallet, checkout, orders, and role-dependent admin actions.
- Email confirmation is disabled; an email address is not verified identity evidence.

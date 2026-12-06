# Current profile endpoint status

Updated: 2026-12-06

## Implemented
- Added `public.server_get_marketplace_current_profile(uuid)`, a server-only SQL function that returns profile fields, trusted role/permissions from `private.user_roles`, and wallet balance.
- The SQL function has an empty search path; EXECUTE is revoked from PUBLIC, anon, and authenticated; only service_role can execute it.
- Deployed Edge Function `current-profile` (version 1, ACTIVE, JWT verification enabled).
- The Edge Function validates the bearer token with Supabase Auth `getUser`, derives the user ID from that verified user, and calls the server-only SQL function.
- CORS is restricted to `https://playearn777.github.io`.

## Verification
- Database privilege check: anon EXECUTE=false, authenticated EXECUTE=false, service_role EXECUTE=true.
- Edge Function deployment was retrieved after deployment and confirmed ACTIVE, version 1, verify_jwt=true.
- Security advisors were run. The only findings remain six INFO notices for private service-only tables with RLS enabled and no policies.
- No registered auth users exist yet, so an authenticated end-to-end request could not be run.

## Not yet connected
- Website login/session and profile views still use browser localStorage; this endpoint is not yet called by the website.
- Do not use the old localStorage signup/login flow for real production accounts: it stores plaintext passwords and can grant the first local account main-admin status.
- No changes were made to `index.html`, the main branch, or the live GitHub Pages site.
- Do not merge or deploy the website until wallet, order, support, catalogue, and auth UI integration is implemented and tested.

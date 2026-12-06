# Secure profile setup

Edge Function `profile-setup` is deployed and ACTIVE (version 1, JWT verification enabled).
Endpoint: `https://svnhtntphdbmcyshrcgk.supabase.co/functions/v1/profile-setup`

POST with the signed-in user's Bearer access token:
```json
{"username":"your_username","display_name":"Display name","referral_code":"OPTIONAL_REF_CODE"}
```
The function validates the token with Supabase Auth and derives the profile UUID from that verified user. It does not accept a caller-supplied user ID or role. The private database function is executable only by service_role; anon and authenticated cannot execute it.

The database enforces case-insensitive username uniqueness, creates a random 10-character referral code, and attaches a valid referrer once only. Invalid or self-referral codes are rejected. No role, wallet balance, Telegram ID, or markup is accepted from the request.

## Important limits
- This endpoint is deployed but the existing website registration form is NOT connected to it.
- Supabase Auth sign-up must happen first with email/password. Then call this endpoint with the returned access token.
- Email confirmation is disabled per the user's configuration, so sign-up should return an authenticated session. Email addresses remain unverified and must not be treated as proof of identity.
- Existing browser-local accounts are not imported.
- No user exists yet, so this endpoint has not been tested with a real authenticated account.
- The existing main-branch signup function still grants the first local account main-admin privileges. Do not use the old local signup flow for real production accounts; frontend replacement is required before launch.
- The live website and main branch are unchanged.

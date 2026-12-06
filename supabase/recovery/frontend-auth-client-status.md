# Browser auth client profile integration status

Updated: 2026-12-06

## Implemented
- Pinned the browser Supabase SDK import to `@supabase/supabase-js@2.120.0`.
- Added a call to the deployed `current-profile` Edge Function using the current access token.
- Added `WMAuth.getCurrentProfile()` and `WMAuth.getAccountSnapshot()`.
- Registration now completes the secure profile setup call and then loads the server-backed profile snapshot.
- Email/password sign-in now loads the server-backed profile snapshot before returning.
- The client continues to use only the publishable key; no service-role or secret key is included.
- Profile role and permissions are loaded from the server response, not user-editable auth metadata.

## Important limitations
- This is still an isolated browser client module; it has not been imported by `index.html`.
- Existing website login, logout, account display, wallet, and order logic still rely on localStorage.
- No production user exists yet, so sign-up/sign-in and profile retrieval could not be end-to-end tested.
- Email confirmation is disabled as requested. Therefore, an email address supplied at signup is not verified proof of identity.
- The existing localStorage signup flow remains unsafe: plaintext passwords and first-local-user admin assignment. Do not use it for new production accounts.

## Verification
- Current profile Edge Function was previously verified ACTIVE with JWT verification enabled.
- SQL role table columns were checked and include `role` and `permissions`.
- SDK version 2.120.0 was checked against the npm package listing.
- No changes to `index.html`, main branch, or the live GitHub Pages site.

# Account form integration map

Updated: 2026-12-06
Source reviewed: `main:index.html` (read-only)

## Existing account screen

The unauthenticated account view is rendered by `vMe()`:
- Login username input: `#aU` (autocomplete=username)
- Signup email input: `#aE` (type=email; only shown in signup mode)
- Password input: `#aP`
- Login button calls `doLogin()`
- Signup button calls `doSignup()`
- Forgot-password button calls `forgotSheet()`

Current handlers:
- `doLogin()` calls local `login(username,password)`.
- `doSignup()` calls local `signup(username,email,password)`.
- `login()` compares plaintext password in `wm_users`.
- `signup()` writes user to local storage and grants `main` to the first local account.
- `logout()` removes `wm_session` only.
- `savePass()` checks `ME.password` and updates local plaintext password.
- `genOtp()` generates a recovery code in the browser and exposes it in the UI.
- `resetPass()` validates that browser-generated code and updates local plaintext password.

## Required form changes for Supabase

### Login
- Change `#aU` from username to email (label, autocomplete=email, input type=email).
- Call `WMServerSession.signIn({email,password})`.
- On success, store the returned trusted profile in the in-memory account state only; do not call legacy `login()`, `API.putUser()`, or write `wm_session`.
- On failure, remain logged out and show a safe error.

### Signup
- Keep username, email, password.
- Add optional referral code input, e.g. `#aR`.
- Call `WMServerSession.signUp({email,password,username,displayName,referralCode})`.
- Referral code should be read from the optional field, prefilled from the existing `wm_ref` URL capture only if the visitor has not explicitly supplied a code.
- Do not create a local user, choose a local role, or write `wm_session`.
- Supabase role is always sourced from server profile, never signup input or user metadata.

### Forgot password
- Keep email as the recovery identifier; username-only recovery cannot be securely resolved by the current Auth client.
- Replace browser OTP generation/display, mailto, Telegram deep link, and `resetPass()` with `WMAuth.requestPasswordReset(email)`.
- Do not reveal whether an email address belongs to an account.
- Password reset completion must be handled only through Supabase's verified recovery session.

### Change password
- Replace the local plaintext comparison and local storage write with `WMAuth.updatePassword(newPassword)`.
- Remove current-password comparison against `ME.password`; Supabase owns credential verification/session state.
- Require at least 8 characters consistently with the Auth client.

### Logout
- Call `WMServerSession.signOut()`; clear in-memory profile only after the auth operation succeeds (or handle expired-session cleanup safely).
- Do not rely on deleting only `wm_session`.

## Critical integration blockers

The form handlers must not be switched on independently yet:
- `refresh()` currently rehydrates `ME` from `API.me()` / `wm_session`.
- `can()`, `canEnterAdmin()`, `paintNav()`, and admin routes use the local `ME` role.
- `buy()` and `orderData()` debit local balances and create local orders.
- Deposit and withdrawal handlers mutate local wallet state.
- Markup and referral earnings are calculated and stored locally.
- Orders, messages, user lists, and admin mutations still read/write localStorage.

Therefore a login-only patch could leave trusted server users interacting with untrusted local wallet/order/admin logic. The account UI migration must be coordinated with server-backed account state and must keep money/admin actions disabled until their server endpoints and data reads are connected.

## Scope preserved
- This mapping is documentation only.
- `index.html`, catalogue arrays, seed/migration functions, products, categories, and live `main` remain unchanged.
- No PR, merge, or deployment was performed.

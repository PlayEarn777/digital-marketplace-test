# Wallet, checkout, and order migration map

Updated: 2026-12-06
Source reviewed: `main:index.html` (read-only)

## Existing client-side behavior

### Product checkout: `buy(pid)`
- Reads product from local `API.findProd(pid)`.
- Computes total using local `priceFor(p)` and global `QTY`.
- Checks local `ME.balance` and local stock.
- Deducts balance and writes user via `API.putUser(ME)`.
- Creates order object in `wm_orders`.
- Calculates referral markup profit from locally read referrer.
- Credits referrer balance/earned locally.
- Decrements stock and increments sold in local `wm_prods`.

This must be replaced with the deployed `catalog-purchase` Edge Function. The server must be the sole authority for price, stock, wallet debit, referral markup, referral credit, and order creation. Browser-generated totals or role/referrer values must not be trusted.

### Data-builder checkout: `orderData()`
- Calculates data-builder total in the browser.
- Deducts local balance.
- Creates a local `data-builder` order in `wm_orders`.
- Opens support chat.

There is no corresponding server-side data-builder purchase workflow in the reviewed backend. Do not route this through the ordinary product purchase endpoint by inventing a product ID. Keep this purchase action unavailable for Supabase-authenticated accounts until a separately specified and tested server workflow exists.

### Deposits
- `depSheet()` displays configured local payment methods, amount, and optional image proof.
- `subDep()` reads the proof into a browser data URL (under 900 KB) and writes a pending record to `wm_deps`.
- No secure upload or server submission is currently used by the website.
- Deployed `wallet-operations` supports `create_deposit`, amount, method, optional payment reference, proof storage path, and request UUID.
- Integration must upload proof to the private storage bucket first, then submit only the returned storage path. Never send a data URL as the proof path.
- Payment methods/settings still need a trusted read source. The current client local settings cannot be authoritative.

### Withdrawals
- `subWd()` deducts local balance immediately and writes a pending request to `wm_wds`.
- Deployed `wallet-operations` supports `create_withdrawal`; server-side SQL reserves balance and records the pending debit atomically.
- The client must not pre-deduct balance. It should submit a UUID request key and then refresh the server profile and wallet history.

### Orders and wallet history
- `vOrders()` reads all local orders and filters by local user ID.
- `vWallet()` reads local deposits and withdrawals and merges them in the browser.
- The deployed current-profile endpoint returns a server profile snapshot and balance, but it does not yet return orders, deposit history, withdrawal history, or payment methods.
- Add authenticated read endpoints (or narrowly scoped server RPCs) for current user's orders and wallet activity. Derive user ID from the verified JWT, never from a request body.
- Admin lists/reviews must separately enforce owner/admin role on the server; hiding tabs in the UI is not authorization.

## Required integration sequence

1. Server-backed read APIs for active catalogue categories/products, payment methods/settings, user orders, and user wallet activity.
2. Frontend data adapter that keeps existing catalogue IDs and object fields stable while using server data for authenticated actions. Preserve the original seed/catalogue source and do not run import/overwrite.
3. Replace ordinary product `buy(pid)` with `catalog-purchase`, using a fresh client UUID request key per intentional checkout attempt and retaining it across retries of that same attempt.
4. Upload deposit proof to the private bucket under the authenticated user's folder; call `wallet-operations:create_deposit`.
5. Replace withdrawal local mutations with `wallet-operations:create_withdrawal`.
6. Refresh server profile and history after each successful mutation.
7. Implement data-builder checkout only after a dedicated server-side pricing, fulfillment, stock, and transaction design is approved.
8. Migrate admin order/deposit/withdrawal review screens to authenticated server endpoints and verify admin authorization server-side.

## Important constraints

- Do not merge local `wm_users`, `wm_orders`, `wm_deps`, `wm_wds` into Supabase automatically.
- Do not trust client-provided user IDs, roles, balances, prices, markup, or referral ownership.
- Do not treat UI route hiding as a security boundary.
- Do not expose service-role credentials in browser code.
- Keep local legacy actions disabled for accounts authenticated through Supabase until their secure replacement is complete.
- No live-site change, deployment, merge, or PR was performed by this mapping.

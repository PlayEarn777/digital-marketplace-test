# Purchase and catalogue migration rules

Source reviewed: `main:index.html` (read-only). No application code or live data was changed.

## Authoritative catalogue construction

The app does not use only one product array. Its catalogue is assembled from:

1. `buildCatalog()`: maps `CAT_C` into categories (including nested subcategories and continent groups) and `CAT_P` into product objects.
2. `AI_SUBS`: adds missing AI/tool subcategories to matching categories.
3. `expandNumbers()`: expands `NUM_SUBS` and `NUM` semicolon/pipe-delimited rows into generated OTP products with IDs of the form `otp-<section>-<country slug>`.
4. `EXTRA` + `mergeExtras()`: appends products only when their IDs are not already present.
5. Device-local admin edits: `API.prods()` and `API.cats()` read localStorage; local admin additions/edits are not in the GitHub source and cannot be reconstructed from the repository alone.

The default `seed()` list is legacy fallback data and is not a substitute for the imported catalogue. Preserve `seed()`, `migrate()`, and `mergeExtras()` unchanged.

## Category/product fields to preserve

Category objects include `id`, `icon`, bilingual `name`, bilingual `desc`, `subs` (with `id`, bilingual `name`, `cont`), and `conts` (with `id`, `icon`, bilingual `name`).

Product objects include `id`, `cat`, `sub`, bilingual `name` and `desc`, `price`, `stock`, `delivery`, `icon`, `img`, `cont`, `flag`, `code`, `country`, `age`, `sold`, `hot`, `new`; generated OTP products also set `otp`.

Keep stable IDs and all existing fields in the JSONB `data` column. Do not rename or regenerate existing IDs. Do not overwrite existing database rows on a repeat import. Product rows need explicit source/version metadata or a migration marker to distinguish initial catalogue import from later admin changes.

## Existing purchase pricing and referral behavior

- `referrerOf(u)` resolves `u.refBy` against another user's `ref` code.
- `activeMarkup()` reads the referrer's `markup`, not the buyer's markup.
- `priceFor(p)` adds that markup percentage to the official product price and rounds to two decimals.
- `buy(pid)` calculates total from displayed price and quantity, checks the buyer's local balance and stock, and creates a processing order.
- The order stores `id, uid, uname, pid, pname, qty, price, total, official, profit, refBy, refTo, status, created`.
- Referral profit is `max(0, (paid unit price - official unit price) * qty)`; it is credited to the referrer's local `balance` and `earned`.
- The buyer's local balance is debited; local product stock is reduced and `sold` increased.
- `orderData()` is a separate data-builder order flow (PID `data-builder`), with its own service/country/tier/gender selection, and must not be merged into standard product checkout.

## Secure implementation requirements

1. Never accept client-supplied price, total, official price, markup, profit, buyer ID, referrer ID, or order status as authoritative.
2. Authenticate the user in the Edge Function and derive the user UUID from the verified JWT.
3. Load active product JSON and lock its row; validate integer quantity, stock, and a positive/valid price.
4. Lock wallet row(s) in a consistent order; verify buyer funds.
5. Resolve referral code from server-stored profile/referral relationships and load the referrer's server-controlled markup. Validate markup against the existing `resMax` setting and reseller-enabled setting once those settings have been migrated.
6. Compute rounded unit price, total, official amount, and referral profit on the server.
7. In one database transaction: debit buyer wallet, insert purchase ledger entry, decrement stock/increment sold, insert order with preserved business fields, and credit referral earnings if applicable.
8. Require a UUID idempotency key; duplicate retries return the original order and must not charge twice.
9. Keep data-builder checkout as a separate server operation after its complete pricing and delivery rules are inspected.
10. Do not enable purchases until catalogue migration and reseller/settings migration are complete.

## Data migration boundary

Supabase `catalog_categories` and `catalog_products` currently have zero rows. GitHub source contains the baked-in catalogue definitions, but localStorage may contain later admin changes and cannot be fetched centrally from GitHub. The migration must be additive and reviewable; never run a blanket overwrite/import against user devices or existing catalogue records.

## Current scope

This document records inspected rules only. No catalogue rows were inserted, no purchase RPC was created, no frontend files were changed, and the live website remains unchanged.

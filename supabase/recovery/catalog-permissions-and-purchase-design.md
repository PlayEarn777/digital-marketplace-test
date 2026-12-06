# Catalog permissions audit

Captured from live project `svnhtntphdbmcyshrcgk` on 2026-12-06.
Read-only audit. No grants, policies, or catalog data were changed.

## Current state

Both `public.catalog_categories` and `public.catalog_products`:
- Have Row Level Security enabled.
- Have public SELECT policies for anon/authenticated limited to active rows,
  with private.is_admin() also able to read inactive rows.
- Have authenticated ALL policies for INSERT/UPDATE/DELETE requiring
  private.is_admin() in both USING and WITH CHECK.

The current table-level grants for each table include:
`SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER`
for each of `anon`, `authenticated`, and `service_role`.

Both tables currently contain zero rows.

## Security finding

RLS controls row-level operations. It does not provide row-level protection
against TRUNCATE. The broad TRUNCATE grant to anon and authenticated is
therefore a privilege concern and should be removed. REFERENCES and TRIGGER
are also broader than needed for normal browser clients.

## Why no immediate grant change was made

The existing admin catalog policy allows authenticated admins to perform
catalog writes directly. Removing INSERT/UPDATE/DELETE privileges would disable
that path if any existing or future frontend uses it.

Before changing grants, route all catalog management through an authenticated
server-side admin endpoint (or a carefully scoped alternative), verify the
admin workflow, then reduce browser grants to the minimum required:
- anon: SELECT only
- authenticated: SELECT only, if all writes are server mediated
- service_role: server-side privileges as required

Do not grant TRUNCATE to anon or authenticated. Do not rely on RLS to protect it.

## Purchase backend design gate

Before implementing checkout, inspect the existing app's exact product and
order fields and preserve its product/category records. A server-side purchase
operation should:
1. Authenticate the caller from a verified Supabase access token.
2. Read authoritative product price, stock, and active state from the server
   catalogue, never accept client-supplied price or total as authoritative.
3. Lock the relevant product and wallet rows in a consistent order.
4. Re-check stock and wallet balance inside one database transaction.
5. Apply the current marketplace markup/referral rules on the server only after
   their exact semantics are confirmed from the existing app.
6. Create the order, decrement stock, debit wallet, and write the ledger entry
   atomically with an idempotency key.
7. Return a minimal order result; never expose service-role credentials.

No purchase RPC, Edge Function, or frontend changes were made in this audit.

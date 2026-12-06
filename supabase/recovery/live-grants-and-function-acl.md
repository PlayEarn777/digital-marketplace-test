# Live Supabase grants and function ACL audit

Captured from project `svnhtntphdbmcyshrcgk` on 2026-12-06.
Read-only inspection only. No database permissions or functions were changed.

## Function ownership and EXECUTE ACL

All listed functions are owned by `postgres`.

| Function | SECURITY DEFINER | EXECUTE granted to |
|---|---:|---|
| `private.claim_initial_marketplace_owner(uuid)` | yes | postgres, service_role |
| `private.handle_new_user()` | yes | postgres only |
| `private.is_admin()` | yes | postgres, authenticated |
| `private.prevent_wallet_direct_mutation()` | no | PUBLIC (default), postgres |
| `private.set_updated_at()` | no | PUBLIC (default), postgres |
| `public.claim_initial_marketplace_owner()` | yes | postgres, service_role |
| `public.server_create_deposit(uuid,numeric,text,text,text)` | yes | postgres, service_role |
| `public.server_create_deposit(uuid,numeric,text,text,text,uuid)` | yes | postgres, service_role |
| `public.server_create_withdrawal(uuid,numeric,text,text)` | yes | postgres, service_role |
| `public.server_create_withdrawal(uuid,numeric,text,text,uuid)` | yes | postgres, service_role |
| `public.server_review_deposit(uuid,uuid,text)` | yes | postgres, service_role |
| `public.server_review_withdrawal(uuid,uuid,text)` | yes | postgres, service_role |

The `PUBLIC` entry for the two trigger helper functions is PostgreSQL's default
EXECUTE ACL. Both functions return `trigger`; they are used by triggers and are
not ordinary callable RPC endpoints. Keep their schemas unexposed.

## Table grants observed

- `private.api_rate_limits`, `private.marketplace_bootstrap_state`,
  `private.password_recovery_challenges`, `private.telegram_accounts`, and
  `private.telegram_link_challenges`: direct table privileges are granted to
  `service_role` (including SELECT/INSERT/UPDATE/DELETE). No anon/authenticated
  grants were present.
- `private.user_roles`: no direct anon, authenticated, or service_role table
  grant was listed. Access is performed by narrowly scoped server-owned
  SECURITY DEFINER helpers.
- `public.catalog_categories` and `public.catalog_products`: anon,
  authenticated, and service_role have table-level DML privileges. RLS remains
  the row-level boundary: public read is limited to active records, and writes
  require the private admin predicate. Review this broad SQL grant surface
  before any future API exposure changes; do not remove grants without testing
  the current catalog read path.
- `public.deposits`, `orders`, `profiles`, `support_threads`,
  `wallet_accounts`, `wallet_transactions`, and `withdrawals`: authenticated
  has SELECT only; service_role has server-side table privileges.
- `public.support_messages`: authenticated has SELECT and INSERT; RLS limits
  reads to own thread/admin and inserts to own thread with sender_id = auth.uid().
- `public.marketplace_settings`: authenticated has SELECT/INSERT/UPDATE/DELETE
  table grants, with each RLS policy requiring private.is_admin(); service_role
  also has server-side privileges.

RLS and SQL grants are separate controls. Never infer safety from grants alone.
The policy inventory is in `live-security-inventory.md`.

## Owner-claim function review

The current `private.claim_initial_marketplace_owner(uuid)` body contains:

```sql
if auth.role() is distinct from 'service_role' then
  raise exception 'Service role required';
end if;
```

It is a SECURITY DEFINER function with an empty search_path. Its EXECUTE ACL is
restricted to `service_role` and `postgres`; the public-facing Edge Function
also verifies a user access token and a separate OWNER_BOOTSTRAP_SECRET before
calling it with the service client.

### Do not blindly replace auth.role() with current_user

Inside a SECURITY DEFINER function, `current_user` is the function owner
(`postgres` here), not the JWT caller. Replacing the check with
`current_user = 'service_role'` would therefore be incorrect and could turn
the check into a check that always passes for this function's owner.

Supabase's current guidance to replace `auth.role()` with a policy `TO`
clause applies to RLS policy role selection; it is not a drop-in replacement
inside a PL/pgSQL function body. The function still needs a deliberate caller
identity check if retained. A candidate is checking the request JWT role claim
directly (for example via the supported request claim setting), but this must
be validated against current Supabase documentation and tested with both a
service-role request and a non-service-role request before any production
change. The existing EXECUTE ACL is an additional critical boundary.

**Decision:** no function change is made in this audit. Preserve the current
working restriction until a tested replacement is ready. Do not expose either
owner-claim RPC to anon or authenticated.

## Follow-up review items

1. Inspect column-level grants on `public.profiles`, especially
   `telegram_id`, because table-level privilege output does not show every
   column-level REVOKE/GRANT.
2. Review broad table DML grants on catalog tables against Data API exposure
   settings; RLS currently supplies the row restriction.
3. Consider dropping obsolete 5-argument deposit and 4-argument withdrawal
   RPC overloads only after dependency checks. They are service_role-only but
   the current Edge Function uses request-key overloads.
4. Do not run destructive grant changes or production function replacements
   as part of this archival step.

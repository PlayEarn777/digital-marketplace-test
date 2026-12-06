# Live Supabase security inventory

Captured from project `svnhtntphdbmcyshrcgk` on 2026-12-06.
This is a documentation snapshot, not a migration. It contains no user rows,
tokens, API keys, or secret values.

## Row-level security policies observed

### public.catalog_categories
- SELECT `catalog_categories_public_read`: roles anon, authenticated; active rows or private.is_admin().
- ALL `catalog_categories_admin_write`: authenticated; USING and WITH CHECK private.is_admin().

### public.catalog_products
- SELECT `catalog_products_public_read`: roles anon, authenticated; active rows or private.is_admin().
- ALL `catalog_products_admin_write`: authenticated; USING and WITH CHECK private.is_admin().

### public.deposits
- SELECT `deposits_read_owner_or_admin`: authenticated; user_id = auth.uid() OR private.is_admin().
- No direct client insert/update/delete policy; creation and review use the wallet-operations Edge Function.

### public.marketplace_settings
- SELECT `settings_admin_select`: authenticated; private.is_admin().
- INSERT `settings_admin_insert`: authenticated; WITH CHECK private.is_admin().
- UPDATE `settings_admin_update`: authenticated; USING and WITH CHECK private.is_admin().
- DELETE `settings_admin_delete`: authenticated; USING private.is_admin().
- No public read policy.

### public.orders
- SELECT `orders_read_owner_or_admin`: authenticated; user_id = auth.uid() OR private.is_admin().
- No direct client write policy was present at capture time.

### public.profiles
- SELECT `profiles_read_self_or_admin`: authenticated; id = auth.uid() OR private.is_admin().
- UPDATE `profiles_update_self`: authenticated; USING and WITH CHECK id = auth.uid().
- The column-level grant revoking authenticated updates to telegram_id was separately applied; inspect live grants before reproducing.

### public.support_threads
- SELECT `support_threads_read_owner_or_admin`: authenticated; user_id = auth.uid() OR private.is_admin().
- No direct client insert/update/delete policy was present at capture time.

### public.support_messages
- SELECT `support_messages_read_owner_or_admin`: authenticated; message belongs to a thread owned by auth.uid(), or private.is_admin().
- INSERT `support_messages_insert_own_thread`: authenticated; sender_id = auth.uid() and parent thread belongs to auth.uid().
- No direct client update/delete policy was present at capture time.

### public.wallet_accounts
- SELECT `wallet_read_self_or_admin`: authenticated; user_id = auth.uid() OR private.is_admin().
- No direct client write policy. A trigger also blocks direct anon/authenticated mutations.

### public.wallet_transactions
- SELECT `wallet_transactions_read_self_or_admin`: authenticated; user_id = auth.uid() OR private.is_admin().
- No direct client write policy. A trigger also blocks direct anon/authenticated mutations.

### public.withdrawals
- SELECT `withdrawals_read_owner_or_admin`: authenticated; user_id = auth.uid() OR private.is_admin().
- No direct client insert/update/delete policy; requests and review use the wallet-operations Edge Function.

### private schema
RLS was enabled on all private tables. No user-facing policies were present for:
`api_rate_limits`, `marketplace_bootstrap_state`,
`password_recovery_challenges`, `telegram_accounts`,
`telegram_link_challenges`, and `user_roles`.
These are intended for trusted server-side access only. Do not add public policies
just to silence the informational RLS advisor notices.

### storage.objects
- SELECT `marketplace_read_own_or_admin`: authenticated; bucket_id is
  `marketplace-private` and first folder segment is auth.uid(), or caller is admin.
- INSERT `marketplace_upload_own_folder`: authenticated; bucket_id is
  `marketplace-private` and first folder segment is auth.uid().
- No UPDATE/DELETE policy was present in the captured policy list.

## Storage bucket

- id/name: `marketplace-private`
- public: false
- max file size: 10,485,760 bytes (10 MiB)
- allowed MIME types: image/jpeg, image/png, image/webp, application/pdf,
  text/plain, application/zip

## Triggers and functions observed

### Auth signup trigger
`auth.users` AFTER INSERT trigger `on_auth_user_created_marketplace`
executes `private.handle_new_user()`. The function creates, if absent:
- public.profiles row (username candidate from signup metadata, email local part,
  or generated user-id prefix)
- public.wallet_accounts row
- private.user_roles row with role customer

### updated_at triggers
BEFORE UPDATE triggers on public.orders, public.profiles, public.support_threads
execute `private.set_updated_at()`.

### wallet protection triggers
BEFORE INSERT/UPDATE/DELETE triggers on public.wallet_accounts and
public.wallet_transactions execute `private.prevent_wallet_direct_mutation()`.
The function raises an exception for current_user anon or authenticated.
Trusted server-side operations are expected to use the service-role Edge Function.

### private.is_admin()
Stable SECURITY DEFINER SQL function with empty search_path. Returns true only
when auth.uid() has private.user_roles.role owner or admin.

### private.claim_initial_marketplace_owner(uuid)
SECURITY DEFINER, empty search_path, advisory transaction lock. It checks the
caller role using auth.role() = service_role, verifies the target auth user,
and only permits a single initial owner claim using private.marketplace_bootstrap_state.
It assigns owner permissions and records claimed_user_id.
**Review note:** the current function uses deprecated auth.role() according to
the Supabase security guidance. Do not weaken or expose this function. Replace
the deprecated role check only in a separately reviewed migration after
verifying the supported service-role check. The Edge Function also requires the
private OWNER_BOOTSTRAP_SECRET and a valid user session.

### Other functions
- private.handle_new_user()
- private.set_updated_at()
- private.prevent_wallet_direct_mutation()
- public.server_create_deposit(...): legacy 5-argument overload and current
  6-argument request-key overload.
- public.server_create_withdrawal(...): legacy 4-argument overload and current
  5-argument request-key overload.
- public.server_review_deposit(uuid, uuid, text)
- public.server_review_withdrawal(uuid, uuid, text)

The server_* wallet RPCs are SECURITY DEFINER with empty search_path and are
restricted to service_role EXECUTE. They validate amounts and state transitions;
the request-key overloads make deposit/withdrawal creation idempotent. Withdrawal
creation reserves funds; rejection restores them. Admin review checks private.user_roles.

## Important restoration cautions

1. This is an observed inventory, not an executable migration.
2. Policy predicates above are transcribed from pg_policies. Re-check all grants,
   column privileges, policies, function ownership, and function EXECUTE grants
   on the target project before restoring.
3. The old public.claim_initial_marketplace_owner() function is obsolete and its
   authenticated EXECUTE privilege was revoked. Do not re-enable it.
4. Two legacy wallet RPC overloads remain in the database but should not be used
   by the current Edge Function. Both legacy and current RPCs were restricted
   to service_role at capture time.
5. The owner bootstrap and wallet Edge Function source are archived alongside
   this inventory. Secrets must be configured separately in Supabase and must
   never be committed to Git.
6. No product/category catalogue rows or user records are included.

# Profile column-level privilege audit

Captured from live Supabase project `svnhtntphdbmcyshrcgk` on 2026-12-06.
Read-only inspection only; no grants or data were changed.

For `public.profiles`:

- `authenticated` has SELECT on all listed columns.
- `authenticated` has UPDATE on `username` only.
- `authenticated` does NOT have UPDATE on `telegram_id`,
  `display_name`, `referral_code`, `id`, `created_at`, or `updated_at`.
- `service_role` has server-side INSERT/SELECT/UPDATE and related table
  privileges on the listed profile columns.
- No anon column privileges were listed.

This confirms the column-level protection for `telegram_id`: normal
authenticated clients cannot change it through a direct Data API update.
The RLS UPDATE policy still restricts a user to their own profile row.

No change is required for this item based on the inspected grants.

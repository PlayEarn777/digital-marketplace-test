# Supabase recovery snapshot

This folder records a reconstruction from the live Supabase project for the
Wholesale Market Worldwide app. It is a recovery aid, not a replacement for
the original migration files.

## Live migration ledger observed on 2026-12-06

| Version | Migration name |
|---|---|
| 20261205215918 | secure_marketplace_foundation |
| 20261205215935 | tighten_wallet_and_performance |
| 20261205220411 | secure_initial_owner_claim |
| 20261205222429 | marketplace_catalog_identity_and_bootstrap |
| 20261205223123 | wallet_server_operations |
| 20261205223140 | wallet_request_idempotency |
| 20261205223221 | withdrawal_idempotency_locking |

Supabase's migration history retained these version/name records, but did not
provide the original SQL file bodies. Therefore the original seven historical
files cannot be faithfully recovered from the ledger alone.

## Files

- `live-schema-tables.sql`: table columns, constraints, secondary indexes, and
  RLS enablement reconstructed from PostgreSQL catalog metadata on 2026-12-06.

## Important limitations

The SQL snapshot is deliberately labelled archival and is **not safe to apply
as-is**. It does not recreate policy expressions, grants, stored function
bodies, triggers, Storage bucket/policies, Auth settings, Edge Function source
or secrets. It contains no user records and no credentials. The original
catalogue products/categories were not migrated into Supabase at the time of
the snapshot.

Do not rename this snapshot as one of the historical migrations or add it to
the Supabase migration ledger. For a fresh environment, create reviewed,
ordered migrations from the actual object definitions and test them in a
separate project before deployment. Keep Edge Function secrets out of Git.

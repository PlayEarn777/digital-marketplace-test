# Secure catalogue read status

Updated: 2026-12-06

## Database access tightened and verified

- Both `public.catalog_categories` and `public.catalog_products` have RLS enabled.
- Anonymous read policies (`TO anon`) expose active rows only and do not call the private admin helper.
- Authenticated read policies (`TO authenticated`) expose active rows and allow inactive rows only when the existing `private.is_admin()` check passes.
- Removed unnecessary table privileges from `anon` and `authenticated`; they now have SELECT only on these two catalogue tables.
- Verified grants after change: no public INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, or TRIGGER privileges remain.
- Tested reads under both database roles; both could query the tables successfully. Current counts are 0 categories and 0 products.
- No seed data was imported, modified, or overwritten.

## Frontend read adapter

- `supabase/frontend/auth-client.js` exposes `WMAuth.getCatalog()`.
- Reads active categories and products using the existing publishable-key Supabase client and RLS.
- Pages through results in batches of 500.
- Preserves database IDs as authoritative IDs; product `cat` is mapped from the `category_id` column.
- Products linked to inactive/missing categories are omitted from the returned active catalogue.
- No service-role key or privileged Edge Function is used for public catalogue reads.

## Not yet integrated or tested end-to-end

- The adapter file is not loaded by `index.html`; the live UI is not wired.
- Catalogue tables are empty, so the method currently returns empty arrays until the catalogue is deliberately imported.
- Existing seed arrays and product/category IDs in `main/index.html` remain unchanged.
- Local admin edits on individual devices cannot be recovered centrally from GitHub.
- No import/overwrite operation was run.
- GitHub Pages main branch and live website remain unchanged.

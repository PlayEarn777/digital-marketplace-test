# Canonical catalogue import status

- Source: `index.html` from GitHub `main`.
- Source blob SHA: `5ad5d3c09429cddd0c9a3a1c7d63a7683c9b91b8`.
- Source-of-truth choice: user approved the original GitHub `main` catalogue on 2026-12-06.
- Imported into Supabase project `svnhtntphdbmcyshrcgk`.
- Categories: 18.
- Products: 417 (including 293 generated country OTP products, 119 NEWP products and 5 EXTRA products).
- Duplicate product IDs in extracted payload: 0.
- Products with missing category: 0.
- Pre-import catalog tables were empty.
- Import uses `ON CONFLICT DO NOTHING`; it does not overwrite existing rows.
- Product/category row counts verified after import.
- RLS read tests: anon and authenticated roles each returned all 18 categories and 417 products.
- No changes to website `index.html`, GitHub `main`, or live GitHub Pages site.
- Device-local edits from users' browsers are not included.
- Frontend still needs integration; catalogue is in Supabase but not yet displayed by the live site.

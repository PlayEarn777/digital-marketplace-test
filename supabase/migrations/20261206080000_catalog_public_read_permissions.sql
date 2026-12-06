-- Least-privilege public catalogue reads.
-- Keep anonymous reads separate from the authenticated admin check.
revoke all privileges on table public.catalog_categories from anon, authenticated;
revoke all privileges on table public.catalog_products from anon, authenticated;
grant select on table public.catalog_categories to anon, authenticated;
grant select on table public.catalog_products to anon, authenticated;

drop policy if exists catalog_categories_public_read on public.catalog_categories;
drop policy if exists catalog_products_public_read on public.catalog_products;

create policy catalog_categories_anon_read
on public.catalog_categories for select to anon
using (is_active);

create policy catalog_categories_authenticated_read
on public.catalog_categories for select to authenticated
using (is_active or (select private.is_admin()));

create policy catalog_products_anon_read
on public.catalog_products for select to anon
using (is_active);

create policy catalog_products_authenticated_read
on public.catalog_products for select to authenticated
using (is_active or (select private.is_admin()));

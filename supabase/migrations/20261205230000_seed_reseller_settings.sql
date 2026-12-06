-- Seed the server-side reseller rules to match the current website defaults.
-- Existing row values are preserved; this is intentionally insert-only.
insert into public.marketplace_settings(key,value)
values ('reseller_settings', jsonb_build_object(
  'resellerOn', true,
  'resMax', 30,
  'refBonus', 0.50,
  'refPercent', 5
))
on conflict (key) do nothing;

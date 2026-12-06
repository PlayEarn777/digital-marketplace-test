-- Server-only current account snapshot for authenticated marketplace sessions.
create or replace function public.server_get_marketplace_current_profile(p_user_id uuid)
returns jsonb language sql security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name,
    'referral_code', p.referral_code, 'referred_by', p.referred_by,
    'reseller_markup', p.reseller_markup, 'earned_total', p.earned_total,
    'created_at', p.created_at, 'role', coalesce(r.role, 'customer'),
    'permissions', coalesce(to_jsonb(r.permissions), '[]'::jsonb),
    'balance', coalesce(w.balance, 0), 'currency', 'USD'
  )
  from public.profiles p
  left join private.user_roles r on r.user_id = p.id
  left join public.wallet_accounts w on w.user_id = p.id
  where p.id = p_user_id
$$;
revoke all on function public.server_get_marketplace_current_profile(uuid) from public;
revoke all on function public.server_get_marketplace_current_profile(uuid) from anon, authenticated;
grant execute on function public.server_get_marketplace_current_profile(uuid) to service_role;

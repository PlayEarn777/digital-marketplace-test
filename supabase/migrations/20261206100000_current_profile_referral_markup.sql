-- Return the authenticated buyer's effective referral markup for accurate checkout display.
-- Computed from the buyer's trusted referrer profile and server reseller settings.
create or replace function public.server_get_marketplace_current_profile(p_user_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'id', p.id,
    'username', p.username,
    'display_name', p.display_name,
    'referral_code', p.referral_code,
    'referred_by', p.referred_by,
    'reseller_markup', p.reseller_markup,
    'referral_markup', case
      when coalesce((select (ms.value->>'resellerOn')::boolean from public.marketplace_settings ms where ms.key='reseller_settings'), true)
      then least(greatest(coalesce((select rp.reseller_markup from public.profiles rp where rp.id=p.referred_by),0),0),
        coalesce((select (ms.value->>'resMax')::numeric from public.marketplace_settings ms where ms.key='reseller_settings'),30))
      else 0 end,
    'earned_total', p.earned_total,
    'created_at', p.created_at,
    'role', coalesce(r.role, 'customer'),
    'permissions', coalesce(to_jsonb(r.permissions), '[]'::jsonb),
    'balance', coalesce(w.balance, 0),
    'currency', 'USD'
  )
  from public.profiles p
  left join private.user_roles r on r.user_id=p.id
  left join public.wallet_accounts w on w.user_id=p.id
  where p.id=p_user_id
$function$;

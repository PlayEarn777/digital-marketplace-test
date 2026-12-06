create or replace function public.server_get_marketplace_account_activity(
  p_user_id uuid,
  p_limit integer default 50
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
  v_result jsonb;
begin
  if p_user_id is null then
    raise exception 'User is required';
  end if;

  select jsonb_build_object(
    'orders', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (
        select id, order_code, items, subtotal, total, currency, status,
               delivery_data, created_at, updated_at
        from public.orders
        where user_id = p_user_id
        order by created_at desc
        limit v_limit
      ) x
    ), '[]'::jsonb),
    'deposits', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (
        select id, amount, currency, payment_method, payment_reference,
               proof_path, status, reviewed_at, created_at
        from public.deposits
        where user_id = p_user_id
        order by created_at desc
        limit v_limit
      ) x
    ), '[]'::jsonb),
    'withdrawals', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (
        select id, amount, currency, payment_method, destination,
               status, reviewed_at, created_at
        from public.withdrawals
        where user_id = p_user_id
        order by created_at desc
        limit v_limit
      ) x
    ), '[]'::jsonb),
    'transactions', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (
        select id, amount, transaction_type, status, reference,
               description, created_at
        from public.wallet_transactions
        where user_id = p_user_id
        order by created_at desc
        limit v_limit
      ) x
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.server_get_marketplace_account_activity(uuid, integer) from public;
revoke all on function public.server_get_marketplace_account_activity(uuid, integer) from anon, authenticated;
grant execute on function public.server_get_marketplace_account_activity(uuid, integer) to service_role;
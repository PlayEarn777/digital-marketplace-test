-- Secure profile initialization for Supabase Auth users.
create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username))
  where username is not null and length(trim(username)) > 0;

create or replace function private.initialize_marketplace_profile(
  p_user_id uuid,
  p_username text,
  p_display_name text default null,
  p_referral_code text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_referrer_id uuid;
  v_own_code text;
  v_ref_code text;
begin
  if p_user_id is null then raise exception 'Invalid account' using errcode='22023'; end if;
  if p_username is null or length(trim(p_username)) < 3 or length(trim(p_username)) > 32
     or trim(p_username) !~ '^[A-Za-z0-9_]+$' then
    raise exception 'Username must be 3-32 letters, numbers or underscores' using errcode='22023';
  end if;
  select * into v_profile from public.profiles where id=p_user_id for update;
  if not found then raise exception 'Profile not found' using errcode='P0002'; end if;
  if exists(select 1 from public.profiles p where lower(p.username)=lower(trim(p_username)) and p.id<>p_user_id) then
    raise exception 'Username already taken' using errcode='23505';
  end if;
  v_own_code := v_profile.referral_code;
  if v_own_code is null or length(trim(v_own_code))=0 then
    loop
      v_own_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
      exit when not exists(select 1 from public.profiles p where p.referral_code=v_own_code);
    end loop;
  end if;
  v_ref_code := upper(trim(coalesce(p_referral_code,'')));
  if v_profile.referred_by is null and v_ref_code <> '' then
    select p.id into v_referrer_id from public.profiles p
      where upper(p.referral_code)=v_ref_code and p.id<>p_user_id;
    if v_referrer_id is null then raise exception 'Referral code is invalid' using errcode='22023'; end if;
  end if;
  update public.profiles set username=trim(p_username),
    display_name=nullif(trim(coalesce(p_display_name,'')),''),
    referral_code=v_own_code,
    referred_by=coalesce(referred_by,v_referrer_id),
    updated_at=now()
  where id=p_user_id;
  return jsonb_build_object('ok',true,'referral_code',v_own_code,
    'referred',v_referrer_id is not null or v_profile.referred_by is not null);
end;
$$;
revoke all on function private.initialize_marketplace_profile(uuid,text,text,text) from public,anon,authenticated;
grant execute on function private.initialize_marketplace_profile(uuid,text,text,text) to service_role;

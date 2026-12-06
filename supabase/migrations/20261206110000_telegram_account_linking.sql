create or replace function public.server_create_telegram_link_challenge(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_token text; v_count integer; v_linked boolean;
begin
 if p_user_id is null or not exists(select 1 from auth.users where id=p_user_id) then raise exception 'Account not found'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text,0));
 select exists(select 1 from private.telegram_accounts where user_id=p_user_id) into v_linked;
 if v_linked then raise exception 'Telegram account is already linked'; end if;
 select count(*) into v_count from private.telegram_link_challenges where user_id=p_user_id and created_at>now()-interval '10 minutes';
 if v_count>=3 then raise exception 'Too many link attempts; try again later'; end if;
 delete from private.telegram_link_challenges where user_id=p_user_id and (expires_at<now() or consumed_at is not null);
 v_token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into private.telegram_link_challenges(user_id,token_hash,expires_at)
 values(p_user_id,encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),now()+interval '10 minutes');
 return jsonb_build_object('token',v_token,'expires_at',now()+interval '10 minutes');
end; $$;
revoke all on function public.server_create_telegram_link_challenge(uuid) from public,anon,authenticated;
grant execute on function public.server_create_telegram_link_challenge(uuid) to service_role;
create or replace function public.server_get_telegram_link_status(p_user_id uuid)
returns jsonb language sql stable security definer set search_path=''
as $$ select coalesce((select jsonb_build_object('linked',true,'telegram_username',telegram_username,'linked_at',linked_at) from private.telegram_accounts where user_id=p_user_id),jsonb_build_object('linked',false)); $$;
revoke all on function public.server_get_telegram_link_status(uuid) from public,anon,authenticated;
grant execute on function public.server_get_telegram_link_status(uuid) to service_role;
create or replace function public.server_consume_telegram_link_challenge(p_token text,p_telegram_id text,p_username text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid; v_name text;
begin
 if p_token is null or length(p_token)<>64 or p_token !~ '^[a-f0-9]{64}$' or p_telegram_id is null or p_telegram_id !~ '^[0-9]{1,24}$' then return jsonb_build_object('linked',false); end if;
 select user_id into v_user_id from private.telegram_link_challenges where token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex') and consumed_at is null and expires_at>now() for update;
 if v_user_id is null then return jsonb_build_object('linked',false); end if;
 v_name:=nullif(left(coalesce(p_username,''),64),'');
 begin
  insert into private.telegram_accounts(user_id,telegram_id,telegram_username,linked_at) values(v_user_id,p_telegram_id,v_name,now())
  on conflict(user_id) do update set telegram_id=excluded.telegram_id,telegram_username=excluded.telegram_username,linked_at=now();
  update public.profiles set telegram_id=p_telegram_id,updated_at=now() where id=v_user_id;
 exception when unique_violation then return jsonb_build_object('linked',false,'reason','telegram_already_linked');
 end;
 update private.telegram_link_challenges set consumed_at=now() where token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 return jsonb_build_object('linked',true);
end; $$;
revoke all on function public.server_consume_telegram_link_challenge(text,text,text) from public,anon,authenticated;
grant execute on function public.server_consume_telegram_link_challenge(text,text,text) to service_role;
create or replace function public.server_is_wallet_admin(p_user_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select private.is_wallet_admin(p_user_id); $$;
revoke all on function public.server_is_wallet_admin(uuid) from public,anon,authenticated;
grant execute on function public.server_is_wallet_admin(uuid) to service_role;
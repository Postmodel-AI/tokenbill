-- Run after guest-sharing.sql. Store only SHA-256 of a random 256-bit server key.
begin;
create table if not exists tokenbill_private.gateway (
 singleton boolean primary key check(singleton),
 fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$')
);
alter table tokenbill_private.gateway enable row level security;
revoke all on tokenbill_private.gateway from public,anon,authenticated;
create or replace function public.tokenbill_gateway(op text, args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 credential text := current_setting('request.headers',true)::jsonb->>'x-tokenbill-key';
 actor uuid := auth.uid();
 result jsonb;
begin
 if length(credential) is distinct from 64 or not exists(
  select 1 from tokenbill_private.gateway where fingerprint=encode(sha256(convert_to(credential,'UTF8')),'hex')
 ) then raise insufficient_privilege; end if;
 case op
 when 'tokenbill_request_limit' then
  perform public.tokenbill_request_limit(args->>'p_key',(args->>'p_limit')::int);
 when 'tokenbill_report_entry' then
  perform public.tokenbill_report_entry((args->>'p_id')::uuid,args->>'p_reporter',args->>'p_reason');
 when 'tokenbill_leaderboard_v3' then
  select jsonb_agg(to_jsonb(r) order by r.rank,r.id) into result from public.tokenbill_leaderboard_v3(
   (args->>'p_year')::int,args->>'p_scope',args->>'p_pricing',args->>'p_metric') r;
 when 'tokenbill_receipt_owned' then
  select jsonb_agg(to_jsonb(r)) into result from public.tokenbill_receipt_owned((args->>'p_id')::uuid) r;
 else
  if actor is null or (args->>'p_owner')::uuid is distinct from actor then raise insufficient_privilege; end if;
  case op
  when 'tokenbill_publish_v3' then result:=public.tokenbill_publish_v3(actor,args->'p_payload');
  when 'tokenbill_publish_legacy' then result:=public.tokenbill_publish_legacy(actor,args->'p_payload');
  when 'tokenbill_mine_owned' then
   select jsonb_agg(to_jsonb(r)) into result from public.tokenbill_mine_owned(actor,(args->>'p_year')::int) r;
  when 'tokenbill_delete_owned' then perform public.tokenbill_delete_owned(actor,(args->>'p_id')::uuid);
  else raise insufficient_privilege;
  end case;
 end case;
 return coalesce(result,'[]'::jsonb);
end $$;
revoke all on function public.tokenbill_gateway(text,jsonb) from public;
grant execute on function public.tokenbill_gateway(text,jsonb) to anon,authenticated;
commit;

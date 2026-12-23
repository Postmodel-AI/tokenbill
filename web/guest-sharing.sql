-- Apply after supabase.sql. Additive; the original tables/owned rows remain.
begin;
create table if not exists tokenbill_private.entries_v3(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id) on delete cascade,
 year int not null,scope text not null check(scope in ('personal','team')),
 pricing_version text not null,usage_version text not null,metric text not null check(metric in ('tokens','api-value')),
 payload jsonb not null,handle text not null check(length(handle) between 1 and 32),avatar_id text not null,
 total_tokens bigint not null check(total_tokens>0),api_cost_usd numeric(22,10) check(api_cost_usd>=0),
 tier int check(tier between 1 and 8),tier_name text,roast text,
 coverage_start date not null,coverage_end date not null,public_receipt boolean not null,listed boolean not null,
 updated_at timestamptz not null default now(),
 unique(owner_id,year,scope,usage_version),
 check(coverage_start<=coverage_end and extract(year from coverage_start)=year and extract(year from coverage_end)=year),
 check(public_receipt or listed),check(metric<>'api-value' or api_cost_usd is not null)
);
alter table tokenbill_private.entries_v3 enable row level security;
revoke all on tokenbill_private.entries_v3 from public,anon,authenticated;
grant all on tokenbill_private.entries_v3 to service_role;
create index if not exists tokenbill_rank_tokens_v3 on tokenbill_private.entries_v3(year,scope,total_tokens desc) where listed;
create index if not exists tokenbill_rank_api_v3 on tokenbill_private.entries_v3(year,scope,usage_version,metric,pricing_version,api_cost_usd desc) where listed and api_cost_usd is not null;
alter table tokenbill_private.entries add column if not exists superseded boolean not null default false;
create or replace view tokenbill_private.rank_entries as
 select id,owner_id,year,scope,pricing_version,usage_version,metric,handle,avatar_id,total_tokens,api_cost_usd,tier,tier_name,roast,coverage_start,coverage_end,public_receipt,listed,updated_at from tokenbill_private.entries_v3
 union all
 select e.id,e.owner_id,e.year,e.scope,e.pricing_version,'recorded-tokens-v1'::text,'api-value'::text,e.handle,e.avatar_id,e.total_tokens,e.api_cost_usd,e.tier,e.tier_name,e.roast,e.coverage_start,e.coverage_end,e.public_receipt,e.listed,e.updated_at from tokenbill_private.entries e
 where not e.superseded and not exists(select 1 from tokenbill_private.entries_v3 n where n.owner_id=e.owner_id and n.year=e.year and n.scope=e.scope);
revoke all on tokenbill_private.rank_entries from public,anon,authenticated;
grant select on tokenbill_private.rank_entries to service_role;
create or replace function public.tokenbill_publish_v3(p_owner uuid,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e tokenbill_private.entries_v3; previous jsonb; last_time timestamptz; position bigint; people bigint; board text;
begin
 if p_owner is null then raise exception 'TOKENBILL_OWNER_REQUIRED';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 select payload into previous from tokenbill_private.entries_v3 where owner_id=p_owner and year=(p_payload->>'year')::int and scope=p_payload->>'scope' and usage_version=p_payload->>'usage_version';
 if previous is distinct from p_payload then
  select last_write into last_time from tokenbill_private.write_limits where owner_id=p_owner;
  if last_time>now()-interval '1 minute' then raise exception 'TOKENBILL_RATE_LIMIT';end if;
  update tokenbill_private.entries set superseded=true where owner_id=p_owner and year=(p_payload->>'year')::int and scope=p_payload->>'scope';
  insert into tokenbill_private.entries_v3(owner_id,year,scope,pricing_version,usage_version,metric,payload,handle,avatar_id,total_tokens,api_cost_usd,tier,tier_name,roast,coverage_start,coverage_end,public_receipt,listed)
  values(p_owner,(p_payload->>'year')::int,p_payload->>'scope',p_payload->>'pricing_version',p_payload->>'usage_version',p_payload->>'metric',p_payload,p_payload->>'handle',p_payload->>'avatar_id',(p_payload->>'total_tokens')::bigint,(p_payload->>'api_cost_usd')::numeric,(p_payload->>'tier')::int,p_payload->>'tier_name',p_payload->>'roast',(p_payload->>'coverage_start')::date,(p_payload->>'coverage_end')::date,(p_payload->>'public_receipt')::boolean,(p_payload->>'listed')::boolean)
  on conflict(owner_id,year,scope,usage_version) do update set pricing_version=excluded.pricing_version,metric=excluded.metric,payload=excluded.payload,handle=excluded.handle,avatar_id=excluded.avatar_id,total_tokens=excluded.total_tokens,api_cost_usd=excluded.api_cost_usd,tier=excluded.tier,tier_name=excluded.tier_name,roast=excluded.roast,coverage_start=excluded.coverage_start,coverage_end=excluded.coverage_end,public_receipt=excluded.public_receipt,listed=excluded.listed,updated_at=now()
  returning * into e;
  insert into tokenbill_private.write_limits values(p_owner,now()) on conflict(owner_id) do update set last_write=excluded.last_write;
 else select * into e from tokenbill_private.entries_v3 where owner_id=p_owner and year=(p_payload->>'year')::int and scope=p_payload->>'scope' and usage_version=p_payload->>'usage_version';
 end if;
 if e.listed then
  select count(*),count(*) filter(where case when e.metric='tokens' then v.total_tokens>e.total_tokens else v.api_cost_usd>e.api_cost_usd end)+1 into people,position
  from tokenbill_private.rank_entries v where v.listed and v.metric=e.metric and v.year=e.year and v.scope=e.scope and v.usage_version=e.usage_version and (e.metric='tokens' or(v.pricing_version=e.pricing_version and v.api_cost_usd is not null));
 end if;
 return jsonb_build_object('id',e.id,'rank',position,'participants',people,'metric',e.metric,'asOf',now());
end $$;
do $guard$ begin
 if to_regprocedure('public.tokenbill_leaderboard_before_recognition(int,text,text,text)') is null then
create or replace function public.tokenbill_leaderboard_v3(p_year int,p_scope text,p_pricing text,p_metric text)
returns table(id uuid,handle text,avatar_id text,total_tokens bigint,api_cost_usd numeric,tier int,tier_name text,coverage_start date,coverage_end date,rank bigint,participants bigint,updated_at timestamptz)
language sql stable security definer set search_path='' as $$
 select e.id,e.handle,e.avatar_id,e.total_tokens,e.api_cost_usd,e.tier,e.tier_name,e.coverage_start,e.coverage_end,
 rank() over(order by case when p_metric='tokens' then e.total_tokens::numeric else e.api_cost_usd end desc),count(*) over(),e.updated_at
 from tokenbill_private.rank_entries e where e.listed and e.metric=p_metric and e.year=p_year and e.scope=p_scope and e.usage_version='recorded-tokens-v1' and(p_metric='tokens' or(e.pricing_version=p_pricing and e.api_cost_usd is not null))
 order by case when p_metric='tokens' then e.total_tokens::numeric else e.api_cost_usd end desc,e.id limit 100;
$$;
 end if;
end $guard$;
create or replace function public.tokenbill_mine_owned(p_owner uuid,p_year int)
returns table(id uuid,scope text,year int,pricing_version text,public_receipt boolean,listed boolean)
language sql stable security definer set search_path='' as $$
 select e.id,e.scope,e.year,e.pricing_version,e.public_receipt,e.listed from tokenbill_private.entries_v3 e where e.owner_id=p_owner and e.year=p_year
 union all select e.id,e.scope,e.year,e.pricing_version,e.public_receipt,e.listed from tokenbill_private.entries e where e.owner_id=p_owner and e.year=p_year;
$$;
create or replace function public.tokenbill_delete_owned(p_owner uuid,p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 delete from tokenbill_private.entries_v3 where owner_id=p_owner and id=p_id;
 if not found then delete from tokenbill_private.entries where owner_id=p_owner and id=p_id;if not found then raise exception 'TOKENBILL_NOT_FOUND';end if;end if;
end $$;
create or replace function public.tokenbill_receipt_owned(p_id uuid)
returns table(id uuid,handle text,avatar_id text,year int,scope text,api_cost_usd numeric,total_tokens bigint,tier int,tier_name text,roast text,coverage_start date,coverage_end date,pricing_version text,updated_at timestamptz,metric text,rank bigint,participants bigint,as_of timestamptz)
language sql stable security definer set search_path='' as $$
 select e.id,e.handle,e.avatar_id,e.year,e.scope,e.api_cost_usd,e.total_tokens,e.tier,e.tier_name,e.roast,e.coverage_start,e.coverage_end,e.pricing_version,e.updated_at,e.metric,
 case when e.listed then (select count(*)+1 from tokenbill_private.rank_entries v where v.listed and v.metric=e.metric and v.year=e.year and v.scope=e.scope and v.usage_version=e.usage_version and(e.metric='tokens' or(v.pricing_version=e.pricing_version and v.api_cost_usd is not null)) and case when e.metric='tokens' then v.total_tokens>e.total_tokens else v.api_cost_usd>e.api_cost_usd end) end,
 case when e.listed then (select count(*) from tokenbill_private.rank_entries v where v.listed and v.metric=e.metric and v.year=e.year and v.scope=e.scope and v.usage_version=e.usage_version and(e.metric='tokens' or(v.pricing_version=e.pricing_version and v.api_cost_usd is not null))) end,now()
 from tokenbill_private.rank_entries e where e.id=p_id and e.public_receipt;
$$;
create or replace function public.tokenbill_publish_legacy(p_owner uuid,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; e tokenbill_private.entries; pos bigint; people bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if exists(select 1 from tokenbill_private.entries x where x.owner_id=p_owner and x.year=(p_payload->>'year')::int and x.scope=p_payload->>'scope' and x.superseded) or exists(select 1 from tokenbill_private.entries_v3 n where n.owner_id=p_owner and n.year=(p_payload->>'year')::int and n.scope=p_payload->>'scope') then raise exception 'TOKENBILL_UPGRADE_REQUIRED';end if;
 result=public.tokenbill_publish_v2(p_owner,p_payload);
 select * into e from tokenbill_private.entries where id=(result->>'id')::uuid;
 if e.listed then select count(*),count(*) filter(where v.api_cost_usd>e.api_cost_usd)+1 into people,pos from tokenbill_private.rank_entries v where v.listed and v.metric='api-value' and v.year=e.year and v.scope=e.scope and v.pricing_version=e.pricing_version;end if;
 return result||jsonb_build_object('rank',pos,'participants',people,'metric','api-value','asOf',now());
end $$;
revoke all on function public.tokenbill_publish_legacy(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.tokenbill_publish_legacy(uuid,jsonb) to service_role;
revoke all on function public.tokenbill_publish_v3(uuid,jsonb),public.tokenbill_leaderboard_v3(int,text,text,text),public.tokenbill_mine_owned(uuid,int),public.tokenbill_delete_owned(uuid,uuid),public.tokenbill_receipt_owned(uuid) from public,anon,authenticated;
grant execute on function public.tokenbill_publish_v3(uuid,jsonb),public.tokenbill_leaderboard_v3(int,text,text,text),public.tokenbill_mine_owned(uuid,int),public.tokenbill_delete_owned(uuid,uuid),public.tokenbill_receipt_owned(uuid) to service_role;
commit;

begin;
create table if not exists tokenbill_private.request_limits(key text primary key,started timestamptz not null,hits int not null);
alter table tokenbill_private.request_limits enable row level security;
revoke all on tokenbill_private.request_limits from public,anon,authenticated;
grant all on tokenbill_private.request_limits to service_role;
create or replace function public.tokenbill_request_limit(p_key text,p_limit int)
returns void language plpgsql security definer set search_path='' as $$
declare n int;
begin
 if length(p_key)>300 or p_limit<1 or p_limit>1000 then raise exception 'TOKENBILL_RATE_LIMIT';end if;
 insert into tokenbill_private.request_limits values(p_key,now(),1)
 on conflict(key) do update set hits=case when tokenbill_private.request_limits.started<now()-interval '1 minute' then 1 else tokenbill_private.request_limits.hits+1 end,
 started=case when tokenbill_private.request_limits.started<now()-interval '1 minute' then now() else tokenbill_private.request_limits.started end returning hits into n;
 if n>p_limit then raise exception 'TOKENBILL_RATE_LIMIT';end if;
end $$;
revoke all on function public.tokenbill_request_limit(text,int) from public,anon,authenticated;
grant execute on function public.tokenbill_request_limit(text,int) to service_role;
commit;

begin;
create table if not exists tokenbill_private.reports(
 entry_id uuid not null,reporter_key text not null,day date not null default current_date,
 reason text not null check(reason in ('spam','inaccurate','privacy')),created_at timestamptz not null default now(),
 primary key(entry_id,reporter_key,day)
);
alter table tokenbill_private.reports enable row level security;
revoke all on tokenbill_private.reports from public,anon,authenticated;
grant all on tokenbill_private.reports to service_role;
create or replace function public.tokenbill_report_entry(p_id uuid,p_reporter text,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if length(p_reporter)<>64 or p_reason not in ('spam','inaccurate','privacy') then raise exception 'TOKENBILL_NOT_FOUND';end if;
 if not exists(select 1 from tokenbill_private.rank_entries where id=p_id and(public_receipt or listed)) then raise exception 'TOKENBILL_NOT_FOUND';end if;
 insert into tokenbill_private.reports(entry_id,reporter_key,reason) values(p_id,p_reporter,p_reason) on conflict(entry_id,reporter_key,day) do nothing;
end $$;
revoke all on function public.tokenbill_report_entry(uuid,text,text) from public,anon,authenticated;
grant execute on function public.tokenbill_report_entry(uuid,text,text) to service_role;
commit;

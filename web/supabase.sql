begin;
-- Quarantine the old anonymous submissions. No legacy row enters the new board.
do $$ declare p record; begin
 if to_regclass('public.tokenbill_receipts') is not null then
  revoke all on public.tokenbill_receipts from public, anon, authenticated;
  for p in select policyname from pg_policies where schemaname='public' and tablename='tokenbill_receipts' loop
   execute format('drop policy %I on public.tokenbill_receipts',p.policyname);
  end loop;
  alter table public.tokenbill_receipts enable row level security;
 end if;
end $$;

create schema if not exists tokenbill_private;
revoke all on schema tokenbill_private from public,anon,authenticated;
grant usage on schema tokenbill_private to service_role;
create table if not exists tokenbill_private.entries (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 year integer not null check(year between 2020 and 2100),
 scope text not null check(scope in ('personal','team')),
 pricing_version text not null,
 payload jsonb not null,
 handle text not null check(handle ~ '^[A-Za-z0-9._-]{1,32}$'),
 avatar_id text not null check(length(avatar_id)<=100),
 api_cost_usd numeric(22,10) not null check(api_cost_usd>=0 and api_cost_usd<=1000000000),
 total_tokens bigint not null check(total_tokens>0),
 tier integer not null check(tier between 1 and 8),
 tier_name text not null,
 roast text not null,
 coverage_start date not null,
 coverage_end date not null,
 public_receipt boolean not null,
 listed boolean not null,
 updated_at timestamptz not null default now(),
 unique(owner_id,year,scope,pricing_version),
 check(coverage_start<=coverage_end),
 check(extract(year from coverage_start)=year and extract(year from coverage_end)=year),
 check(public_receipt or listed)
);
create index if not exists tokenbill_rank_idx on tokenbill_private.entries(year,scope,pricing_version,api_cost_usd desc) where listed;
create table if not exists tokenbill_private.write_limits(owner_id uuid primary key references auth.users(id) on delete cascade,last_write timestamptz not null);
alter table tokenbill_private.entries enable row level security;
alter table tokenbill_private.write_limits enable row level security;
revoke all on all tables in schema tokenbill_private from public,anon,authenticated;
grant all on all tables in schema tokenbill_private to service_role;

create or replace function public.tokenbill_publish_v2(p_owner uuid,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result tokenbill_private.entries; old_payload jsonb; last_time timestamptz; rank_value bigint;
begin
 if p_owner is null then raise exception 'TOKENBILL_OWNER_REQUIRED'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 select payload into old_payload from tokenbill_private.entries where owner_id=p_owner and year=(p_payload->>'year')::int and scope=p_payload->>'scope' and pricing_version=p_payload->>'pricing_version';
 if old_payload is distinct from p_payload then
  select last_write into last_time from tokenbill_private.write_limits where owner_id=p_owner;
  if last_time>now()-interval '1 minute' then raise exception 'TOKENBILL_RATE_LIMIT'; end if;
  insert into tokenbill_private.entries(owner_id,year,scope,pricing_version,payload,handle,avatar_id,api_cost_usd,total_tokens,tier,tier_name,roast,coverage_start,coverage_end,public_receipt,listed)
  values(p_owner,(p_payload->>'year')::int,p_payload->>'scope',p_payload->>'pricing_version',p_payload,p_payload->>'handle',p_payload->>'avatar_id',(p_payload->>'api_cost_usd')::numeric,(p_payload->>'total_tokens')::bigint,(p_payload->>'tier')::int,p_payload->>'tier_name',p_payload->>'roast',(p_payload->>'coverage_start')::date,(p_payload->>'coverage_end')::date,(p_payload->>'public_receipt')::boolean,(p_payload->>'listed')::boolean)
  on conflict(owner_id,year,scope,pricing_version) do update set payload=excluded.payload,handle=excluded.handle,avatar_id=excluded.avatar_id,api_cost_usd=excluded.api_cost_usd,total_tokens=excluded.total_tokens,tier=excluded.tier,tier_name=excluded.tier_name,roast=excluded.roast,coverage_start=excluded.coverage_start,coverage_end=excluded.coverage_end,public_receipt=excluded.public_receipt,listed=excluded.listed,updated_at=now()
  returning * into result;
  insert into tokenbill_private.write_limits values(p_owner,now()) on conflict(owner_id) do update set last_write=excluded.last_write;
 else
  select * into result from tokenbill_private.entries where owner_id=p_owner and year=(p_payload->>'year')::int and scope=p_payload->>'scope' and pricing_version=p_payload->>'pricing_version';
 end if;
 if result.listed then select count(*)+1 into rank_value from tokenbill_private.entries where listed and year=result.year and scope=result.scope and pricing_version=result.pricing_version and api_cost_usd>result.api_cost_usd; end if;
 return jsonb_build_object('id',result.id,'rank',rank_value);
end $$;

create or replace function public.tokenbill_delete_v2(p_owner uuid,p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 delete from tokenbill_private.entries where owner_id=p_owner and id=p_id;
 if not found then raise exception 'TOKENBILL_NOT_FOUND'; end if;
end $$;

create or replace function public.tokenbill_leaderboard_v2(p_year int,p_scope text,p_pricing text)
returns table(id uuid,handle text,avatar_id text,api_cost_usd numeric,tier int,tier_name text,coverage_start date,coverage_end date,rank bigint,participants bigint,updated_at timestamptz)
language sql stable security definer set search_path='' as $$
 select e.id,e.handle,e.avatar_id,e.api_cost_usd,e.tier,e.tier_name,e.coverage_start,e.coverage_end,rank() over(order by e.api_cost_usd desc),count(*) over(),e.updated_at
 from tokenbill_private.entries e where e.listed and e.year=p_year and e.scope=p_scope and e.pricing_version=p_pricing
 order by e.api_cost_usd desc,e.id limit 100;
$$;

create or replace function public.tokenbill_receipt_v2(p_id uuid)
returns table(id uuid,handle text,avatar_id text,year int,scope text,api_cost_usd numeric,total_tokens bigint,tier int,tier_name text,roast text,coverage_start date,coverage_end date,pricing_version text,updated_at timestamptz)
language sql stable security definer set search_path='' as $$
 select e.id,e.handle,e.avatar_id,e.year,e.scope,e.api_cost_usd,e.total_tokens,e.tier,e.tier_name,e.roast,e.coverage_start,e.coverage_end,e.pricing_version,e.updated_at
 from tokenbill_private.entries e where e.id=p_id and e.public_receipt;
$$;

create or replace function public.tokenbill_mine_v2(p_owner uuid,p_year int)
returns table(id uuid,scope text,year int,pricing_version text,public_receipt boolean,listed boolean)
language sql stable security definer set search_path='' as $$
 select e.id,e.scope,e.year,e.pricing_version,e.public_receipt,e.listed from tokenbill_private.entries e where e.owner_id=p_owner and e.year=p_year order by e.updated_at desc;
$$;
revoke all on function public.tokenbill_publish_v2(uuid,jsonb),public.tokenbill_delete_v2(uuid,uuid),public.tokenbill_leaderboard_v2(int,text,text),public.tokenbill_receipt_v2(uuid),public.tokenbill_mine_v2(uuid,int) from public,anon,authenticated;
grant execute on function public.tokenbill_publish_v2(uuid,jsonb),public.tokenbill_delete_v2(uuid,uuid),public.tokenbill_leaderboard_v2(int,text,text),public.tokenbill_receipt_v2(uuid),public.tokenbill_mine_v2(uuid,int) to service_role;
commit;

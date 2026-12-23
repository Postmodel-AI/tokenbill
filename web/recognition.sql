-- Apply after guest-sharing.sql. No badge depends on spend or current rank.
begin;
create table if not exists tokenbill_private.regulars(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 slot int not null unique check(slot between 1 and 100)
);
alter table tokenbill_private.regulars enable row level security;
revoke all on tokenbill_private.regulars from public,anon,authenticated;
create table if not exists tokenbill_private.regular_count(
 singleton bool primary key check(singleton), issued int not null check(issued between 0 and 100)
);
alter table tokenbill_private.regular_count enable row level security;
revoke all on tokenbill_private.regular_count from public,anon,authenticated;
alter table tokenbill_private.regular_count add column if not exists enabled boolean not null default false;
insert into tokenbill_private.regular_count(singleton,issued) values(true,0) on conflict do nothing;

create or replace function tokenbill_private.recognise(p_owner uuid)
returns void language plpgsql security definer set search_path='' as $$
declare n int; active boolean;
begin
 select enabled into active from tokenbill_private.regular_count where singleton for update;
 if active is not true or exists(select 1 from tokenbill_private.regulars where owner_id=p_owner) then return;end if;
 select i into n from generate_series(1,100) i
 where not exists(select 1 from tokenbill_private.regulars where slot=i) order by i limit 1;
 if n is null then return;end if;
 insert into tokenbill_private.regulars values(p_owner,n);
 update tokenbill_private.regular_count set issued=(select count(*) from tokenbill_private.regulars) where singleton;
end $$;
revoke all on function tokenbill_private.recognise(uuid) from public,anon,authenticated;
create or replace function tokenbill_private.on_listing()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.listed then perform tokenbill_private.recognise(new.owner_id);end if;
 return new;
end $$;
revoke all on function tokenbill_private.on_listing() from public,anon,authenticated;
create or replace trigger on_listing after insert or update of listed on tokenbill_private.entries_v3
 for each row execute function tokenbill_private.on_listing();
create or replace trigger on_listing after insert or update of listed on tokenbill_private.entries
 for each row execute function tokenbill_private.on_listing();
-- Operators can reclaim a test slot while allocation is paused.
create or replace function tokenbill_private.release_regular(p_owner uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if (select enabled from tokenbill_private.regular_count where singleton for update)
 then raise exception 'Pause recognition before reclaiming a slot'; end if;
 delete from tokenbill_private.regulars where owner_id=p_owner;
 update tokenbill_private.regular_count set issued=(select count(*) from tokenbill_private.regulars) where singleton;
end $$;
revoke all on function tokenbill_private.release_regular(uuid) from public,anon,authenticated;

-- Keep the existing RPC name for the gateway. Return no owner IDs.
-- Preserve the prior RPC for rollback when adding columns to the result type.
-- PostgreSQL cannot change OUT columns with CREATE OR REPLACE alone.
do $$
begin
 if to_regprocedure('public.tokenbill_leaderboard_before_recognition(int,text,text,text)') is null then
  alter function public.tokenbill_leaderboard_v3(int,text,text,text)
    rename to tokenbill_leaderboard_before_recognition;
 end if;
end $$;
create or replace function public.tokenbill_leaderboard_v3(p_year int,p_scope text,p_pricing text,p_metric text)
returns table(id uuid,handle text,avatar_id text,total_tokens bigint,api_cost_usd numeric,tier int,tier_name text,coverage_start date,coverage_end date,rank bigint,participants bigint,updated_at timestamptz,public_receipt boolean,founding_regular boolean)
language sql stable security definer set search_path='' as $$
 select e.id,e.handle,e.avatar_id,e.total_tokens,e.api_cost_usd,e.tier,e.tier_name,e.coverage_start,e.coverage_end,
 rank() over(order by case when p_metric='tokens' then e.total_tokens::numeric else e.api_cost_usd end desc),count(*) over(),e.updated_at,e.public_receipt,
 exists(select 1 from tokenbill_private.regulars f where f.owner_id=e.owner_id)
 from tokenbill_private.rank_entries e where e.listed and e.metric=p_metric and e.year=p_year and e.scope=p_scope and e.usage_version='recorded-tokens-v1' and(p_metric='tokens' or(e.pricing_version=p_pricing and e.api_cost_usd is not null))
 order by case when p_metric='tokens' then e.total_tokens::numeric else e.api_cost_usd end desc,e.id limit 100;
$$;
revoke all on function public.tokenbill_leaderboard_v3(int,text,text,text) from public,anon,authenticated;
grant execute on function public.tokenbill_leaderboard_v3(int,text,text,text) to service_role;
commit;

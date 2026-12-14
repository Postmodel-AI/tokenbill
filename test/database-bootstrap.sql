do $$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users(id uuid primary key);
insert into auth.users values('11111111-1111-1111-1111-111111111111'),('22222222-2222-2222-2222-222222222222') on conflict do nothing;
create table if not exists public.tokenbill_receipts(id text primary key,private_sentinel text);
insert into public.tokenbill_receipts values('legacy','must-not-be-public') on conflict do nothing;
alter table public.tokenbill_receipts enable row level security;
drop policy if exists "Public read tokenbill receipts" on public.tokenbill_receipts;
create policy "Public read tokenbill receipts" on public.tokenbill_receipts for select using(true);
grant select on public.tokenbill_receipts to anon,authenticated;
create or replace function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;

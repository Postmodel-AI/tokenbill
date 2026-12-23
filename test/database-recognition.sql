begin;
truncate tokenbill_private.regulars;
update tokenbill_private.regular_count set issued=0,enabled=false;
do $$ declare who uuid;i int;begin
 for i in 1..101 loop
  who=gen_random_uuid();insert into auth.users values(who);
  insert into tokenbill_private.entries_v3(owner_id,year,scope,pricing_version,usage_version,metric,payload,handle,avatar_id,total_tokens,api_cost_usd,coverage_start,coverage_end,public_receipt,listed)
   values(who,2026,'personal','badge-test','recorded-tokens-v1','api-value','{}','sample'||i,'neutral',i,i,'2026-01-01','2026-01-02',i=100,true);
  if i=1 then
   assert not exists(select from tokenbill_private.regulars);
   update tokenbill_private.regular_count set enabled=true;
  end if;
  update tokenbill_private.entries_v3 set listed=true where owner_id=who;
 end loop;
 assert (select count(*)=100 from tokenbill_private.regulars);
 assert (select not founding_regular and not public_receipt from public.tokenbill_leaderboard_v3(2026,'personal','badge-test','api-value') where rank=1);
 assert (select founding_regular and public_receipt from public.tokenbill_leaderboard_v3(2026,'personal','badge-test','api-value') where rank=2);
 delete from auth.users where id=(select owner_id from tokenbill_private.regulars where slot=42);
 perform tokenbill_private.recognise(who);
 assert (select slot=42 from tokenbill_private.regulars where owner_id=who);
 update tokenbill_private.regular_count set enabled=false;
 perform tokenbill_private.release_regular(who);
 assert (select issued=99 from tokenbill_private.regular_count);
 assert not has_function_privilege('authenticated','tokenbill_private.release_regular(uuid)','execute');
end $$;
rollback;

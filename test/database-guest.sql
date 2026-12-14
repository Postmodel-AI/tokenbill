-- Run after database.sql and guest-sharing.sql in a disposable database.
truncate tokenbill_private.write_limits;
set role anon;
do $$ begin
 begin perform * from tokenbill_private.entries_v3;raise exception 'Guest table exposed';exception when insufficient_privilege then null;end;
 begin perform public.tokenbill_publish_v3('11111111-1111-1111-1111-111111111111','{}');raise exception 'Direct guest write allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role service_role;
do $$ declare p jsonb;a jsonb;b jsonb;c jsonb;n bigint;begin
 p='{"year":2026,"scope":"personal","pricing_version":"test-a","usage_version":"recorded-tokens-v1","metric":"tokens","handle":"alice","avatar_id":"neutral","total_tokens":1000,"api_cost_usd":100,"tier":1,"tier_name":"Token Tourist","roast":"Fixture","coverage_start":"2026-01-01","coverage_end":"2026-01-02","public_receipt":true,"listed":true}'::jsonb;
 a=public.tokenbill_publish_v3('11111111-1111-1111-1111-111111111111',p);
 b=public.tokenbill_publish_v3('11111111-1111-1111-1111-111111111111',p);assert a->>'id'=b->>'id','Retry duplicated entry';
 b=public.tokenbill_publish_v3('22222222-2222-2222-2222-222222222222',p||'{"handle":"bob"}'::jsonb);
 assert (b->>'rank')::int=1 and (b->>'participants')::int=2,'Tied token ranks wrong';
 update tokenbill_private.write_limits set last_write=now()-interval '2 minutes';
 c=public.tokenbill_publish_v3('11111111-1111-1111-1111-111111111111',p||'{"pricing_version":"test-b"}'::jsonb);
 assert c->>'id'=a->>'id','Repricing changed public ID';assert(c->>'participants')::int=2,'Repricing duplicated participant';
 select count(*) into n from public.tokenbill_leaderboard_v3(2026,'personal','test-a','api-value');assert n=0,'Token-only consent leaked to API board';
 select count(*) into n from public.tokenbill_receipt_owned((a->>'id')::uuid) where rank=1 and participants=2;assert n=1,'Current receipt rank wrong';
 begin perform public.tokenbill_delete_owned('22222222-2222-2222-2222-222222222222',(a->>'id')::uuid);raise exception 'Cross-owner delete allowed';exception when others then if sqlerrm<>'TOKENBILL_NOT_FOUND' then raise;end if;end;
 perform public.tokenbill_delete_owned('11111111-1111-1111-1111-111111111111',(a->>'id')::uuid);
 select count(*) into n from public.tokenbill_receipt_owned((a->>'id')::uuid);assert n=0,'Deleted receipt remained';
 update tokenbill_private.write_limits set last_write=now()-interval '2 minutes';
 a=public.tokenbill_publish_legacy('11111111-1111-1111-1111-111111111111',(p-'usage_version'-'metric')||'{"pricing_version":"test-a"}'::jsonb);
 select count(*) into n from public.tokenbill_leaderboard_v3(2026,'personal','test-a','api-value');assert n=1,'Legacy owned API entry invisible';
 perform public.tokenbill_request_limit('fixture',1);
 begin perform public.tokenbill_request_limit('fixture',1);raise exception 'Durable limit failed';exception when others then if sqlerrm<>'TOKENBILL_RATE_LIMIT' then raise;end if;end;
end $$;
reset role;
select 'Guest permissions, ownership, ties, metric consent, repricing, legacy visibility and durable limits passed' as result;

set role service_role;
do $$ declare old_id uuid;new_id uuid;p jsonb;n bigint;begin
 update tokenbill_private.write_limits set last_write=now()-interval '2 minutes';
 p='{"year":2025,"scope":"personal","pricing_version":"test-a","usage_version":"recorded-tokens-v1","metric":"tokens","handle":"alice","avatar_id":"neutral","total_tokens":1000,"api_cost_usd":100,"tier":1,"tier_name":"Token Tourist","roast":"Fixture","coverage_start":"2025-01-01","coverage_end":"2025-01-02","public_receipt":true,"listed":true}'::jsonb;
 select (public.tokenbill_publish_legacy('11111111-1111-1111-1111-111111111111',p)->>'id')::uuid into old_id;
 update tokenbill_private.write_limits set last_write=now()-interval '2 minutes';
 select (public.tokenbill_publish_v3('11111111-1111-1111-1111-111111111111',p)->>'id')::uuid into new_id;
 perform public.tokenbill_delete_owned('11111111-1111-1111-1111-111111111111',new_id);
 select count(*) into n from public.tokenbill_receipt_owned(old_id);assert n=0,'Deleting replacement resurrected legacy receipt';
 select count(*) into n from public.tokenbill_leaderboard_v3(2025,'personal','test-a','api-value');assert n=0,'Deleting replacement resurrected legacy rank';
 begin perform public.tokenbill_publish_legacy('11111111-1111-1111-1111-111111111111',p);raise exception 'Legacy client revived retired entry';exception when others then if sqlerrm<>'TOKENBILL_UPGRADE_REQUIRED' then raise;end if;end;
end $$;
reset role;
select 'Legacy replacement deletion never resurrects retired public data' as result;

set role anon;
do $$ begin
 begin perform * from public.tokenbill_receipts; raise exception 'Legacy rows exposed'; exception when insufficient_privilege then null; end;
 begin perform * from tokenbill_private.entries; raise exception 'Private entries exposed'; exception when insufficient_privilege then null; end;
 begin perform public.tokenbill_mine_v2('11111111-1111-1111-1111-111111111111',2026); raise exception 'Anonymous ownership lookup exposed'; exception when insufficient_privilege then null; end;
 begin perform public.tokenbill_leaderboard_v2(2026,'personal','test'); raise exception 'Anonymous RPC should use rate-limited API'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$ begin
 begin perform * from public.tokenbill_receipts; raise exception 'Legacy rows exposed'; exception when insufficient_privilege then null; end;
 begin perform * from tokenbill_private.entries; raise exception 'Private data exposed'; exception when insufficient_privilege then null; end;
 begin perform public.tokenbill_publish_v2('11111111-1111-1111-1111-111111111111','{}'); raise exception 'Direct client publish allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role service_role;
do $$ declare p jsonb; a jsonb; b jsonb; n bigint; begin
 p=jsonb_build_object('year',2026,'scope','personal','pricing_version','test','handle','alice','avatar_id','neutral','api_cost_usd',1000,'total_tokens',1000000,'tier',2,'tier_name','Prompt Regular','roast','Test fixture','coverage_start','2026-01-01','coverage_end','2026-01-02','public_receipt',true,'listed',true,'aggregates',jsonb_build_array());
 a=public.tokenbill_publish_v2('11111111-1111-1111-1111-111111111111',p);
 b=public.tokenbill_publish_v2('11111111-1111-1111-1111-111111111111',p);
 assert a->>'id'=b->>'id','Repeat submission duplicated';
 b=public.tokenbill_publish_v2('22222222-2222-2222-2222-222222222222',p||'{"handle":"bob","public_receipt":false}'::jsonb);
 select count(*) into n from public.tokenbill_leaderboard_v2(2026,'personal','test') where rank=1 and participants=2;
 assert n=2,'Tied ranks or participant count wrong';
 select count(*) into n from public.tokenbill_receipt_v2((b->>'id')::uuid);assert n=0,'Non-public certificate exposed';
 select count(*) into n from public.tokenbill_mine_v2('11111111-1111-1111-1111-111111111111',2026);assert n=1,'Ownership lookup wrong';
 begin
  perform public.tokenbill_publish_v2('11111111-1111-1111-1111-111111111111',p||'{"handle":"changed"}'::jsonb);
  raise exception 'Rate limiting failed';
 exception when others then if sqlerrm<>'TOKENBILL_RATE_LIMIT' then raise; end if; end;
 begin
  perform public.tokenbill_delete_v2('22222222-2222-2222-2222-222222222222',(a->>'id')::uuid);
  raise exception 'Cross-owner deletion allowed';
 exception when others then if sqlerrm<>'TOKENBILL_NOT_FOUND' then raise; end if; end;
 perform public.tokenbill_delete_v2('11111111-1111-1111-1111-111111111111',(a->>'id')::uuid);
 select count(*) into n from public.tokenbill_receipt_v2((a->>'id')::uuid);assert n=0,'Deleted receipt still public';
 perform public.tokenbill_delete_v2('22222222-2222-2222-2222-222222222222',(b->>'id')::uuid);
end $$;
reset role;
select 'Database migration, privacy, idempotency, ties, limits and ownership assertions passed' as result;

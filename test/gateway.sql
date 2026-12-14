-- Disposable cluster only. Exercise the same roles as hosted PostgREST.
insert into tokenbill_private.gateway values(true,encode(sha256(convert_to(repeat('a',64),'UTF8')),'hex'));
set role anon;
do $$ begin
 begin perform public.tokenbill_gateway('tokenbill_leaderboard_v3','{}');raise exception 'Missing key accepted';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.headers',jsonb_build_object('x-tokenbill-key',repeat('a',64))::text,false);
select public.tokenbill_gateway('tokenbill_leaderboard_v3','{"p_scope":"personal","p_metric":"tokens","p_year":2026}');
set role authenticated;
set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
do $$ begin
 begin perform public.tokenbill_gateway('tokenbill_mine_owned','{"p_owner":"22222222-2222-2222-2222-222222222222"}');raise exception 'Wrong owner accepted';exception when insufficient_privilege then null;end;
 perform public.tokenbill_gateway('tokenbill_mine_owned','{"p_owner":"11111111-1111-1111-1111-111111111111","p_year":2026}');
end $$;
reset role;

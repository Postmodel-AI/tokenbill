-- Operator-only maintenance, never exposed by the HTTP router.
-- Review before execution in the intended environment.
-- No auth users or active entries are deleted automatically.
select entry_id,reason,count(*) as reports,max(created_at) as latest
from tokenbill_private.reports group by entry_id,reason order by reports desc,latest desc;
-- Retention proposal for bounded abuse metadata:
delete from tokenbill_private.request_limits where started<now()-interval '2 days';
delete from tokenbill_private.reports where created_at<now()-interval '90 days';
-- For a confirmed removal, use the owner's deletion routine as a service operator
-- with the verified owning UUID and entry UUID. Do not select or export auth secrets.

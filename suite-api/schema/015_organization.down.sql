BEGIN;
-- Only an unused schema can be removed. Never discard organization history/data.
DO $$ BEGIN
 IF EXISTS(SELECT FROM private.organization_ministries) OR EXISTS(SELECT FROM private.organization_teams) OR EXISTS(SELECT FROM private.organization_team_members) OR EXISTS(SELECT FROM private.organization_history) OR EXISTS(SELECT FROM private.organization_operations) THEN
 RAISE EXCEPTION 'Hay datos organizacionales; no se permite un rollback destructivo.' USING ERRCODE='55000'; END IF;
END $$;
DROP FUNCTION public.mutate_organization(uuid,uuid,uuid,text,uuid,integer,jsonb,integer),public.get_organization(uuid,uuid),public.list_organization_scopes();
DROP FUNCTION private.organization_allowed(uuid,uuid);
DROP TABLE private.organization_operations,private.organization_history,private.organization_team_members,private.organization_teams,private.organization_ministries;
DROP FUNCTION private.organization_immutable(),private.organization_account_removed();
DELETE FROM private.migrations WHERE version='015_organization';
NOTIFY pgrst,'reload schema';
COMMIT;

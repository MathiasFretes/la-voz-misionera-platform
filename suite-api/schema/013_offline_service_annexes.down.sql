-- Data-lossless rollback is allowed only before annex data is used.
BEGIN;
DO $$ BEGIN
 IF EXISTS(SELECT FROM private.annexes) OR EXISTS(SELECT FROM private.service_annexes) OR EXISTS(SELECT FROM private.annex_memberships) THEN
  RAISE EXCEPTION 'Rollback blocked: preserve annex assignments and memberships; use a reviewed forward migration.' USING ERRCODE='55000';
 END IF;
END $$;
DROP FUNCTION public.save_service_plan(uuid,text,jsonb,integer,boolean,uuid);
ALTER FUNCTION private.save_service_plan(uuid,text,jsonb,integer,boolean,uuid) SET SCHEMA public;
GRANT EXECUTE ON FUNCTION public.save_service_plan(uuid,text,jsonb,integer,boolean,uuid) TO lvm_user;
DROP FUNCTION public.get_worship_exchange(uuid,text);
ALTER FUNCTION private.get_worship_exchange(uuid,text) SET SCHEMA public;
GRANT EXECUTE ON FUNCTION public.get_worship_exchange(uuid,text) TO lvm_user;
DROP FUNCTION public.save_worship_plan(uuid,text,jsonb,integer,integer,uuid);
ALTER FUNCTION private.save_worship_plan(uuid,text,jsonb,integer,integer,uuid) SET SCHEMA public;
GRANT EXECUTE ON FUNCTION public.save_worship_plan(uuid,text,jsonb,integer,integer,uuid) TO lvm_user;
DROP FUNCTION public.apply_worship_plan(uuid,text,integer,integer,uuid);
ALTER FUNCTION private.apply_worship_plan(uuid,text,integer,integer,uuid) SET SCHEMA public;
GRANT EXECUTE ON FUNCTION public.apply_worship_plan(uuid,text,integer,integer,uuid) TO lvm_user;
CREATE OR REPLACE FUNCTION public.list_service_plans(p_church_id uuid) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT private.can_plan(p_church_id,false) THEN RAISE insufficient_privilege; END IF;
  RETURN QUERY SELECT record||jsonb_build_object('revision',revision) FROM private.service_plans
    WHERE church_id=p_church_id AND NOT deleted ORDER BY updated_at DESC,id;
END $$;
DROP FUNCTION public.list_annexes(uuid);
DROP FUNCTION public.save_annex(uuid,uuid,text,text,integer);
DROP FUNCTION public.list_annex_memberships(uuid,uuid);
DROP FUNCTION public.save_annex_membership(uuid,uuid,uuid,text,integer);
DROP FUNCTION public.get_service_offline_settings(uuid,text);
DROP FUNCTION public.save_service_offline_settings(uuid,text,uuid,text,text,jsonb,integer);
DROP FUNCTION public.get_service_offline_source(uuid,uuid,text);
DROP FUNCTION private.can_access_service(uuid,text,boolean);
DROP TABLE private.service_annexes,private.annex_memberships,private.annexes;
DELETE FROM private.migrations WHERE version='013_offline_service_annexes';
NOTIFY pgrst,'reload schema';
COMMIT;

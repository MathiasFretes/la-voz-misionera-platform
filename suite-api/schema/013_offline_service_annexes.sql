BEGIN;
CREATE TABLE private.annexes (
  id uuid PRIMARY KEY, church_id uuid NOT NULL REFERENCES private.churches ON DELETE CASCADE,
  name text NOT NULL CHECK(char_length(btrim(name)) BETWEEN 1 AND 160),
  status text NOT NULL CHECK(status IN ('active','suspended')),
  revision integer NOT NULL DEFAULT 1 CHECK(revision>0), UNIQUE(church_id,id)
);
CREATE TABLE private.annex_memberships (
  church_id uuid NOT NULL, annex_id uuid NOT NULL, user_id uuid NOT NULL,
  status text NOT NULL CHECK(status IN ('active','suspended')), revision integer NOT NULL DEFAULT 1,
  PRIMARY KEY(church_id,annex_id,user_id),
  FOREIGN KEY(church_id,annex_id) REFERENCES private.annexes(church_id,id) ON DELETE CASCADE,
  FOREIGN KEY(church_id,user_id) REFERENCES private.church_memberships(church_id,user_id) ON DELETE CASCADE
);
CREATE INDEX annex_memberships_by_user ON private.annex_memberships(user_id,church_id,annex_id);
CREATE TABLE private.service_annexes (
  church_id uuid NOT NULL, service_id text NOT NULL, annex_id uuid NOT NULL,
  revision integer NOT NULL DEFAULT 1, rights text NOT NULL CHECK(rights IN ('original','authorized','public-domain-verified')),
  credit text NOT NULL CHECK(char_length(btrim(credit)) BETWEEN 1 AND 2000),
  readings jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(readings)='array' AND octet_length(readings::text)<500000),
  PRIMARY KEY(church_id,service_id),
  FOREIGN KEY(church_id,service_id) REFERENCES private.service_plans(church_id,id) ON DELETE CASCADE,
  FOREIGN KEY(church_id,annex_id) REFERENCES private.annexes(church_id,id)
);
REVOKE ALL ON private.annexes,private.annex_memberships,private.service_annexes FROM PUBLIC,lvm_user,lvm_anon,lvm_api;

CREATE FUNCTION private.can_access_service(c uuid,s text,editing boolean) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT private.can_plan(c,editing) AND (
   NOT EXISTS(SELECT FROM private.service_annexes b WHERE b.church_id=c AND b.service_id=s)
   OR EXISTS(SELECT FROM private.service_annexes b JOIN private.annexes a ON a.church_id=b.church_id AND a.id=b.annex_id
     WHERE b.church_id=c AND b.service_id=s AND a.status='active' AND
       (public.has_min_role('admin') OR EXISTS(SELECT FROM private.annex_memberships m
         WHERE m.church_id=c AND m.annex_id=a.id AND m.user_id=public.current_uid() AND m.status='active'))))
$$;
REVOKE ALL ON FUNCTION private.can_access_service(uuid,text,boolean) FROM PUBLIC;
CREATE FUNCTION public.list_annexes(p_church_id uuid) RETURNS SETOF private.annexes
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.can_plan(p_church_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN QUERY SELECT a.* FROM private.annexes a WHERE a.church_id=p_church_id AND
   (public.has_min_role('admin') OR (a.status='active' AND EXISTS(SELECT FROM private.annex_memberships m
    WHERE m.church_id=p_church_id AND m.annex_id=a.id AND m.user_id=public.current_uid() AND m.status='active')))
 ORDER BY a.name,a.id;
END $$;
CREATE FUNCTION public.save_annex(p_church_id uuid,p_id uuid,p_name text,p_status text,p_expected_revision integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old_row private.annexes; saved private.annexes;
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT public.has_min_role('admin') THEN RAISE insufficient_privilege; END IF;
 IF p_id IS NULL OR p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 1 AND 160 OR p_status IS NULL OR p_status NOT IN ('active','suspended') OR p_expected_revision IS NULL OR p_expected_revision<0 THEN RAISE EXCEPTION 'Anexo inválido' USING ERRCODE='22023'; END IF;
 SELECT * INTO old_row FROM private.annexes WHERE id=p_id FOR UPDATE;
 IF (old_row.id IS NOT NULL AND old_row.church_id<>p_church_id) THEN RAISE insufficient_privilege; END IF;
 IF coalesce(old_row.revision,0)<>p_expected_revision THEN RAISE EXCEPTION 'El anexo cambió. Actualizá.' USING ERRCODE='PT409'; END IF;
 INSERT INTO private.annexes(id,church_id,name,status) VALUES(p_id,p_church_id,btrim(p_name),p_status)
 ON CONFLICT(id) DO UPDATE SET name=excluded.name,status=excluded.status,revision=private.annexes.revision+1 RETURNING * INTO saved;
 INSERT INTO private.identity_audit(actor_id,church_id,action,before_data,after_data) VALUES(public.current_uid(),p_church_id,'annex.save',to_jsonb(old_row),to_jsonb(saved));
 RETURN to_jsonb(saved);
END $$;
CREATE FUNCTION public.list_annex_memberships(p_church_id uuid,p_annex_id uuid) RETURNS SETOF private.annex_memberships
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_min_role('admin') THEN RAISE insufficient_privilege; END IF;
 RETURN QUERY SELECT m.* FROM private.annex_memberships m WHERE m.church_id=p_church_id AND m.annex_id=p_annex_id ORDER BY m.user_id;
END $$;
CREATE FUNCTION public.save_annex_membership(p_church_id uuid,p_annex_id uuid,p_user_id uuid,p_status text,p_expected_revision integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old_row private.annex_memberships; saved private.annex_memberships;
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT public.has_min_role('admin') THEN RAISE insufficient_privilege; END IF;
 IF p_status IS NULL OR p_status NOT IN ('active','suspended') OR p_expected_revision IS NULL OR p_expected_revision<0 THEN RAISE EXCEPTION 'Membresía inválida' USING ERRCODE='22023'; END IF;
 SELECT * INTO old_row FROM private.annex_memberships WHERE church_id=p_church_id AND annex_id=p_annex_id AND user_id=p_user_id FOR UPDATE;
 IF coalesce(old_row.revision,0)<>p_expected_revision THEN RAISE EXCEPTION 'La membresía cambió. Actualizá.' USING ERRCODE='PT409'; END IF;
 INSERT INTO private.annex_memberships(church_id,annex_id,user_id,status) VALUES(p_church_id,p_annex_id,p_user_id,p_status)
 ON CONFLICT(church_id,annex_id,user_id) DO UPDATE SET status=excluded.status,revision=private.annex_memberships.revision+1 RETURNING * INTO saved;
 INSERT INTO private.identity_audit(actor_id,church_id,user_id,action,before_data,after_data) VALUES(public.current_uid(),p_church_id,p_user_id,'annex.membership',to_jsonb(old_row),to_jsonb(saved));
 RETURN to_jsonb(saved);
END $$;
CREATE FUNCTION public.get_service_offline_settings(p_church_id uuid,p_service_id text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.can_access_service(p_church_id,p_service_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN coalesce((SELECT to_jsonb(b) FROM private.service_annexes b WHERE b.church_id=p_church_id AND b.service_id=p_service_id),'null'::jsonb);
END $$;
CREATE FUNCTION public.save_service_offline_settings(p_church_id uuid,p_service_id text,p_annex_id uuid,p_rights text,p_credit text,p_readings jsonb,p_expected_revision integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old_row private.service_annexes; saved private.service_annexes; reading jsonb;
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT public.has_min_role('admin') THEN RAISE insufficient_privilege; END IF;
 IF p_rights IS NULL OR p_rights NOT IN ('original','authorized','public-domain-verified') OR p_credit IS NULL OR char_length(btrim(p_credit)) NOT BETWEEN 1 AND 2000 OR p_expected_revision IS NULL OR p_expected_revision<0 OR jsonb_typeof(p_readings) IS DISTINCT FROM 'array' OR jsonb_array_length(p_readings)>50 THEN RAISE EXCEPTION 'Declaración de contenido inválida' USING ERRCODE='22023'; END IF;
 FOR reading IN SELECT value FROM jsonb_array_elements(p_readings) LOOP
  IF jsonb_typeof(reading) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(reading))<>4 OR
    jsonb_typeof(reading->'reference') IS DISTINCT FROM 'string' OR char_length(btrim(reading->>'reference')) NOT BETWEEN 1 AND 200 OR
    jsonb_typeof(reading->'version') IS DISTINCT FROM 'string' OR char_length(btrim(reading->>'version')) NOT BETWEEN 1 AND 160 OR
    jsonb_typeof(reading->'text') IS DISTINCT FROM 'string' OR char_length(btrim(reading->>'text')) NOT BETWEEN 1 AND 100000 OR
    jsonb_typeof(reading->'source') IS DISTINCT FROM 'string' OR char_length(btrim(reading->>'source')) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Lectura complementaria inválida' USING ERRCODE='22023'; END IF;
 END LOOP;
 SELECT * INTO old_row FROM private.service_annexes WHERE church_id=p_church_id AND service_id=p_service_id FOR UPDATE;
 IF coalesce(old_row.revision,0)<>p_expected_revision THEN RAISE EXCEPTION 'La asignación cambió. Actualizá.' USING ERRCODE='PT409'; END IF;
 INSERT INTO private.service_annexes(church_id,service_id,annex_id,rights,credit,readings) VALUES(p_church_id,p_service_id,p_annex_id,p_rights,btrim(p_credit),p_readings)
 ON CONFLICT(church_id,service_id) DO UPDATE SET annex_id=excluded.annex_id,rights=excluded.rights,credit=excluded.credit,readings=excluded.readings,revision=private.service_annexes.revision+1 RETURNING * INTO saved;
 INSERT INTO private.identity_audit(actor_id,church_id,action,before_data,after_data) VALUES(public.current_uid(),p_church_id,'service.offline',to_jsonb(old_row),to_jsonb(saved));
 RETURN to_jsonb(saved);
END $$;
CREATE FUNCTION public.get_service_offline_source(p_church_id uuid,p_annex_id uuid,p_service_id text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE plan private.service_plans; binding private.service_annexes; annex private.annexes;
BEGIN
 IF public.current_uid() IS NULL OR NOT private.can_access_service(p_church_id,p_service_id,false) THEN RAISE insufficient_privilege; END IF;
 SELECT * INTO binding FROM private.service_annexes WHERE church_id=p_church_id AND service_id=p_service_id AND annex_id=p_annex_id;
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 SELECT * INTO annex FROM private.annexes WHERE church_id=p_church_id AND id=p_annex_id AND status='active';
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 SELECT * INTO plan FROM private.service_plans WHERE church_id=p_church_id AND id=p_service_id AND NOT deleted;
 IF NOT FOUND THEN RAISE EXCEPTION 'Culto no disponible' USING ERRCODE='PT404'; END IF;
 RETURN jsonb_build_object('scope',jsonb_build_object('userId',public.current_uid(),'churchId',p_church_id,'annexId',p_annex_id,'serviceId',p_service_id),
  'serviceRevision',plan.revision,'assignmentRevision',binding.revision,'annexRevision',annex.revision,
  'churchName',(SELECT name FROM private.churches WHERE id=p_church_id),'annexName',annex.name,
  'rights',jsonb_build_object('kind',binding.rights,'credit',binding.credit),'service',plan.record->'service','readings',binding.readings);
END $$;
CREATE OR REPLACE FUNCTION public.list_service_plans(p_church_id uuid) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.can_plan(p_church_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN QUERY SELECT p.record||jsonb_build_object('revision',p.revision) FROM private.service_plans p
 WHERE p.church_id=p_church_id AND NOT p.deleted AND private.can_access_service(p_church_id,p.id,false) ORDER BY p.updated_at DESC,p.id;
END $$;
ALTER FUNCTION public.save_service_plan(uuid,text,jsonb,integer,boolean,uuid) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.save_service_plan(uuid,text,jsonb,integer,boolean,uuid) FROM PUBLIC,lvm_user,lvm_anon,lvm_api;
CREATE FUNCTION public.save_service_plan(p_church_id uuid,p_id text,p_record jsonb,p_expected_revision integer,p_deleted boolean,p_operation_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT private.can_access_service(p_church_id,p_id,true) THEN RAISE insufficient_privilege; END IF;
 RETURN private.save_service_plan(p_church_id,p_id,p_record,p_expected_revision,p_deleted,p_operation_id);
END $$;
REVOKE ALL ON FUNCTION public.save_service_plan(uuid,text,jsonb,integer,boolean,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_service_plan(uuid,text,jsonb,integer,boolean,uuid) TO lvm_user;
ALTER FUNCTION public.get_worship_exchange(uuid,text) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.get_worship_exchange(uuid,text) FROM PUBLIC,lvm_user,lvm_anon,lvm_api;
CREATE FUNCTION public.get_worship_exchange(p_church_id uuid,p_service_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT private.can_access_service(p_church_id,p_service_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN private.get_worship_exchange(p_church_id,p_service_id);
END $$;
REVOKE ALL ON FUNCTION public.get_worship_exchange(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_worship_exchange(uuid,text) TO lvm_user;
ALTER FUNCTION public.save_worship_plan(uuid,text,jsonb,integer,integer,uuid) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.save_worship_plan(uuid,text,jsonb,integer,integer,uuid) FROM PUBLIC,lvm_user,lvm_anon,lvm_api;
CREATE FUNCTION public.save_worship_plan(p_church_id uuid,p_service_id text,p_plan jsonb,p_expected_revision integer,p_service_revision integer,p_operation_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT private.can_access_service(p_church_id,p_service_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN private.save_worship_plan(p_church_id,p_service_id,p_plan,p_expected_revision,p_service_revision,p_operation_id);
END $$;
REVOKE ALL ON FUNCTION public.save_worship_plan(uuid,text,jsonb,integer,integer,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_worship_plan(uuid,text,jsonb,integer,integer,uuid) TO lvm_user;
ALTER FUNCTION public.apply_worship_plan(uuid,text,integer,integer,uuid) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.apply_worship_plan(uuid,text,integer,integer,uuid) FROM PUBLIC,lvm_user,lvm_anon,lvm_api;
CREATE FUNCTION public.apply_worship_plan(p_church_id uuid,p_service_id text,p_plan_revision integer,p_service_revision integer,p_operation_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT private.can_access_service(p_church_id,p_service_id,true) THEN RAISE insufficient_privilege; END IF;
 RETURN private.apply_worship_plan(p_church_id,p_service_id,p_plan_revision,p_service_revision,p_operation_id);
END $$;
REVOKE ALL ON FUNCTION public.apply_worship_plan(uuid,text,integer,integer,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_worship_plan(uuid,text,integer,integer,uuid) TO lvm_user;
REVOKE ALL ON FUNCTION public.list_annexes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_annexes(uuid) TO lvm_user;
REVOKE ALL ON FUNCTION public.save_annex(uuid,uuid,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_annex(uuid,uuid,text,text,integer) TO lvm_user;
REVOKE ALL ON FUNCTION public.list_annex_memberships(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_annex_memberships(uuid,uuid) TO lvm_user;
REVOKE ALL ON FUNCTION public.save_annex_membership(uuid,uuid,uuid,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_annex_membership(uuid,uuid,uuid,text,integer) TO lvm_user;
REVOKE ALL ON FUNCTION public.get_service_offline_settings(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_service_offline_settings(uuid,text) TO lvm_user;
REVOKE ALL ON FUNCTION public.save_service_offline_settings(uuid,text,uuid,text,text,jsonb,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_service_offline_settings(uuid,text,uuid,text,text,jsonb,integer) TO lvm_user;
REVOKE ALL ON FUNCTION public.get_service_offline_source(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_service_offline_source(uuid,uuid,text) TO lvm_user;
INSERT INTO private.migrations(version) VALUES('013_offline_service_annexes');
NOTIFY pgrst,'reload schema';
COMMIT;

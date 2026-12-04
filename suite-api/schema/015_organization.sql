BEGIN;
-- Private organization reuses accounts and church/annex membership. No CMS roles.
CREATE TABLE private.organization_ministries (
 id uuid PRIMARY KEY, church_id uuid NOT NULL, annex_id uuid NOT NULL,
 name text NOT NULL CHECK(char_length(btrim(name)) BETWEEN 1 AND 160),
 status text NOT NULL CHECK(status IN ('active','archived')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 UNIQUE(church_id,annex_id,id),
 FOREIGN KEY(church_id,annex_id) REFERENCES private.annexes(church_id,id)
);
CREATE TABLE private.organization_teams (
 id uuid PRIMARY KEY, church_id uuid NOT NULL, annex_id uuid NOT NULL, ministry_id uuid NOT NULL,
 name text NOT NULL CHECK(char_length(btrim(name)) BETWEEN 1 AND 160),
 status text NOT NULL CHECK(status IN ('active','archived')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 UNIQUE(church_id,annex_id,id),
 FOREIGN KEY(church_id,annex_id,ministry_id) REFERENCES private.organization_ministries(church_id,annex_id,id)
);
CREATE TABLE private.organization_team_members (
 id uuid PRIMARY KEY, church_id uuid NOT NULL, annex_id uuid NOT NULL, team_id uuid NOT NULL, user_id uuid,
 role text NOT NULL CHECK(role IN ('member','responsible')),
 status text NOT NULL CHECK(status IN ('active','archived')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 UNIQUE(church_id,annex_id,team_id,user_id),
 FOREIGN KEY(church_id,annex_id,team_id) REFERENCES private.organization_teams(church_id,annex_id,id),
 FOREIGN KEY(church_id,annex_id,user_id) REFERENCES private.annex_memberships(church_id,annex_id,user_id) ON DELETE SET NULL (user_id),
 CHECK(user_id IS NOT NULL OR status='archived')
);
CREATE UNIQUE INDEX one_organization_responsible ON private.organization_team_members(team_id) WHERE role='responsible' AND status='active';
CREATE TABLE private.organization_history (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, church_id uuid NOT NULL REFERENCES private.churches,
 annex_id uuid NOT NULL REFERENCES private.annexes, actor_id uuid NOT NULL,
 entity_kind text NOT NULL, entity_id uuid NOT NULL, operation_id uuid NOT NULL,
 before_data jsonb, after_data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE private.organization_operations (
 church_id uuid NOT NULL REFERENCES private.churches, operation_id uuid NOT NULL,
 actor_id uuid NOT NULL, request jsonb NOT NULL, response jsonb NOT NULL,
 PRIMARY KEY(church_id,operation_id)
);
REVOKE ALL ON private.organization_ministries,private.organization_teams,private.organization_team_members,private.organization_history,private.organization_operations FROM PUBLIC,lvm_anon,lvm_user,lvm_api;

CREATE FUNCTION private.organization_allowed(c uuid,a uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.current_uid() IS NOT NULL AND EXISTS(
 SELECT FROM private.churches ch JOIN private.annexes an ON an.church_id=ch.id
 WHERE ch.id=c AND an.id=a AND ch.status='active' AND an.status='active' AND (
 public.has_min_role('admin') OR EXISTS(
 SELECT FROM private.church_memberships cm JOIN private.annex_memberships am ON am.church_id=cm.church_id AND am.user_id=cm.user_id
 WHERE cm.church_id=c AND cm.user_id=public.current_uid() AND cm.role='admin' AND cm.status='active' AND am.annex_id=a AND am.status='active')))
$$;
REVOKE ALL ON FUNCTION private.organization_allowed(uuid,uuid) FROM PUBLIC,lvm_anon,lvm_user,lvm_api;

CREATE FUNCTION public.list_organization_scopes() RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF public.current_uid() IS NULL THEN RAISE insufficient_privilege; END IF;
 RETURN QUERY SELECT jsonb_build_object('churchId',c.id,'churchName',c.name,'annexId',a.id,'annexName',a.name)
 FROM private.churches c JOIN private.annexes a ON a.church_id=c.id
 WHERE private.organization_allowed(c.id,a.id) ORDER BY c.name,a.name,a.id;
END $$;

CREATE FUNCTION public.get_organization(p_church_id uuid,p_annex_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.organization_allowed(p_church_id,p_annex_id) THEN RAISE insufficient_privilege; END IF;
 RETURN jsonb_build_object('ministries',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.name,m.id) FROM private.organization_ministries m WHERE m.church_id=p_church_id AND m.annex_id=p_annex_id),'[]'),
 'teams',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.name,t.id) FROM private.organization_teams t WHERE t.church_id=p_church_id AND t.annex_id=p_annex_id),'[]'),
 'members',coalesce((SELECT jsonb_agg(to_jsonb(m)||jsonb_build_object('display_name',coalesce(u.display_name,'Cuenta eliminada')) ORDER BY u.display_name,m.id) FROM private.organization_team_members m LEFT JOIN public.users u ON u.id=m.user_id WHERE m.church_id=p_church_id AND m.annex_id=p_annex_id),'[]'),
 'eligibleMembers',coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',u.id,'display_name',u.display_name) ORDER BY u.display_name,u.id)
 FROM private.church_memberships cm JOIN private.annex_memberships am ON am.church_id=cm.church_id AND am.user_id=cm.user_id JOIN public.users u ON u.id=cm.user_id
 WHERE cm.church_id=p_church_id AND cm.status='active' AND am.annex_id=p_annex_id AND am.status='active'),'[]'),
 'history',coalesce((SELECT jsonb_agg(h ORDER BY h.id DESC) FROM (SELECT id,actor_id,entity_kind,entity_id,before_data,after_data,created_at FROM private.organization_history
 WHERE church_id=p_church_id AND annex_id=p_annex_id ORDER BY id DESC LIMIT 200) h),'[]'));
END $$;

CREATE FUNCTION public.mutate_organization(p_church_id uuid,p_annex_id uuid,p_operation_id uuid,p_action text,p_entity_id uuid,p_expected_revision integer,p_payload jsonb,p_team_revision integer DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old_data jsonb; saved jsonb; result jsonb; fingerprint jsonb; changed_team jsonb; op private.organization_operations;
 parent private.organization_ministries; team private.organization_teams; existing private.organization_team_members;
 target_ministry uuid; target_team uuid; target_user uuid; current_revision integer;
BEGIN
 -- Identity suspension and annex membership changes use this same lock.
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT private.organization_allowed(p_church_id,p_annex_id) THEN RAISE insufficient_privilege; END IF;
 IF p_operation_id IS NULL OR p_entity_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision<0 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN
 RAISE EXCEPTION 'Operación organizacional inválida' USING ERRCODE='22023'; END IF;
 fingerprint:=jsonb_build_object('annex',p_annex_id,'action',p_action,'entity',p_entity_id,'revision',p_expected_revision,'payload',p_payload,'teamRevision',p_team_revision);
 SELECT * INTO op FROM private.organization_operations WHERE church_id=p_church_id AND operation_id=p_operation_id;
 IF FOUND THEN
 IF op.actor_id IS DISTINCT FROM public.current_uid() OR op.request IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'UUID reutilizado con otra operación' USING ERRCODE='PT409'; END IF;
 RETURN op.response;
 END IF;
 IF p_action IN ('ministry.save','team.save') THEN
 IF jsonb_typeof(p_payload->'name') IS DISTINCT FROM 'string' OR char_length(btrim(p_payload->>'name')) NOT BETWEEN 1 AND 160 OR p_payload->>'status' NOT IN ('active','archived') OR p_payload->>'status' IS NULL THEN
 RAISE EXCEPTION 'Nombre o estado inválido' USING ERRCODE='22023'; END IF;
 IF p_action='ministry.save' THEN
 IF p_payload-ARRAY['name','status']<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos inválidos' USING ERRCODE='22023'; END IF;
 SELECT to_jsonb(m) INTO old_data FROM private.organization_ministries m WHERE id=p_entity_id;
 ELSE
 IF p_payload-ARRAY['name','status','ministry_id']<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos inválidos' USING ERRCODE='22023'; END IF;
 target_ministry:=(p_payload->>'ministry_id')::uuid;
 SELECT * INTO parent FROM private.organization_ministries WHERE id=target_ministry AND church_id=p_church_id AND annex_id=p_annex_id AND status='active';
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 SELECT to_jsonb(t) INTO old_data FROM private.organization_teams t WHERE id=p_entity_id;
 END IF;
 ELSE IF p_action='member.save' THEN
 IF p_payload-ARRAY['team_id','user_id','role','status']<>'{}'::jsonb OR p_payload->>'role' IS NULL OR p_payload->>'role' NOT IN ('member','responsible') OR p_payload->>'status' IS NULL OR p_payload->>'status' NOT IN ('active','archived') THEN RAISE EXCEPTION 'Asignación inválida' USING ERRCODE='22023'; END IF;
 target_team:=(p_payload->>'team_id')::uuid; target_user:=(p_payload->>'user_id')::uuid;
 IF target_user IS NULL THEN RAISE EXCEPTION 'Se requiere un miembro existente' USING ERRCODE='22023'; END IF;
 SELECT * INTO team FROM private.organization_teams WHERE id=target_team AND church_id=p_church_id AND annex_id=p_annex_id AND status='active';
 IF NOT FOUND OR NOT EXISTS(SELECT FROM private.organization_ministries WHERE id=team.ministry_id AND status='active') THEN RAISE insufficient_privilege; END IF;
 IF p_team_revision IS NULL OR p_team_revision<>team.revision THEN RAISE EXCEPTION 'El equipo cambió. Recargá antes de asignar.' USING ERRCODE='PT409'; END IF;
 SELECT * INTO existing FROM private.organization_team_members WHERE id=p_entity_id;
 IF FOUND AND (existing.team_id IS DISTINCT FROM target_team OR existing.user_id IS DISTINCT FROM target_user) THEN RAISE insufficient_privilege; END IF;
 old_data:=CASE WHEN existing.id IS NOT NULL THEN to_jsonb(existing) ELSE NULL END;
 IF p_payload->>'status'='active' AND NOT EXISTS(SELECT FROM private.church_memberships cm JOIN private.annex_memberships am ON am.church_id=cm.church_id AND am.user_id=cm.user_id
 WHERE cm.church_id=p_church_id AND cm.user_id=target_user AND cm.status='active' AND am.annex_id=p_annex_id AND am.status='active') THEN RAISE insufficient_privilege; END IF;
 IF p_payload->>'status'='active' AND p_payload->>'role'='responsible' AND EXISTS(SELECT FROM private.organization_team_members WHERE team_id=target_team AND id<>p_entity_id AND role='responsible' AND status='active') THEN
 RAISE EXCEPTION 'El equipo ya tiene un responsable. Cambiá su función primero.' USING ERRCODE='PT409'; END IF;
 ELSE RAISE EXCEPTION 'Acción inválida' USING ERRCODE='22023'; END IF; END IF;
 IF old_data IS NOT NULL AND (old_data->>'church_id' IS DISTINCT FROM p_church_id::text OR old_data->>'annex_id' IS DISTINCT FROM p_annex_id::text) THEN RAISE insufficient_privilege; END IF;
 current_revision:=coalesce((old_data->>'revision')::integer,0);
 IF current_revision<>p_expected_revision THEN RAISE EXCEPTION 'La estructura cambió. Conservá tus cambios y recargá.' USING ERRCODE='PT409'; END IF;
 IF p_action='ministry.save' THEN
 IF p_payload->>'status'='archived' AND EXISTS(SELECT FROM private.organization_teams WHERE ministry_id=p_entity_id AND status='active') THEN RAISE EXCEPTION 'Archivá primero los equipos activos.' USING ERRCODE='PT409'; END IF;
 INSERT INTO private.organization_ministries(id,church_id,annex_id,name,status) VALUES(p_entity_id,p_church_id,p_annex_id,btrim(p_payload->>'name'),p_payload->>'status')
 ON CONFLICT(id) DO UPDATE SET name=excluded.name,status=excluded.status,revision=private.organization_ministries.revision+1 RETURNING to_jsonb(organization_ministries.*) INTO saved;
 ELSIF p_action='team.save' THEN
 IF old_data IS NOT NULL AND old_data->>'ministry_id' IS DISTINCT FROM target_ministry::text THEN RAISE insufficient_privilege; END IF;
 IF p_payload->>'status'='archived' AND EXISTS(SELECT FROM private.organization_team_members WHERE team_id=p_entity_id AND status='active') THEN RAISE EXCEPTION 'Retirá primero las asignaciones activas.' USING ERRCODE='PT409'; END IF;
 INSERT INTO private.organization_teams(id,church_id,annex_id,ministry_id,name,status) VALUES(p_entity_id,p_church_id,p_annex_id,target_ministry,btrim(p_payload->>'name'),p_payload->>'status')
 ON CONFLICT(id) DO UPDATE SET name=excluded.name,status=excluded.status,revision=private.organization_teams.revision+1 RETURNING to_jsonb(organization_teams.*) INTO saved;
 ELSE
 INSERT INTO private.organization_team_members(id,church_id,annex_id,team_id,user_id,role,status) VALUES(p_entity_id,p_church_id,p_annex_id,target_team,target_user,p_payload->>'role',p_payload->>'status')
 ON CONFLICT(id) DO UPDATE SET role=excluded.role,status=excluded.status,revision=private.organization_team_members.revision+1 RETURNING to_jsonb(organization_team_members.*) INTO saved;
 UPDATE private.organization_teams SET revision=revision+1 WHERE id=target_team RETURNING to_jsonb(organization_teams.*) INTO changed_team;
 INSERT INTO private.organization_history(church_id,annex_id,actor_id,entity_kind,entity_id,operation_id,before_data,after_data)
 VALUES(p_church_id,p_annex_id,public.current_uid(),'team.members',target_team,p_operation_id,to_jsonb(team),changed_team);
 END IF;
 INSERT INTO private.organization_history(church_id,annex_id,actor_id,entity_kind,entity_id,operation_id,before_data,after_data)
 VALUES(p_church_id,p_annex_id,public.current_uid(),p_action,p_entity_id,p_operation_id,old_data,saved);
 result:=jsonb_build_object('action',p_action,'row',saved);
 INSERT INTO private.organization_operations(church_id,operation_id,actor_id,request,response) VALUES(p_church_id,p_operation_id,public.current_uid(),fingerprint,result);
 RETURN result;
END $$;

CREATE FUNCTION private.organization_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'El historial organizacional es inmutable' USING ERRCODE='55000'; END $$;
-- Existing account deletion must archive assignments, not delete audit history
-- or retain a live responsible assignment that can no longer be administered.
CREATE FUNCTION private.organization_account_removed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM private.churches WHERE id=OLD.church_id FOR UPDATE;
 NEW.status:='archived'; NEW.revision:=OLD.revision+1;
 UPDATE private.organization_teams SET revision=revision+1 WHERE id=OLD.team_id;
 INSERT INTO private.organization_history(church_id,annex_id,actor_id,entity_kind,entity_id,operation_id,before_data,after_data)
 VALUES(OLD.church_id,OLD.annex_id,coalesce(public.current_uid(),OLD.user_id),'account.removed',OLD.id,gen_random_uuid(),to_jsonb(OLD),to_jsonb(NEW));
 RETURN NEW;
END $$;
CREATE TRIGGER organization_account_removed BEFORE UPDATE OF user_id ON private.organization_team_members FOR EACH ROW WHEN(OLD.user_id IS NOT NULL AND NEW.user_id IS NULL) EXECUTE FUNCTION private.organization_account_removed();
CREATE TRIGGER organization_history_immutable BEFORE UPDATE OR DELETE ON private.organization_history FOR EACH ROW EXECUTE FUNCTION private.organization_immutable();
REVOKE ALL ON FUNCTION private.organization_immutable() FROM PUBLIC,lvm_user,lvm_anon,lvm_api;
REVOKE ALL ON FUNCTION private.organization_account_removed() FROM PUBLIC,lvm_user,lvm_anon,lvm_api;
REVOKE ALL ON FUNCTION public.list_organization_scopes(),public.get_organization(uuid,uuid),public.mutate_organization(uuid,uuid,uuid,text,uuid,integer,jsonb,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_organization_scopes(),public.get_organization(uuid,uuid),public.mutate_organization(uuid,uuid,uuid,text,uuid,integer,jsonb,integer) TO lvm_user;
INSERT INTO private.migrations(version) VALUES('015_organization');
NOTIFY pgrst,'reload schema';
COMMIT;

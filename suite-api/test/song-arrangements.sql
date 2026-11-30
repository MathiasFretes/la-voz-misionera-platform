-- Disposable PostgreSQL regression. No institutional data; all fixtures roll back.
BEGIN;
INSERT INTO public.users(id,role) VALUES
 ('00000000-0000-4000-9400-000000000001','admin'),('00000000-0000-4000-9400-000000000002','user'),
 ('00000000-0000-4000-9400-000000000003','user'),('00000000-0000-4000-9400-000000000004','user');
INSERT INTO private.churches(id,name) VALUES('00000000-0000-4000-9400-000000000010','Arrangement QA');
INSERT INTO private.church_memberships(church_id,user_id,role,status) VALUES
 ('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000002','leader','active'),
 ('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000003','member','active'),
 ('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000004','member','active');
INSERT INTO private.annexes(id,church_id,name,status) VALUES
 ('00000000-0000-4000-9400-000000000011','00000000-0000-4000-9400-000000000010','QA A','active'),
 ('00000000-0000-4000-9400-000000000012','00000000-0000-4000-9400-000000000010','QA B','active');
INSERT INTO private.annex_memberships(church_id,annex_id,user_id,status) VALUES
 ('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000011','00000000-0000-4000-9400-000000000002','active'),
 ('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000011','00000000-0000-4000-9400-000000000003','active'),
 ('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000012','00000000-0000-4000-9400-000000000004','active');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000001"}',true);
INSERT INTO public.songs(id,slug,title,default_key) VALUES('00000000-0000-4000-9400-000000000020','arrangement-qa-original','Original QA','G');
CREATE TEMP TABLE arrangement_fixture(document jsonb, selections jsonb, approved jsonb);
GRANT ALL ON arrangement_fixture TO lvm_user;
INSERT INTO arrangement_fixture(document,selections) VALUES(
 '{"name":"Acústico","genre":"Adoración","preparation":"new","links":[{"label":"Créditos QA","url":"https://example.invalid/original"}],"song":{"songId":"00000000-0000-4000-9400-000000000020","title":"Original QA","key":"G","arrangement":[1],"sections":[{"kind":"verse","label":"Estrofa","lines":[{"text":"😀 Cantamos en comunidad","chords":[{"symbol":"G/B","index":3},{"symbol":"D/F#","index":10}]}]}]}}',
 '[{"arrangementId":"00000000-0000-4000-9400-000000000030","revision":1,"key":"G"},{"arrangementId":"00000000-0000-4000-9400-000000000030","revision":1,"key":"A"}]');
SELECT public.save_service_plan('00000000-0000-4000-9400-000000000010','arrangement-service',
 '{"id":"arrangement-service","venue":"QA A","worshipAfterItemId":"welcome","service":{"schemaVersion":"0.1","id":"arrangement-service","title":"Culto QA","startsAt":"2026-12-02T12:00:00Z","setlist":{"id":"arrangement-set","name":"QA"},"items":[{"id":"welcome","kind":"ANNOUNCEMENT","announcement":{"title":"Bienvenida","body":"Texto manual"}}]}}',0,false);
SELECT public.save_service_offline_settings('00000000-0000-4000-9400-000000000010','arrangement-service','00000000-0000-4000-9400-000000000011','original','Contenido QA original','[]',0);
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000002"}',true);
SET LOCAL ROLE lvm_user;
DO $$ DECLARE c uuid:='00000000-0000-4000-9400-000000000010'; a uuid:='00000000-0000-4000-9400-000000000011'; id uuid:='00000000-0000-4000-9400-000000000030'; source uuid:='00000000-0000-4000-9400-000000000020'; d jsonb; result jsonb;
BEGIN
 SELECT document INTO d FROM arrangement_fixture;
 result:=public.save_song_arrangement(c,a,id,source,d,0,'00000000-0000-4000-9400-000000000090');
 IF result->>'revision'<>'1' OR public.save_song_arrangement(c,a,id,source,d,0,'00000000-0000-4000-9400-000000000090') IS DISTINCT FROM result THEN RAISE EXCEPTION 'Create replay failed'; END IF;
 IF (SELECT count(*) FROM public.get_song_arrangement_versions(c,a,id))<>1 THEN RAISE EXCEPTION 'Duplicate version'; END IF;
 BEGIN
  PERFORM public.save_song_arrangement(c,a,id,source,jsonb_set(d,'{name}','"Changed"'),0,'00000000-0000-4000-9400-000000000090');
  RAISE EXCEPTION 'Reused UUID accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN
  PERFORM public.save_song_arrangement(c,a,id,source,d,0,gen_random_uuid()); RAISE EXCEPTION 'Stale save accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN
  PERFORM public.save_song_arrangement(c,a,id,source,jsonb_set(d,'{song,sections,0,lines,0,chords,0,index}','1'),1,gen_random_uuid());
  RAISE EXCEPTION 'Split UTF16 surrogate accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  PERFORM public.save_song_arrangement(c,a,id,source,jsonb_set(d,'{links,0,url}','"javascript:alert(1)"'),1,gen_random_uuid());
  RAISE EXCEPTION 'Unsafe link accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  PERFORM public.save_song_arrangement(c,a,id,source,jsonb_set(d,'{preparation}','"submitted"'),1,gen_random_uuid());
  RAISE EXCEPTION 'Invalid preparation accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  PERFORM 1 FROM private.song_arrangements; RAISE EXCEPTION 'Direct table access granted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000003"}',true);
DO $$ DECLARE c uuid:='00000000-0000-4000-9400-000000000010'; a uuid:='00000000-0000-4000-9400-000000000011'; result jsonb;
BEGIN
 IF (SELECT count(*) FROM public.list_song_arrangements(c,a))<>1 THEN RAISE EXCEPTION 'Assigned musician cannot read arrangements'; END IF;
 BEGIN
  PERFORM public.save_song_arrangement(c,a,'00000000-0000-4000-9400-000000000030','00000000-0000-4000-9400-000000000020',(SELECT document FROM arrangement_fixture),1,gen_random_uuid());
  RAISE EXCEPTION 'Ordinary musician edited institutional arrangement';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 result:=public.save_worship_arrangements(c,'arrangement-service',(SELECT selections FROM arrangement_fixture),0,1,'00000000-0000-4000-9400-000000000091');
 IF public.save_worship_arrangements(c,'arrangement-service',(SELECT selections FROM arrangement_fixture),0,1,'00000000-0000-4000-9400-000000000091') IS DISTINCT FROM result THEN RAISE EXCEPTION 'Submission replay failed'; END IF;
 IF result->'plan'->'songs'->0->>'key'<>'G' OR result->'plan'->'songs'->1->>'key'<>'A'
  OR result->'plan'->'songs'->1->'sections'->0->'lines'->0->'chords'->0->>'symbol'<>'A/C#'
  OR result->'plan'->'songs'->1->'sections'->0->'lines'->0->'chords'->1->>'symbol'<>'E/G#'
  OR result->'plan'->'songs'->1->'sections'->0->'lines'->0->>'text'<>'😀 Cantamos en comunidad'
 THEN RAISE EXCEPTION 'Independent occurrence keys, root/bass or lyrics changed'; END IF;
 IF (SELECT count(*) FROM public.get_worship_arrangement_occurrences(c,'arrangement-service',1))<>2 THEN RAISE EXCEPTION 'Occurrence replay duplicated provenance'; END IF;
 BEGIN
  PERFORM public.save_worship_arrangements(c,'arrangement-service',(SELECT selections FROM arrangement_fixture),0,1,gen_random_uuid()); RAISE EXCEPTION 'Stale proposal accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN
  PERFORM public.save_worship_arrangements(c,'arrangement-service',jsonb_set((SELECT selections FROM arrangement_fixture),'{0,key}','"Am"'),1,1,gen_random_uuid()); RAISE EXCEPTION 'Transposition changed mode';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000001"}',true);
UPDATE arrangement_fixture SET approved=public.apply_worship_plan('00000000-0000-4000-9400-000000000010','arrangement-service',1,1,gen_random_uuid());
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000002"}',true);
SELECT public.save_song_arrangement('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000011','00000000-0000-4000-9400-000000000030','00000000-0000-4000-9400-000000000020',
 jsonb_set(jsonb_set(document,'{song,sections,0,lines,0,text}','"Texto de la versión nueva"'),'{preparation}','"rehearsed"'),1,gen_random_uuid()) FROM arrangement_fixture;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000003"}',true);
DO $$ DECLARE result jsonb; BEGIN
 result:=public.save_worship_arrangements('00000000-0000-4000-9400-000000000010','arrangement-service',
  jsonb_set((SELECT selections FROM arrangement_fixture),'{1,revision}','2'),1,2,gen_random_uuid());
 IF result->'plan'->'songs'->0->'sections'->0->'lines'->0->>'text'<>'😀 Cantamos en comunidad'
  OR result->'plan'->'songs'->1->'sections'->0->'lines'->0->>'text'<>'Texto de la versión nueva'
  OR result->'plan'->'songs'->1->>'key'<>'A' THEN RAISE EXCEPTION 'Repeated song did not retain independent version/key'; END IF;
END $$;
RESET ROLE;
UPDATE public.songs SET title='Nuevo título de catálogo',chordpro_content='[C]Contenido nuevo' WHERE id='00000000-0000-4000-9400-000000000020';
DO $$ DECLARE c uuid:='00000000-0000-4000-9400-000000000010';
BEGIN
 IF (SELECT count(*) FROM private.song_arrangement_versions)<>2 THEN RAISE EXCEPTION 'Version history missing'; END IF;
 IF (SELECT record FROM private.service_plans WHERE church_id=c AND id='arrangement-service') IS DISTINCT FROM ((SELECT approved FROM arrangement_fixture)-'revision') THEN RAISE EXCEPTION 'Approved service changed with catalog/version'; END IF;
 IF (SELECT record->'service'->'items'->0->>'id' FROM private.service_plans WHERE church_id=c AND id='arrangement-service')<>'welcome' THEN RAISE EXCEPTION 'Manual item lost'; END IF;
 BEGIN
  UPDATE private.song_arrangement_versions SET document='{}' WHERE revision=1; RAISE EXCEPTION 'Version content mutated';
 EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;
 BEGIN
  DELETE FROM private.song_arrangement_versions WHERE revision=1; RAISE EXCEPTION 'Version history deleted';
 EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;
 BEGIN
  DELETE FROM private.worship_arrangement_occurrences; RAISE EXCEPTION 'Provenance deleted';
 EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;
 IF private.transpose_arrangement_chord('A Dios cantamos',2,false)<>'A Dios cantamos' OR private.transpose_arrangement_chord('N.C.',2,false)<>'N.C.' THEN RAISE EXCEPTION 'Unknown annotations transposed'; END IF;
 IF private.transpose_arrangement_chord('C6/9',2,false)<>'D6/9' OR private.transpose_arrangement_chord('C6/9/E',2,false)<>'D6/9/F#' THEN RAISE EXCEPTION 'Extension slash confused with bass'; END IF;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000002"}',true);
SET LOCAL ROLE lvm_user;
DO $$ DECLARE large_doc jsonb; BEGIN
 BEGIN
  SELECT jsonb_set(document,'{song,sections,0,lines}',(SELECT jsonb_agg(jsonb_build_object('text',repeat('x',4500),'chords','[]'::jsonb)) FROM generate_series(1,25))) INTO large_doc FROM arrangement_fixture;
  PERFORM public.save_song_arrangement('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000011','00000000-0000-4000-9400-000000000030','00000000-0000-4000-9400-000000000020',large_doc,2,gen_random_uuid());
  PERFORM public.save_worship_arrangements('00000000-0000-4000-9400-000000000010','arrangement-service',jsonb_set(jsonb_set((SELECT selections FROM arrangement_fixture),'{0,revision}','3'),'{1,revision}','3'),2,2,gen_random_uuid());
  RAISE EXCEPTION 'Oversized repeated repertoire accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000004"}',true);
SET LOCAL ROLE lvm_user;
DO $$ BEGIN
 BEGIN
  PERFORM public.list_song_arrangements('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000011'); RAISE EXCEPTION 'Cross annex history leaked';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  PERFORM public.get_worship_arrangement_occurrences('00000000-0000-4000-9400-000000000010','arrangement-service',1); RAISE EXCEPTION 'Cross annex provenance leaked';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
CREATE FUNCTION private.qa_arrangement_audit_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='arrangement.save' THEN RAISE EXCEPTION 'QA audit failure'; END IF; RETURN NEW; END $$;
CREATE TRIGGER qa_arrangement_audit_failure BEFORE INSERT ON private.identity_audit FOR EACH ROW EXECUTE FUNCTION private.qa_arrangement_audit_failure();
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000002"}',true);
SET LOCAL ROLE lvm_user;
DO $$ BEGIN
 BEGIN
  PERFORM public.save_song_arrangement('00000000-0000-4000-9400-000000000010','00000000-0000-4000-9400-000000000011','00000000-0000-4000-9400-000000000030','00000000-0000-4000-9400-000000000020',(SELECT document FROM arrangement_fixture),2,gen_random_uuid());
  RAISE EXCEPTION 'Audit failure did not abort write';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'QA audit failure' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
DROP TRIGGER qa_arrangement_audit_failure ON private.identity_audit;
DROP FUNCTION private.qa_arrangement_audit_failure();
DO $$ BEGIN
 IF (SELECT revision FROM private.song_arrangements)<>2 OR (SELECT count(*) FROM private.song_arrangement_versions)<>2 THEN RAISE EXCEPTION 'Audit failure left partial write'; END IF;
END $$;
UPDATE private.annex_memberships SET status='suspended' WHERE user_id='00000000-0000-4000-9400-000000000003';
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9400-000000000003"}',true);
SET LOCAL ROLE lvm_user;
DO $$ BEGIN
 BEGIN
  PERFORM public.save_worship_arrangements('00000000-0000-4000-9400-000000000010','arrangement-service',(SELECT selections FROM arrangement_fixture),0,1,'00000000-0000-4000-9400-000000000091'); RAISE EXCEPTION 'Revoked member replayed private result';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DELETE FROM public.users WHERE id='00000000-0000-4000-9400-000000000002';
DO $$ BEGIN
 IF EXISTS(SELECT FROM private.song_arrangement_versions WHERE actor_id IS NOT NULL) OR (SELECT count(*) FROM private.song_arrangement_versions)<>2 THEN RAISE EXCEPTION 'Actor anonymization lost version content'; END IF;
END $$;
ROLLBACK;

BEGIN;
CREATE TABLE private.song_arrangements (
 id uuid PRIMARY KEY, church_id uuid NOT NULL, annex_id uuid NOT NULL,
 source_song_id uuid NOT NULL REFERENCES public.songs(id) ON DELETE NO ACTION,
 revision integer NOT NULL CHECK(revision>0), created_by uuid REFERENCES public.users ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(church_id,annex_id) REFERENCES private.annexes(church_id,id) ON DELETE NO ACTION
);
CREATE INDEX song_arrangements_scope ON private.song_arrangements(church_id,annex_id,source_song_id);
CREATE TABLE private.song_arrangement_versions (
 arrangement_id uuid NOT NULL REFERENCES private.song_arrangements(id) ON DELETE NO ACTION,
 revision integer NOT NULL CHECK(revision>0), document jsonb NOT NULL,
 actor_id uuid REFERENCES public.users ON DELETE SET NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(arrangement_id,revision)
);
ALTER TABLE private.song_arrangements ADD CONSTRAINT arrangement_current_version
 FOREIGN KEY(id,revision) REFERENCES private.song_arrangement_versions(arrangement_id,revision) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE private.worship_arrangement_occurrences (
 church_id uuid NOT NULL, service_id text NOT NULL, plan_revision integer NOT NULL, ordinal integer NOT NULL CHECK(ordinal>0),
 arrangement_id uuid NOT NULL, arrangement_revision integer NOT NULL,
 PRIMARY KEY(church_id,service_id,plan_revision,ordinal),
 FOREIGN KEY(church_id,service_id,plan_revision) REFERENCES private.worship_plan_history(church_id,service_id,revision) ON DELETE NO ACTION,
 FOREIGN KEY(arrangement_id,arrangement_revision) REFERENCES private.song_arrangement_versions(arrangement_id,revision) ON DELETE NO ACTION
);
CREATE TABLE private.arrangement_operations (
 church_id uuid NOT NULL REFERENCES private.churches(id) ON DELETE NO ACTION, operation_id uuid NOT NULL,
 actor_id uuid REFERENCES public.users ON DELETE SET NULL, request jsonb NOT NULL, response jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(church_id,operation_id)
);
REVOKE ALL ON private.song_arrangements,private.song_arrangement_versions,private.worship_arrangement_occurrences,private.arrangement_operations FROM PUBLIC,lvm_user,lvm_anon,lvm_api;

CREATE FUNCTION private.can_access_arrangements(c uuid,a uuid,editing boolean) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT private.can_plan(c,editing) AND EXISTS(SELECT FROM private.annexes annex WHERE annex.church_id=c AND annex.id=a AND annex.status='active'
  AND (public.has_min_role('admin') OR EXISTS(SELECT FROM private.annex_memberships m
   WHERE m.church_id=c AND m.annex_id=a AND m.user_id=public.current_uid() AND m.status='active')))
$$;
CREATE FUNCTION private.arrangement_object(v jsonb,keys text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN jsonb_typeof(v) IS DISTINCT FROM 'object' THEN false
 ELSE v ?& keys AND (SELECT count(*) FROM jsonb_object_keys(v))=cardinality(keys) END
$$;
CREATE FUNCTION private.arrangement_utf16_boundary(t text,n integer) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE ch text; pos integer:=0;
BEGIN
 IF n=0 THEN RETURN true; END IF;
 FOR ch IN SELECT regexp_split_to_table(t,'') LOOP
  pos:=pos+CASE WHEN ascii(ch)>65535 THEN 2 ELSE 1 END;
  IF pos=n THEN RETURN true; END IF;
  IF pos>n THEN RETURN false; END IF;
 END LOOP;
 RETURN false;
END $$;
CREATE FUNCTION private.validate_arrangement_document(d jsonb,source_id uuid) RETURNS void
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE song jsonb; link jsonb;
BEGIN
 IF NOT private.arrangement_object(d,ARRAY['name','genre','preparation','links','song']) OR octet_length(d::text)>200000 THEN
  RAISE EXCEPTION 'Documento de arreglo inválido' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(d->'name') IS DISTINCT FROM 'string' OR char_length(btrim(d->>'name')) NOT BETWEEN 1 AND 160
  OR jsonb_typeof(d->'genre') IS DISTINCT FROM 'string' OR char_length(d->>'genre')>100
  OR d->>'preparation' NOT IN ('new','rehearsed','assembled') OR jsonb_typeof(d->'preparation') IS DISTINCT FROM 'string'
  OR jsonb_typeof(d->'links') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Metadatos de arreglo inválidos' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(d->'links')>20 THEN RAISE EXCEPTION 'Demasiados enlaces' USING ERRCODE='22023'; END IF;
 FOR link IN SELECT value FROM jsonb_array_elements(d->'links') LOOP
  IF NOT private.arrangement_object(link,ARRAY['label','url']) THEN RAISE EXCEPTION 'Enlace inválido' USING ERRCODE='22023'; END IF;
  IF jsonb_typeof(link->'label') IS DISTINCT FROM 'string' OR char_length(btrim(link->>'label')) NOT BETWEEN 1 AND 120
   OR jsonb_typeof(link->'url') IS DISTINCT FROM 'string' OR char_length(link->>'url')>2000 OR (link->>'url') !~ '^https://[[:alnum:]][^[:space:]]+$'
  THEN RAISE EXCEPTION 'Enlace inválido' USING ERRCODE='22023'; END IF;
 END LOOP;
 song:=d->'song';
 IF song->>'songId' IS DISTINCT FROM source_id::text THEN RAISE EXCEPTION 'Origen de arreglo inválido' USING ERRCODE='22023'; END IF;
 PERFORM private.validate_arrangement_song(song);
END $$;
CREATE FUNCTION private.validate_arrangement_song(song jsonb) RETURNS void
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE section jsonb; line jsonb; chord jsonb; position jsonb;
BEGIN
 IF NOT private.arrangement_object(song,ARRAY['songId','title','key','arrangement','sections']) THEN RAISE EXCEPTION 'Canción de arreglo inválida' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(song->'songId') IS DISTINCT FROM 'string' OR char_length(btrim(song->>'songId')) NOT BETWEEN 1 AND 200 OR jsonb_typeof(song->'title') IS DISTINCT FROM 'string'
  OR char_length(btrim(song->>'title')) NOT BETWEEN 1 AND 300 OR jsonb_typeof(song->'key') IS DISTINCT FROM 'string'
  OR (song->>'key') !~ '^(C|C#|Db|D|D#|Eb|E|F|F#|Gb|G|G#|Ab|A|A#|Bb|B)m?$'
  OR jsonb_typeof(song->'arrangement') IS DISTINCT FROM 'array' OR jsonb_typeof(song->'sections') IS DISTINCT FROM 'array'
 THEN RAISE EXCEPTION 'Canción de arreglo inválida' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(song->'sections') NOT BETWEEN 1 AND 200 OR jsonb_array_length(song->'arrangement')<>jsonb_array_length(song->'sections')
 THEN RAISE EXCEPTION 'Secciones de arreglo inválidas' USING ERRCODE='22023'; END IF;
 FOR position IN SELECT value FROM jsonb_array_elements(song->'arrangement') LOOP
  IF jsonb_typeof(position) IS DISTINCT FROM 'number' OR position::text !~ '^[1-9][0-9]{0,5}$' THEN RAISE EXCEPTION 'Orden de secciones inválido' USING ERRCODE='22023'; END IF;
 END LOOP;
 FOR section IN SELECT value FROM jsonb_array_elements(song->'sections') LOOP
  IF NOT private.arrangement_object(section,ARRAY['kind','label','lines']) THEN RAISE EXCEPTION 'Sección inválida' USING ERRCODE='22023'; END IF;
  IF jsonb_typeof(section->'kind') IS DISTINCT FROM 'string' OR char_length(btrim(section->>'kind')) NOT BETWEEN 1 AND 80
   OR jsonb_typeof(section->'label') IS DISTINCT FROM 'string' OR char_length(btrim(section->>'label')) NOT BETWEEN 1 AND 160
   OR jsonb_typeof(section->'lines') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Sección inválida' USING ERRCODE='22023'; END IF;
  IF jsonb_array_length(section->'lines') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Sección inválida' USING ERRCODE='22023'; END IF;
  FOR line IN SELECT value FROM jsonb_array_elements(section->'lines') LOOP
   IF NOT private.arrangement_object(line,ARRAY['text','chords']) THEN RAISE EXCEPTION 'Línea inválida' USING ERRCODE='22023'; END IF;
   IF jsonb_typeof(line->'text') IS DISTINCT FROM 'string' OR char_length(btrim(line->>'text')) NOT BETWEEN 1 AND 5000
    OR jsonb_typeof(line->'chords') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Línea inválida' USING ERRCODE='22023'; END IF;
   IF jsonb_array_length(line->'chords')>200 THEN RAISE EXCEPTION 'Demasiados acordes' USING ERRCODE='22023'; END IF;
   FOR chord IN SELECT value FROM jsonb_array_elements(line->'chords') LOOP
    IF NOT private.arrangement_object(chord,ARRAY['symbol','index']) THEN RAISE EXCEPTION 'Acorde inválido' USING ERRCODE='22023'; END IF;
    IF jsonb_typeof(chord->'symbol') IS DISTINCT FROM 'string' OR char_length(btrim(chord->>'symbol')) NOT BETWEEN 1 AND 80
     OR jsonb_typeof(chord->'index') IS DISTINCT FROM 'number' OR (chord->>'index') !~ '^[0-9]{1,5}$'
    THEN RAISE EXCEPTION 'Acorde inválido' USING ERRCODE='22023'; END IF;
    IF NOT private.arrangement_utf16_boundary(line->>'text',(chord->>'index')::integer) THEN RAISE EXCEPTION 'Posición de acorde inválida' USING ERRCODE='22023'; END IF;
   END LOOP;
  END LOOP;
 END LOOP;
END $$;
CREATE FUNCTION private.keep_arrangement_history() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND TG_TABLE_NAME='song_arrangement_versions' THEN
  IF NEW.actor_id IS NULL AND (to_jsonb(NEW)-'actor_id')=(to_jsonb(OLD)-'actor_id') THEN RETURN NEW; END IF;
 END IF;
 RAISE EXCEPTION 'El historial de arreglos es inmutable' USING ERRCODE='55000';
END $$;
CREATE TRIGGER immutable_version BEFORE UPDATE OR DELETE ON private.song_arrangement_versions FOR EACH ROW EXECUTE FUNCTION private.keep_arrangement_history();
CREATE TRIGGER immutable_occurrence BEFORE UPDATE OR DELETE ON private.worship_arrangement_occurrences FOR EACH ROW EXECUTE FUNCTION private.keep_arrangement_history();

CREATE OR REPLACE FUNCTION public.get_worship_exchange(p_church_id uuid,p_service_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT private.can_access_service(p_church_id,p_service_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN private.get_worship_exchange(p_church_id,p_service_id)||jsonb_build_object('annexId',
  (SELECT annex_id FROM private.service_annexes WHERE church_id=p_church_id AND service_id=p_service_id));
END $$;
CREATE FUNCTION public.list_song_arrangements(p_church_id uuid,p_annex_id uuid) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.can_access_arrangements(p_church_id,p_annex_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN QUERY SELECT jsonb_build_object('id',a.id,'churchId',a.church_id,'annexId',a.annex_id,'sourceSongId',a.source_song_id,
  'revision',a.revision,'document',v.document,'updatedAt',a.updated_at,'canEdit',private.can_access_arrangements(p_church_id,p_annex_id,true))
 FROM private.song_arrangements a JOIN private.song_arrangement_versions v ON v.arrangement_id=a.id AND v.revision=a.revision
 WHERE a.church_id=p_church_id AND a.annex_id=p_annex_id ORDER BY v.document->>'name',a.id;
END $$;
CREATE FUNCTION public.get_song_arrangement_versions(p_church_id uuid,p_annex_id uuid,p_arrangement_id uuid) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.can_access_arrangements(p_church_id,p_annex_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN QUERY SELECT jsonb_build_object('id',a.id,'sourceSongId',a.source_song_id,'revision',v.revision,'document',v.document,'createdAt',v.created_at)
 FROM private.song_arrangements a JOIN private.song_arrangement_versions v ON v.arrangement_id=a.id
 WHERE a.id=p_arrangement_id AND a.church_id=p_church_id AND a.annex_id=p_annex_id ORDER BY v.revision DESC;
END $$;
CREATE FUNCTION public.save_song_arrangement(p_church_id uuid,p_annex_id uuid,p_arrangement_id uuid,p_source_song_id uuid,p_document jsonb,p_expected_revision integer,p_operation_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old private.song_arrangements; saved private.song_arrangements; op private.arrangement_operations; fingerprint jsonb; result jsonb;
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT private.can_access_arrangements(p_church_id,p_annex_id,true) THEN RAISE insufficient_privilege; END IF;
 IF p_arrangement_id IS NULL OR p_source_song_id IS NULL OR p_operation_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision<0 THEN RAISE EXCEPTION 'Revisión de arreglo inválida' USING ERRCODE='22023'; END IF;
 PERFORM private.validate_arrangement_document(p_document,p_source_song_id);
 fingerprint:=jsonb_build_object('kind','arrangement.save','annex',p_annex_id,'id',p_arrangement_id,'song',p_source_song_id,'document',p_document,'revision',p_expected_revision);
 SELECT * INTO op FROM private.arrangement_operations WHERE church_id=p_church_id AND operation_id=p_operation_id;
 IF FOUND THEN
  IF op.actor_id IS DISTINCT FROM public.current_uid() OR op.request IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'Identificador de operación reutilizado' USING ERRCODE='PT409'; END IF;
  RETURN op.response;
 END IF;
 IF NOT EXISTS(SELECT FROM public.songs WHERE id=p_source_song_id AND status='published' AND NOT is_deleted) THEN RAISE EXCEPTION 'Canción no disponible' USING ERRCODE='PT404'; END IF;
 SELECT * INTO old FROM private.song_arrangements WHERE id=p_arrangement_id FOR UPDATE;
 IF FOUND AND (old.church_id<>p_church_id OR old.annex_id<>p_annex_id OR old.source_song_id<>p_source_song_id) THEN RAISE insufficient_privilege; END IF;
 IF coalesce(old.revision,0)<>p_expected_revision THEN RAISE EXCEPTION 'El arreglo cambió. Conservá tu copia y revisá el historial.' USING ERRCODE='PT409'; END IF;
 INSERT INTO private.song_arrangements(id,church_id,annex_id,source_song_id,revision,created_by) VALUES(p_arrangement_id,p_church_id,p_annex_id,p_source_song_id,1,public.current_uid())
 ON CONFLICT(id) DO UPDATE SET revision=private.song_arrangements.revision+1,updated_at=clock_timestamp()
 WHERE private.song_arrangements.church_id=p_church_id AND private.song_arrangements.annex_id=p_annex_id
  AND private.song_arrangements.source_song_id=p_source_song_id AND private.song_arrangements.revision=p_expected_revision RETURNING * INTO saved;
 IF NOT FOUND THEN RAISE EXCEPTION 'El identificador o la revisión del arreglo cambió' USING ERRCODE='PT409'; END IF;
 INSERT INTO private.song_arrangement_versions(arrangement_id,revision,document,actor_id) VALUES(saved.id,saved.revision,p_document,public.current_uid());
 INSERT INTO private.identity_audit(actor_id,church_id,action,before_data,after_data) VALUES(public.current_uid(),p_church_id,'arrangement.save',to_jsonb(old),jsonb_build_object('id',saved.id,'revision',saved.revision));
 result:=jsonb_build_object('id',saved.id,'churchId',p_church_id,'annexId',p_annex_id,'sourceSongId',p_source_song_id,'revision',saved.revision,'document',p_document);
 INSERT INTO private.arrangement_operations(church_id,operation_id,actor_id,request,response) VALUES(p_church_id,p_operation_id,public.current_uid(),fingerprint,result);
 RETURN result;
END $$;

CREATE FUNCTION private.transpose_arrangement_chord(symbol text,steps integer,flats boolean) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE parts text[]; token text; m text[]; pitch integer; answer text:=''; names text[];
BEGIN
 IF steps=0 THEN RETURN symbol; END IF;
 m:=regexp_match(symbol,'^([A-G])([#b]?)((?:(?:maj|min|dim|aug|sus|add|m|M|ø|°|\+|-)|[0-9#b(),]|6/9)*)(?:/([A-G])([#b]?))?$');
 IF m IS NULL THEN RETURN symbol; END IF;
 parts:=ARRAY[m[1]||m[2]||m[3]];
 IF m[4] IS NOT NULL THEN parts:=parts||ARRAY[m[4]||m[5]]; END IF;
 names:=CASE WHEN flats THEN ARRAY['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'] ELSE ARRAY['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'] END;
 FOREACH token IN ARRAY parts LOOP
  m:=regexp_match(token,'^([A-G])([#b]?)(.*)$');
  IF m IS NULL THEN RETURN symbol; END IF;
  pitch:=CASE m[1] WHEN 'C' THEN 0 WHEN 'D' THEN 2 WHEN 'E' THEN 4 WHEN 'F' THEN 5 WHEN 'G' THEN 7 WHEN 'A' THEN 9 WHEN 'B' THEN 11 END;
  pitch:=pitch+CASE m[2] WHEN '#' THEN 1 WHEN 'b' THEN -1 ELSE 0 END;
  answer:=answer||CASE WHEN answer='' THEN '' ELSE '/' END||names[((pitch+steps+24)%12)+1]||m[3];
 END LOOP;
 RETURN answer;
END $$;
CREATE FUNCTION private.arrangement_song_in_key(song jsonb,target text) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE roots text[]:=ARRAY['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']; original text; target_root text; steps integer;
 section jsonb; line jsonb; chord jsonb; sections jsonb:='[]'; lines jsonb; chords jsonb;
BEGIN
 IF target IS NULL OR target !~ '^(C|C#|Db|D|D#|Eb|E|F|F#|Gb|G|G#|Ab|A|A#|Bb|B)m?$' THEN RAISE EXCEPTION 'Tono inválido' USING ERRCODE='22023'; END IF;
 IF (right(target,1)='m') IS DISTINCT FROM (right(song->>'key',1)='m') THEN RAISE EXCEPTION 'El modo del arreglo no puede cambiar por transposición' USING ERRCODE='22023'; END IF;
 original:=private.transpose_arrangement_chord(regexp_replace(song->>'key','m$',''),12,false);
 target_root:=private.transpose_arrangement_chord(regexp_replace(target,'m$',''),12,false);
 steps:=(array_position(roots,target_root)-array_position(roots,original)+12)%12;
 FOR section IN SELECT value FROM jsonb_array_elements(song->'sections') LOOP
  lines:='[]';
  FOR line IN SELECT value FROM jsonb_array_elements(section->'lines') LOOP
   chords:='[]';
   FOR chord IN SELECT value FROM jsonb_array_elements(line->'chords') LOOP
    chords:=chords||jsonb_build_array(jsonb_set(chord,'{symbol}',to_jsonb(private.transpose_arrangement_chord(chord->>'symbol',steps,target LIKE '%b%'))));
   END LOOP;
   lines:=lines||jsonb_build_array(jsonb_set(line,'{chords}',chords));
  END LOOP;
  sections:=sections||jsonb_build_array(jsonb_set(section,'{lines}',lines));
 END LOOP;
 RETURN jsonb_set(jsonb_set(song,'{key}',to_jsonb(target)),'{sections}',sections);
END $$;

CREATE FUNCTION public.save_worship_arrangements(p_church_id uuid,p_service_id text,p_selections jsonb,p_expected_revision integer,p_service_revision integer,p_operation_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE binding private.service_annexes; op private.arrangement_operations; fingerprint jsonb; selection jsonb; doc jsonb;
 context jsonb; plan jsonb; result jsonb; songs jsonb:='[]'; ordinal integer:=0; version_id uuid; version_revision integer;
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT private.can_access_service(p_church_id,p_service_id,false) OR NOT private.can_prepare_worship(p_church_id) THEN RAISE insufficient_privilege; END IF;
 SELECT * INTO binding FROM private.service_annexes WHERE church_id=p_church_id AND service_id=p_service_id;
 IF NOT FOUND OR NOT private.can_access_arrangements(p_church_id,binding.annex_id,false) THEN RAISE insufficient_privilege; END IF;
 IF p_operation_id IS NULL OR jsonb_typeof(p_selections) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Selección de arreglos inválida' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p_selections) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Selección de arreglos inválida' USING ERRCODE='22023'; END IF;
 fingerprint:=jsonb_build_object('kind','arrangement.submit','service',p_service_id,'annex',binding.annex_id,'selections',p_selections,'revision',p_expected_revision,'serviceRevision',p_service_revision);
 SELECT * INTO op FROM private.arrangement_operations WHERE church_id=p_church_id AND operation_id=p_operation_id;
 IF FOUND THEN
  IF op.actor_id IS DISTINCT FROM public.current_uid() OR op.request IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'Identificador de operación reutilizado' USING ERRCODE='PT409'; END IF;
  RETURN op.response;
 END IF;
 context:=public.get_worship_exchange(p_church_id,p_service_id)->'context';
 FOR selection IN SELECT value FROM jsonb_array_elements(p_selections) LOOP
  IF private.arrangement_object(selection,ARRAY['song']) THEN
   PERFORM private.validate_arrangement_song(selection->'song');
   songs:=songs||jsonb_build_array(selection->'song');
  ELSE
  IF NOT private.arrangement_object(selection,ARRAY['arrangementId','revision','key']) THEN RAISE EXCEPTION 'Selección inválida' USING ERRCODE='22023'; END IF;
  IF jsonb_typeof(selection->'arrangementId') IS DISTINCT FROM 'string' OR (selection->>'arrangementId') !~ '^[a-f0-9-]{36}$'
   OR jsonb_typeof(selection->'revision') IS DISTINCT FROM 'number' OR (selection->>'revision') !~ '^[1-9][0-9]{0,8}$'
   OR jsonb_typeof(selection->'key') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Selección inválida' USING ERRCODE='22023'; END IF;
  version_id:=(selection->>'arrangementId')::uuid; version_revision:=(selection->>'revision')::integer;
  SELECT v.document INTO doc FROM private.song_arrangements a JOIN private.song_arrangement_versions v ON v.arrangement_id=a.id
   WHERE a.id=version_id AND a.church_id=p_church_id AND a.annex_id=binding.annex_id AND v.revision=version_revision;
  IF NOT FOUND THEN RAISE EXCEPTION 'Versión de arreglo no disponible en este anexo' USING ERRCODE='PT404'; END IF;
  songs:=songs||jsonb_build_array(private.arrangement_song_in_key(doc->'song',selection->>'key'));
  END IF;
  IF octet_length(songs::text)>200000 THEN RAISE EXCEPTION 'El repertorio excede el tamaño permitido' USING ERRCODE='22023'; END IF;
 END LOOP;
 plan:=jsonb_build_object('schemaVersion','0.1','serviceId',p_service_id,'setlistId',context->>'setlistId','name',context->>'name','songs',songs);
 IF octet_length(plan::text)>200000 THEN RAISE EXCEPTION 'El repertorio excede el tamaño permitido' USING ERRCODE='22023'; END IF;
 result:=public.save_worship_plan(p_church_id,p_service_id,plan,p_expected_revision,p_service_revision,p_operation_id);
 FOR selection IN SELECT value FROM jsonb_array_elements(p_selections) LOOP
  ordinal:=ordinal+1;
  IF selection ? 'song' THEN CONTINUE; END IF;
  INSERT INTO private.worship_arrangement_occurrences(church_id,service_id,plan_revision,ordinal,arrangement_id,arrangement_revision)
   VALUES(p_church_id,p_service_id,(result->>'revision')::integer,ordinal,(selection->>'arrangementId')::uuid,(selection->>'revision')::integer);
 END LOOP;
 INSERT INTO private.arrangement_operations(church_id,operation_id,actor_id,request,response) VALUES(p_church_id,p_operation_id,public.current_uid(),fingerprint,result);
 RETURN result;
END $$;
CREATE FUNCTION public.get_worship_arrangement_occurrences(p_church_id uuid,p_service_id text,p_plan_revision integer) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.can_access_service(p_church_id,p_service_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN QUERY SELECT jsonb_build_object('ordinal',o.ordinal,'arrangementId',o.arrangement_id,'revision',o.arrangement_revision)
 FROM private.worship_arrangement_occurrences o WHERE o.church_id=p_church_id AND o.service_id=p_service_id AND o.plan_revision=p_plan_revision ORDER BY o.ordinal;
END $$;

REVOKE ALL ON FUNCTION private.can_access_arrangements(uuid,uuid,boolean),private.arrangement_object(jsonb,text[]),private.arrangement_utf16_boundary(text,integer),private.validate_arrangement_document(jsonb,uuid),private.validate_arrangement_song(jsonb),private.keep_arrangement_history(),private.transpose_arrangement_chord(text,integer,boolean),private.arrangement_song_in_key(jsonb,text) FROM PUBLIC,lvm_user,lvm_anon,lvm_api;
REVOKE ALL ON FUNCTION public.list_song_arrangements(uuid,uuid),public.get_song_arrangement_versions(uuid,uuid,uuid),public.save_song_arrangement(uuid,uuid,uuid,uuid,jsonb,integer,uuid),public.save_worship_arrangements(uuid,text,jsonb,integer,integer,uuid),public.get_worship_arrangement_occurrences(uuid,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_song_arrangements(uuid,uuid),public.get_song_arrangement_versions(uuid,uuid,uuid),public.save_song_arrangement(uuid,uuid,uuid,uuid,jsonb,integer,uuid),public.save_worship_arrangements(uuid,text,jsonb,integer,integer,uuid),public.get_worship_arrangement_occurrences(uuid,text,integer) TO lvm_user;
INSERT INTO private.migrations(version) VALUES('014_song_arrangements');
NOTIFY pgrst,'reload schema';
COMMIT;

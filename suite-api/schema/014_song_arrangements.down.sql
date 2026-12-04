-- Lossless only while this capability is unused. Never discard version/provenance data.
BEGIN;
DO $$ BEGIN
 IF EXISTS(SELECT FROM private.song_arrangements) OR EXISTS(SELECT FROM private.song_arrangement_versions)
  OR EXISTS(SELECT FROM private.worship_arrangement_occurrences) OR EXISTS(SELECT FROM private.arrangement_operations)
 THEN RAISE EXCEPTION 'Rollback bloqueado: conservar el historial y preparar una migración hacia adelante.' USING ERRCODE='55000'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.get_worship_exchange(p_church_id uuid,p_service_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM private.churches WHERE id=p_church_id FOR UPDATE;
 IF NOT private.can_access_service(p_church_id,p_service_id,false) THEN RAISE insufficient_privilege; END IF;
 RETURN private.get_worship_exchange(p_church_id,p_service_id);
END $$;
DROP FUNCTION public.get_worship_arrangement_occurrences(uuid,text,integer);
DROP FUNCTION public.save_worship_arrangements(uuid,text,jsonb,integer,integer,uuid);
DROP FUNCTION public.save_song_arrangement(uuid,uuid,uuid,uuid,jsonb,integer,uuid);
DROP FUNCTION public.get_song_arrangement_versions(uuid,uuid,uuid);
DROP FUNCTION public.list_song_arrangements(uuid,uuid);
DROP FUNCTION private.arrangement_song_in_key(jsonb,text);
DROP FUNCTION private.transpose_arrangement_chord(text,integer,boolean);
DROP FUNCTION private.validate_arrangement_document(jsonb,uuid);
DROP FUNCTION private.validate_arrangement_song(jsonb);
DROP FUNCTION private.arrangement_utf16_boundary(text,integer);
DROP FUNCTION private.arrangement_object(jsonb,text[]);
DROP FUNCTION private.can_access_arrangements(uuid,uuid,boolean);
DROP TABLE private.worship_arrangement_occurrences;
ALTER TABLE private.song_arrangements DROP CONSTRAINT arrangement_current_version;
DROP TABLE private.song_arrangement_versions;
DROP TABLE private.song_arrangements;
DROP TABLE private.arrangement_operations;
DROP FUNCTION private.keep_arrangement_history();
DELETE FROM private.migrations WHERE version='014_song_arrangements';
NOTIFY pgrst,'reload schema';
COMMIT;

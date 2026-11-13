-- Operator-only parameterized statement, không tự kết nối DB.
-- $1 session UUID, $2 branch UUID, $3 exact preview metadata JSON,
-- $4 incident/review ticket, $5 bằng chứng LiveKit Room không còn tồn tại.
-- Chỉ chạy sau approval riêng; BEGIN + SET LOCAL lock_timeout/statement_timeout.
-- Phải nhận đúng một row; zero rows = stale/unsafe, ROLLBACK và preview lại.
WITH resolved AS (
UPDATE public.livekit_session
SET metadata = metadata || jsonb_build_object(
  'quarantinedRooms', '[]'::jsonb,
  'quarantineResolutions', COALESCE(metadata->'quarantineResolutions','[]'::jsonb) ||
    jsonb_build_array(jsonb_build_object(
      'at', clock_timestamp(), 'operator', current_user,
      'ticket', $4::text, 'evidence', $5::text,
      'rooms', metadata->'quarantinedRooms'))),
    updated_at = now()
WHERE id=$1::uuid AND scope_branch_id=$2::uuid AND metadata=$3::jsonb
  AND length(trim($4::text))>0 AND length(trim($5::text))>0
  AND finalized_at IS NOT NULL
  AND COALESCE(metadata->'launch'->>'state','retired')='retired'
  AND COALESCE(metadata->>'launchQuarantine','false')='false'
  AND COALESCE(metadata->>'cleanupPending','false')='false'
  AND COALESCE(metadata->>'reconcilePending','false')='false'
  AND COALESCE(metadata->>'legacyCleanupRequired','false')='false'
  AND COALESCE(metadata->'cleanupIntents','[]'::jsonb)='[]'::jsonb
  AND jsonb_array_length(metadata->'quarantinedRooms')>0
RETURNING id, schedule_id, scope_branch_id, metadata
) SELECT * FROM resolved;

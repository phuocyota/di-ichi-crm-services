-- Operator-only; không tự kết nối DB hoặc phụ thuộc feature flags.
-- $1 session UUID, $2 branch UUID, $3 exact metadata JSON từ preview,
-- $4 incident/review ticket, $5 bằng chứng Room generation không tồn tại.
-- Chỉ thực thi sau approval riêng trong transaction có lock/statement timeout.
-- Phải nhận đúng một row; zero rows => ROLLBACK, kiểm tra lại snapshot.
-- Retire generation, finalize session, giữ cleanup durable cho worker kiểm tra lại.
WITH resolved AS (
  UPDATE public.livekit_session
  SET status = 'ended', ended_at = COALESCE(ended_at, now()),
      finalized_at = COALESCE(finalized_at, now()),
      ended_reason = 'admin_ended', updated_at = now(),
      metadata = metadata || jsonb_build_object(
        'launchQuarantine', false,
        'launch', (metadata->'launch') || '{"state":"retired"}'::jsonb,
        'reconcilePending', false,
        'retiredRooms', COALESCE(metadata->'retiredRooms','[]'::jsonb) ||
          jsonb_build_array(jsonb_build_object(
            'generation', metadata->'launch'->>'generation',
            'roomName', room_name, 'roomSid', livekit_room_sid)),
        'cleanupPending', true,
        'cleanupIntents', COALESCE(metadata->'cleanupIntents','[]'::jsonb) ||
          jsonb_build_array(jsonb_build_object(
            'id', gen_random_uuid(), 'generation', metadata->'launch'->>'generation',
            'roomName', room_name, 'roomSid', livekit_room_sid)),
        'quarantineResolutions', COALESCE(metadata->'quarantineResolutions','[]'::jsonb) ||
          jsonb_build_array(jsonb_build_object(
            'at', clock_timestamp(), 'operator', current_user,
            'ticket', $4::text, 'evidence', $5::text,
            'launch', metadata->'launch', 'launchQuarantine', metadata->'launchQuarantine',
            'status', status, 'roomSid', livekit_room_sid)))
  WHERE id=$1::uuid AND scope_branch_id=$2::uuid AND metadata=$3::jsonb
    AND length(trim($4::text))>0 AND length(trim($5::text))>0
    AND metadata->>'launchQuarantine'='true'
    AND metadata->'launch'->>'state' IN ('starting','started','failed','retired')
    AND metadata->'launch'->>'generation' ~ '^[0-9a-f-]{36}$'
    AND room_name = 'schedule-' || schedule_id::text || '-g-' || (metadata->'launch'->>'generation')
    AND metadata->'launch'->>'roomName'=room_name
  RETURNING id, schedule_id, scope_branch_id, metadata, ended_at
), closed AS (
  UPDATE public.livekit_participant_session p
  SET left_at=r.ended_at,
      duration_seconds=GREATEST(0, floor(EXTRACT(EPOCH FROM (r.ended_at-p.joined_at))))::int,
      close_source='session_end', updated_at=now()
  FROM resolved r WHERE p.livekit_session_id=r.id AND p.left_at IS NULL
  RETURNING p.id
)
SELECT id, schedule_id, scope_branch_id, metadata FROM resolved;

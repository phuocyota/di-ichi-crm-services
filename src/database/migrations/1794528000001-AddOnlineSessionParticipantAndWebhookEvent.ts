import type { MigrationInterface, QueryRunner } from 'typeorm';
import { registerBranchSecurityTables } from '../branch-security-table';
import { refreshBranchReadiness } from '../branch-security';
const tables = ['online_session_participant', 'livekit_webhook_event'];
export class AddOnlineSessionParticipantAndWebhookEvent1794528000001 implements MigrationInterface {
  name = 'AddOnlineSessionParticipantAndWebhookEvent1794528000001';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE online_session_participant (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(), created_by uuid, updated_by uuid, scope_branch_id uuid,
      livekit_session_id uuid NOT NULL REFERENCES livekit_session(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
      student_id uuid REFERENCES student(id) ON DELETE CASCADE,
      enrollment_id uuid REFERENCES enrollment(id) ON DELETE SET NULL,
      role varchar NOT NULL CHECK(role IN ('teacher','student')),
      admission_status varchar NOT NULL DEFAULT 'admitted' CHECK(admission_status IN ('admitted','waiting','denied','removed')),
      admission_decided_at timestamptz, admission_decided_by uuid,
      first_joined_at timestamptz, last_left_at timestamptz,
      present_seconds integer NOT NULL DEFAULT 0 CHECK(present_seconds>=0),
      connection_count integer NOT NULL DEFAULT 0 CHECK(connection_count>=0),
      late_seconds integer NOT NULL DEFAULT 0 CHECK(late_seconds>=0),
      computed_status varchar CHECK(computed_status IN ('present','late','absent')), computed_at timestamptz,
      CONSTRAINT uq_online_participant_session_user UNIQUE(livekit_session_id,user_id))`);
    await q.query(
      'CREATE INDEX idx_online_participant_history ON online_session_participant(student_id,computed_at DESC)',
    );
    await q.query(
      'CREATE INDEX idx_online_participant_admission ON online_session_participant(livekit_session_id,admission_status)',
    );
    await q.query(`CREATE TABLE livekit_webhook_event (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(), created_by uuid, updated_by uuid, scope_branch_id uuid, event_id varchar NOT NULL CONSTRAINT uq_livekit_webhook_event_id UNIQUE,
      event_type varchar NOT NULL, room_name varchar, room_sid varchar, participant_sid varchar,
      event_created_at timestamptz NOT NULL, received_at timestamptz NOT NULL DEFAULT now(), processed_at timestamptz,
      payload jsonb NOT NULL DEFAULT '{}')`);
    await q.query(
      'CREATE INDEX idx_livekit_webhook_room_time ON livekit_webhook_event(room_name,event_created_at)',
    );
    await q.query(
      'CREATE INDEX idx_livekit_webhook_received ON livekit_webhook_event(received_at)',
    );
    await registerBranchSecurityTables(q, tables);
    await q.query(`DO $$ DECLARE g record; t text; BEGIN
      FOR g IN SELECT grantee,privilege_type FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='livekit_session' AND privilege_type IN ('SELECT','INSERT','UPDATE','DELETE') LOOP
        FOREACH t IN ARRAY ARRAY['online_session_participant','livekit_webhook_event'] LOOP
          EXECUTE format('GRANT %s ON TABLE public.%I TO %s',g.privilege_type,t,CASE WHEN g.grantee='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(g.grantee) END);
        END LOOP;
      END LOOP;
    END $$`);
    await refreshBranchReadiness(q);
  }
  async down(q: QueryRunner): Promise<void> {
    if (!q.isTransactionActive)
      throw new Error('Rollback cần transaction độc lập');
    await q.query('SET LOCAL row_security = off');
    await q.query(
      'LOCK TABLE online_session_participant, livekit_webhook_event IN ACCESS EXCLUSIVE MODE',
    );
    const [context] = (await q.query(
      "SELECT NULLIF(current_setting('crm.branch_id',true),'') AS branch",
    )) as { branch: string | null }[];
    if (context.branch)
      throw new Error('Rollback phải chạy ngoài branch context');
    for (const name of tables) {
      const [row] = (await q.query(
        `SELECT count(*)::int n FROM public.${name}`,
      )) as { n: number }[];
      if (row.n)
        throw new Error(
          'Online Classroom rollback refused: cần backup dữ liệu',
        );
    }
    await q.query(
      'DELETE FROM branch_security.reference_rule WHERE source_table=ANY($1::text[]) OR target_table=ANY($1::text[])',
      [tables],
    );
    await q.query(
      'DELETE FROM branch_security.protected_table WHERE name=ANY($1::text[])',
      [tables],
    );
    for (const name of [...tables].reverse())
      await q.query(`DROP TABLE public.${name}`);
    await refreshBranchReadiness(q);
  }
}

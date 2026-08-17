import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCandidateAppointment1785825000000 implements MigrationInterface {
  name = 'AddCandidateAppointment1785825000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS candidate_appointment (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        created_by uuid NULL,
        updated_by uuid NULL,
        candidate_id uuid NOT NULL,
        branch_id uuid NOT NULL,
        assigned_staff_id uuid NULL,
        room_id uuid NULL,
        scheduled_at timestamptz NOT NULL,
        end_at timestamptz NULL,
        type varchar NOT NULL,
        content text NULL,
        status varchar NOT NULL,
        result text NULL,
        reminder_at timestamptz NULL,
        CONSTRAINT fk_candidate_appointment_candidate
          FOREIGN KEY (candidate_id) REFERENCES student(id) ON DELETE CASCADE,
        CONSTRAINT fk_candidate_appointment_branch
          FOREIGN KEY (branch_id) REFERENCES branch(id) ON DELETE CASCADE,
        CONSTRAINT fk_candidate_appointment_staff
          FOREIGN KEY (assigned_staff_id) REFERENCES staff(id) ON DELETE SET NULL,
        CONSTRAINT fk_candidate_appointment_room
          FOREIGN KEY (room_id) REFERENCES room(id) ON DELETE SET NULL,
        CONSTRAINT ck_candidate_appointment_type
          CHECK (type IN ('consultation', 'placement_test', 'follow_up', 'other')),
        CONSTRAINT ck_candidate_appointment_status
          CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled', 'no_show')),
        CONSTRAINT ck_candidate_appointment_time
          CHECK (end_at IS NULL OR end_at > scheduled_at)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_candidate_appointment_branch_scheduled
      ON candidate_appointment (branch_id, scheduled_at)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_candidate_appointment_candidate_scheduled
      ON candidate_appointment (candidate_id, scheduled_at)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_candidate_appointment_staff_scheduled
      ON candidate_appointment (assigned_staff_id, scheduled_at)
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'ck_candidate_appointment_type'
        ) THEN
          ALTER TABLE candidate_appointment
          ADD CONSTRAINT ck_candidate_appointment_type
          CHECK (type IN ('consultation', 'placement_test', 'follow_up', 'other'));
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'ck_candidate_appointment_status'
        ) THEN
          ALTER TABLE candidate_appointment
          ADD CONSTRAINT ck_candidate_appointment_status
          CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'));
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'ck_candidate_appointment_time'
        ) THEN
          ALTER TABLE candidate_appointment
          ADD CONSTRAINT ck_candidate_appointment_time
          CHECK (end_at IS NULL OR end_at > scheduled_at);
        END IF;
      END $$
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS candidate_appointment');
  }
}

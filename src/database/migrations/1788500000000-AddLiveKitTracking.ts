import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLiveKitTracking1788500000000 implements MigrationInterface {
  name = 'AddLiveKitTracking1788500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "livekit_session_status_enum"
          AS ENUM ('created', 'active', 'ended');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "livekit_recording_status_enum"
          AS ENUM ('starting', 'active', 'completed', 'failed');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "livekit_session" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "created_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "created_by" uuid NULL,
        "updated_by" uuid NULL,
        "schedule_id" uuid NOT NULL,
        "room_name" varchar(255) NOT NULL,
        "livekit_room_sid" varchar NULL,
        "status" "livekit_session_status_enum" NOT NULL DEFAULT 'created',
        "started_at" timestamptz NULL,
        "ended_at" timestamptz NULL,
        "metadata" jsonb NULL,
        CONSTRAINT "uq_livekit_session_schedule" UNIQUE ("schedule_id"),
        CONSTRAINT "uq_livekit_session_room_name" UNIQUE ("room_name"),
        CONSTRAINT "uq_livekit_session_room_sid" UNIQUE ("livekit_room_sid"),
        CONSTRAINT "fk_livekit_session_schedule"
          FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id")
          ON DELETE CASCADE,
        CONSTRAINT "ck_livekit_session_time"
          CHECK ("ended_at" IS NULL OR "started_at" IS NULL OR "ended_at" >= "started_at")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_livekit_session_status_started"
      ON "livekit_session" ("status", "started_at")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "livekit_participant_session" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "created_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "created_by" uuid NULL,
        "updated_by" uuid NULL,
        "livekit_session_id" uuid NOT NULL,
        "user_id" uuid NULL,
        "livekit_participant_sid" varchar NULL,
        "identity" varchar(255) NOT NULL,
        "joined_at" timestamptz NOT NULL,
        "left_at" timestamptz NULL,
        "duration_seconds" integer NULL,
        "disconnect_reason" varchar NULL,
        CONSTRAINT "uq_livekit_participant_sid" UNIQUE ("livekit_participant_sid"),
        CONSTRAINT "fk_livekit_participant_session"
          FOREIGN KEY ("livekit_session_id") REFERENCES "livekit_session"("id")
          ON DELETE CASCADE,
        CONSTRAINT "fk_livekit_participant_user"
          FOREIGN KEY ("user_id") REFERENCES "user"("id")
          ON DELETE SET NULL,
        CONSTRAINT "ck_livekit_participant_time"
          CHECK ("left_at" IS NULL OR "left_at" >= "joined_at"),
        CONSTRAINT "ck_livekit_participant_duration"
          CHECK ("duration_seconds" IS NULL OR "duration_seconds" >= 0)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_livekit_participant_session_identity"
      ON "livekit_participant_session" ("livekit_session_id", "identity", "joined_at")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_livekit_participant_session_user"
      ON "livekit_participant_session" ("user_id", "joined_at")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "livekit_recording" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "created_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "created_by" uuid NULL,
        "updated_by" uuid NULL,
        "livekit_session_id" uuid NOT NULL,
        "egress_id" varchar(255) NOT NULL,
        "status" "livekit_recording_status_enum" NOT NULL DEFAULT 'starting',
        "file_object_id" uuid NULL,
        "output_url" text NULL,
        "started_at" timestamptz NULL,
        "ended_at" timestamptz NULL,
        "error_message" text NULL,
        CONSTRAINT "uq_livekit_recording_egress" UNIQUE ("egress_id"),
        CONSTRAINT "fk_livekit_recording_session"
          FOREIGN KEY ("livekit_session_id") REFERENCES "livekit_session"("id")
          ON DELETE CASCADE,
        CONSTRAINT "fk_livekit_recording_file"
          FOREIGN KEY ("file_object_id") REFERENCES "file_object"("id")
          ON DELETE SET NULL,
        CONSTRAINT "ck_livekit_recording_time"
          CHECK ("ended_at" IS NULL OR "started_at" IS NULL OR "ended_at" >= "started_at")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_livekit_recording_session_status"
      ON "livekit_recording" ("livekit_session_id", "status")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "livekit_recording"');
    await queryRunner.query(
      'DROP TABLE IF EXISTS "livekit_participant_session"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "livekit_session"');
    await queryRunner.query(
      'DROP TYPE IF EXISTS "livekit_recording_status_enum"',
    );
    await queryRunner.query(
      'DROP TYPE IF EXISTS "livekit_session_status_enum"',
    );
  }
}

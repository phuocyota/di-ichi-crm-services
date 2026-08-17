import { MigrationInterface, QueryRunner } from 'typeorm';

export class AdaptAppointmentUiContract1785826000000 implements MigrationInterface {
  name = 'AdaptAppointmentUiContract1785826000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE candidate_appointment
        ADD COLUMN IF NOT EXISTS customer_id varchar NULL,
        ADD COLUMN IF NOT EXISTS customer varchar NULL,
        ADD COLUMN IF NOT EXISTS phone varchar NULL,
        ADD COLUMN IF NOT EXISTS room varchar NULL,
        ALTER COLUMN candidate_id DROP NOT NULL
    `);
    await queryRunner.query(`
      UPDATE candidate_appointment appointment
      SET
        customer = COALESCE(
          appointment.customer,
          (SELECT name FROM student WHERE id = appointment.candidate_id),
          ''
        ),
        phone = COALESCE(
          appointment.phone,
          (SELECT phone FROM student WHERE id = appointment.candidate_id),
          ''
        ),
        room = COALESCE(
          appointment.room,
          (SELECT name FROM room WHERE id = appointment.room_id),
          'Online'
        )
    `);
    await queryRunner.query(`
      UPDATE candidate_appointment
      SET
        customer = COALESCE(customer, ''),
        phone = COALESCE(phone, ''),
        room = COALESCE(room, 'Online')
    `);
    await queryRunner.query(`
      ALTER TABLE candidate_appointment
        ALTER COLUMN customer SET NOT NULL,
        ALTER COLUMN phone SET NOT NULL,
        ALTER COLUMN room SET NOT NULL
    `);
    await queryRunner.query(`
      DO $$
      DECLARE constraint_name text;
      BEGIN
        FOR constraint_name IN
          SELECT constraint_info.conname
          FROM pg_constraint constraint_info
          JOIN pg_attribute attribute_info
            ON attribute_info.attrelid = constraint_info.conrelid
            AND attribute_info.attnum = ANY(constraint_info.conkey)
          WHERE constraint_info.conrelid = 'candidate_appointment'::regclass
            AND constraint_info.contype = 'f'
            AND attribute_info.attname = 'candidate_id'
        LOOP
          EXECUTE format(
            'ALTER TABLE candidate_appointment DROP CONSTRAINT %I',
            constraint_name
          );
        END LOOP;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE candidate_appointment
      ADD CONSTRAINT fk_candidate_appointment_candidate
      FOREIGN KEY (candidate_id) REFERENCES student(id) ON DELETE SET NULL
    `);
    await queryRunner.query(`
      ALTER TABLE candidate_appointment
        DROP CONSTRAINT IF EXISTS ck_candidate_appointment_type,
        DROP CONSTRAINT IF EXISTS ck_candidate_appointment_status
    `);
    await queryRunner.query(`
      ALTER TABLE candidate_appointment
        ADD CONSTRAINT ck_candidate_appointment_type
          CHECK (type IN ('Test đầu vào', 'Tư vấn', 'Đóng học phí', 'Ký hợp đồng')),
        ADD CONSTRAINT ck_candidate_appointment_status
          CHECK (status IN ('Mới tạo', 'Chờ xác nhận', 'Đã xác nhận', 'Đã hoàn thành', 'Đã hủy'))
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE candidate_appointment
        DROP CONSTRAINT IF EXISTS ck_candidate_appointment_type,
        DROP CONSTRAINT IF EXISTS ck_candidate_appointment_status,
        DROP COLUMN IF EXISTS customer_id,
        DROP COLUMN IF EXISTS customer,
        DROP COLUMN IF EXISTS phone,
        DROP COLUMN IF EXISTS room
    `);
  }
}

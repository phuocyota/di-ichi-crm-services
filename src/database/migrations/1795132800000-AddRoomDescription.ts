import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Mô tả phòng học (vị trí, tầng…), phục vụ luồng dựng mô hình 3D văn phòng theo vị trí phòng. */
export class AddRoomDescription1795132800000 implements MigrationInterface {
  name = 'AddRoomDescription1795132800000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE "room" ADD COLUMN IF NOT EXISTS "description" text NULL',
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE "room" DROP COLUMN IF EXISTS "description"');
  }
}

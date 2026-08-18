import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConvertStudentStatusToEnum1785827000000 implements MigrationInterface {
  name = 'ConvertStudentStatusToEnum1785827000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('student'))) return;

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_type WHERE typname = 'student_status_enum'
        ) THEN
          CREATE TYPE "student_status_enum" AS ENUM (
            'trial', 'active', 'potential', 'stopped', 'reserved'
          );
        END IF;
      END
      $$
    `);

    await this.normalizeStatuses(queryRunner, 'student', 'status');
    await this.convertColumn(queryRunner, 'student', 'status', false);

    if (await queryRunner.hasTable('student_status_history')) {
      await this.normalizeStatuses(
        queryRunner,
        'student_status_history',
        'from_status',
      );
      await this.normalizeStatuses(
        queryRunner,
        'student_status_history',
        'to_status',
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('student')) {
      await this.convertToVarchar(queryRunner, 'student', 'status');
    }
    await queryRunner.query('DROP TYPE IF EXISTS "student_status_enum"');
  }

  private async normalizeStatuses(
    queryRunner: QueryRunner,
    tableName: string,
    columnName: string,
  ): Promise<void> {
    const table = await queryRunner.getTable(tableName);
    if (!table?.findColumnByName(columnName)) return;

    await queryRunner.query(`
      UPDATE "${tableName}"
      SET "${columnName}" = CASE LOWER("${columnName}")
        WHEN 'trial' THEN 'trial'
        WHEN 'active' THEN 'active'
        WHEN 'potential' THEN 'potential'
        WHEN 'stopped' THEN 'stopped'
        WHEN 'reserved' THEN 'reserved'
        WHEN 'completed' THEN 'stopped'
        WHEN 'inactive' THEN 'stopped'
        WHEN 'paused' THEN 'reserved'
        WHEN 'probation' THEN 'potential'
        ELSE "${columnName}"
      END
      WHERE "${columnName}" IS NOT NULL
    `);
  }

  private async convertColumn(
    queryRunner: QueryRunner,
    tableName: string,
    columnName: string,
    nullable: boolean,
  ): Promise<void> {
    const table = await queryRunner.getTable(tableName);
    const column = table?.findColumnByName(columnName);
    if (!column || column.type === 'enum') return;

    await queryRunner.query(
      `ALTER TABLE "${tableName}" ALTER COLUMN "${columnName}" DROP DEFAULT`,
    );
    await queryRunner.query(`
      ALTER TABLE "${tableName}"
      ALTER COLUMN "${columnName}" TYPE "student_status_enum"
      USING "${columnName}"::"student_status_enum"
    `);
    await queryRunner.query(`
      ALTER TABLE "${tableName}"
      ALTER COLUMN "${columnName}" ${nullable ? 'DROP' : 'SET'} NOT NULL
    `);
  }

  private async convertToVarchar(
    queryRunner: QueryRunner,
    tableName: string,
    columnName: string,
  ): Promise<void> {
    const table = await queryRunner.getTable(tableName);
    const column = table?.findColumnByName(columnName);
    if (!column || column.type !== 'enum') return;

    await queryRunner.query(`
      ALTER TABLE "${tableName}"
      ALTER COLUMN "${columnName}" TYPE varchar
      USING "${columnName}"::text
    `);
  }
}

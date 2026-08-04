import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameClassRecurrenceToWeeklySchedule1785818000000 implements MigrationInterface {
  name = 'RenameClassRecurrenceToWeeklySchedule1785818000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (
      (await queryRunner.hasTable('class_recurrence')) &&
      !(await queryRunner.hasTable('class_weekly_schedule'))
    ) {
      await queryRunner.renameTable(
        'class_recurrence',
        'class_weekly_schedule',
      );
    }
    await this.renamePermissions(
      queryRunner,
      'classRecurrence.',
      'classWeeklySchedule.',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (
      (await queryRunner.hasTable('class_weekly_schedule')) &&
      !(await queryRunner.hasTable('class_recurrence'))
    ) {
      await queryRunner.renameTable(
        'class_weekly_schedule',
        'class_recurrence',
      );
    }
    await this.renamePermissions(
      queryRunner,
      'classWeeklySchedule.',
      'classRecurrence.',
    );
  }

  private async renamePermissions(
    queryRunner: QueryRunner,
    oldPrefix: string,
    newPrefix: string,
  ): Promise<void> {
    if (!(await queryRunner.hasTable('permission'))) return;

    await queryRunner.query(
      `
        UPDATE "permission" old_permission
        SET "code" = REPLACE(old_permission."code", $1, $2)
        WHERE old_permission."code" LIKE $3
          AND NOT EXISTS (
            SELECT 1
            FROM "permission" new_permission
            WHERE new_permission."code" = REPLACE(
              old_permission."code",
              $1,
              $2
            )
          )
      `,
      [oldPrefix, newPrefix, `${oldPrefix}%`],
    );
    await queryRunner.query('DELETE FROM "permission" WHERE "code" LIKE $1', [
      `${oldPrefix}%`,
    ]);
  }
}

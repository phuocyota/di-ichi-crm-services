import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameClassTeacherToClassStaff1785819000000 implements MigrationInterface {
  name = 'RenameClassTeacherToClassStaff1785819000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (
      (await queryRunner.hasTable('class_teacher')) &&
      !(await queryRunner.hasTable('class_staff'))
    ) {
      await queryRunner.renameTable('class_teacher', 'class_staff');
    }
    if (await queryRunner.hasTable('class_staff')) {
      const table = await queryRunner.getTable('class_staff');
      if (
        table?.findColumnByName('teacher_id') &&
        !table.findColumnByName('staff_id')
      ) {
        await queryRunner.renameColumn('class_staff', 'teacher_id', 'staff_id');
      }
    }
    await this.renamePermissions(queryRunner, 'classTeacher.', 'classStaff.');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (
      (await queryRunner.hasTable('class_staff')) &&
      !(await queryRunner.hasTable('class_teacher'))
    ) {
      const table = await queryRunner.getTable('class_staff');
      if (
        table?.findColumnByName('staff_id') &&
        !table.findColumnByName('teacher_id')
      ) {
        await queryRunner.renameColumn('class_staff', 'staff_id', 'teacher_id');
      }
      await queryRunner.renameTable('class_staff', 'class_teacher');
    }
    await this.renamePermissions(queryRunner, 'classStaff.', 'classTeacher.');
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

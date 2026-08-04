import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableUnique,
} from 'typeorm';

export class MoveClassTeacherAndCourseToJoinTables1785816000000 implements MigrationInterface {
  name = 'MoveClassTeacherAndCourseToJoinTables1785816000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (
      (await queryRunner.hasTable('class_staff')) &&
      !(await queryRunner.hasTable('class_teacher'))
    ) {
      await queryRunner.renameTable('class_staff', 'class_teacher');
    }

    if (await queryRunner.hasTable('class_teacher')) {
      const teacherTable = await queryRunner.getTable('class_teacher');
      if (
        teacherTable?.findColumnByName('staff_id') &&
        !teacherTable.findColumnByName('teacher_id')
      ) {
        await queryRunner.renameColumn(
          'class_teacher',
          'staff_id',
          'teacher_id',
        );
      }
    } else {
      await this.createJoinTable(
        queryRunner,
        'class_teacher',
        'teacher_id',
        'staff',
        true,
      );
    }

    if (!(await queryRunner.hasTable('class_course'))) {
      await this.createJoinTable(
        queryRunner,
        'class_course',
        'course_id',
        'course',
      );
    }

    if (await queryRunner.hasTable('class')) {
      const classTable = await queryRunner.getTable('class');

      if (classTable?.findColumnByName('teacher_id')) {
        await queryRunner.query(`
          INSERT INTO "class_teacher" (
            "id", "class_id", "teacher_id", "role", "created_at",
            "updated_at", "created_by", "updated_by"
          )
          SELECT
            uuid_generate_v4(), "id", "teacher_id", 'teacher',
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, "created_by", "updated_by"
          FROM "class"
          ON CONFLICT ("class_id", "teacher_id") DO NOTHING
        `);
      }

      if (classTable?.findColumnByName('course_id')) {
        await queryRunner.query(`
          INSERT INTO "class_course" (
            "id", "class_id", "course_id", "created_at", "updated_at",
            "created_by", "updated_by"
          )
          SELECT
            uuid_generate_v4(), "id", "course_id", CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP, "created_by", "updated_by"
          FROM "class"
          ON CONFLICT ("class_id", "course_id") DO NOTHING
        `);
      }

      for (const columnName of ['teacher_id', 'course_id']) {
        const foreignKey = classTable?.foreignKeys.find((item) =>
          item.columnNames.includes(columnName),
        );
        if (foreignKey) {
          await queryRunner.dropForeignKey('class', foreignKey);
        }
      }
      const obsoleteColumns = ['teacher_id', 'course_id'].filter((name) =>
        classTable?.findColumnByName(name),
      );
      if (obsoleteColumns.length > 0) {
        await queryRunner.dropColumns('class', obsoleteColumns);
      }
    }

    if (await queryRunner.hasTable('permission')) {
      await queryRunner.query(`
        UPDATE "permission" old_permission
        SET "code" = REPLACE(old_permission."code", 'classStaff.', 'classTeacher.')
        WHERE old_permission."code" LIKE 'classStaff.%'
          AND NOT EXISTS (
            SELECT 1
            FROM "permission" new_permission
            WHERE new_permission."code" = REPLACE(
              old_permission."code",
              'classStaff.',
              'classTeacher.'
            )
          )
      `);
      await queryRunner.query('DELETE FROM "permission" WHERE "code" LIKE $1', [
        'classStaff.%',
      ]);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('class')) {
      const classTable = await queryRunner.getTable('class');
      if (!classTable?.findColumnByName('teacher_id')) {
        await queryRunner.addColumn(
          'class',
          new TableColumn({
            name: 'teacher_id',
            type: 'uuid',
            isNullable: true,
          }),
        );
      }
      if (!classTable?.findColumnByName('course_id')) {
        await queryRunner.addColumn(
          'class',
          new TableColumn({
            name: 'course_id',
            type: 'uuid',
            isNullable: true,
          }),
        );
      }

      if (await queryRunner.hasTable('class_teacher')) {
        await queryRunner.query(`
          UPDATE "class" class_record
          SET "teacher_id" = (
            SELECT relation."teacher_id"
            FROM "class_teacher" relation
            WHERE relation."class_id" = class_record."id"
            ORDER BY
              CASE relation."role" WHEN 'teacher' THEN 0 ELSE 1 END,
              relation."created_at",
              relation."id"
            LIMIT 1
          )
        `);
      }
      if (await queryRunner.hasTable('class_course')) {
        await queryRunner.query(`
          UPDATE "class" class_record
          SET "course_id" = (
            SELECT relation."course_id"
            FROM "class_course" relation
            WHERE relation."class_id" = class_record."id"
            ORDER BY relation."created_at", relation."id"
            LIMIT 1
          )
        `);
      }

      await queryRunner.createForeignKeys('class', [
        new TableForeignKey({
          name: 'fk_class_teacher_id',
          columnNames: ['teacher_id'],
          referencedTableName: 'staff',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
        new TableForeignKey({
          name: 'fk_class_course_id',
          columnNames: ['course_id'],
          referencedTableName: 'course',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      ]);
    }

    await queryRunner.dropTable('class_course', true, true, true);
    if (
      (await queryRunner.hasTable('class_teacher')) &&
      !(await queryRunner.hasTable('class_staff'))
    ) {
      const teacherTable = await queryRunner.getTable('class_teacher');
      if (teacherTable?.findColumnByName('teacher_id')) {
        await queryRunner.renameColumn(
          'class_teacher',
          'teacher_id',
          'staff_id',
        );
      }
      await queryRunner.renameTable('class_teacher', 'class_staff');
    }

    if (await queryRunner.hasTable('permission')) {
      await queryRunner.query(`
        UPDATE "permission"
        SET "code" = REPLACE("code", 'classTeacher.', 'classStaff.')
        WHERE "code" LIKE 'classTeacher.%'
      `);
      await queryRunner.query('DELETE FROM "permission" WHERE "code" LIKE $1', [
        'classCourse.%',
      ]);
    }
  }

  private async createJoinTable(
    queryRunner: QueryRunner,
    tableName: 'class_teacher' | 'class_course',
    targetColumn: 'teacher_id' | 'course_id',
    targetTable: 'staff' | 'course',
    includeRole = false,
  ): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: tableName,
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'uuid',
            default: 'uuid_generate_v4()',
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'CURRENT_TIMESTAMP',
          },
          { name: 'created_by', type: 'uuid', isNullable: true },
          { name: 'updated_by', type: 'uuid', isNullable: true },
          { name: 'class_id', type: 'uuid' },
          { name: targetColumn, type: 'uuid' },
          ...(includeRole ? [{ name: 'role', type: 'varchar' }] : []),
        ],
        uniques: [
          new TableUnique({
            name: `uq_${tableName}_0`,
            columnNames: ['class_id', targetColumn],
          }),
        ],
      }),
    );
    await queryRunner.createForeignKeys(tableName, [
      new TableForeignKey({
        name: `fk_${tableName}_class_id`,
        columnNames: ['class_id'],
        referencedTableName: 'class',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        name: `fk_${tableName}_${targetColumn}`,
        columnNames: [targetColumn],
        referencedTableName: targetTable,
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    ]);
  }
}

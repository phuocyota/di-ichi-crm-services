import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableUnique,
} from 'typeorm';

export class RestoreCourseOnClass1785821000000 implements MigrationInterface {
  name = 'RestoreCourseOnClass1785821000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('class'))) return;

    let classTable = await queryRunner.getTable('class');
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
        WHERE class_record."course_id" IS NULL
      `);
    }

    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM "class" WHERE "course_id" IS NULL) THEN
          RAISE EXCEPTION 'Không thể gán course_id: có lớp chưa liên kết khóa học';
        END IF;
      END
      $$
    `);

    classTable = await queryRunner.getTable('class');
    const courseColumn = classTable?.findColumnByName('course_id');
    if (!courseColumn) {
      throw new Error('Không thể tạo class.course_id');
    }
    if (courseColumn.isNullable) {
      await queryRunner.changeColumn(
        'class',
        courseColumn,
        new TableColumn({
          name: 'course_id',
          type: 'uuid',
          isNullable: false,
        }),
      );
    }

    classTable = await queryRunner.getTable('class');
    if (
      !classTable?.foreignKeys.some((item) =>
        item.columnNames.includes('course_id'),
      )
    ) {
      await queryRunner.createForeignKey(
        'class',
        new TableForeignKey({
          name: 'fk_class_course_id',
          columnNames: ['course_id'],
          referencedTableName: 'course',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
    }

    await queryRunner.dropTable('class_course', true, true, true);
    if (await queryRunner.hasTable('permission')) {
      await queryRunner.query('DELETE FROM "permission" WHERE "code" LIKE $1', [
        'classCourse.%',
      ]);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('class'))) return;

    if (!(await queryRunner.hasTable('class_course'))) {
      await queryRunner.createTable(
        new Table({
          name: 'class_course',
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
            { name: 'course_id', type: 'uuid' },
          ],
          uniques: [
            new TableUnique({
              name: 'uq_class_course_0',
              columnNames: ['class_id', 'course_id'],
            }),
          ],
        }),
      );
      await queryRunner.createForeignKeys('class_course', [
        new TableForeignKey({
          name: 'fk_class_course_class_id',
          columnNames: ['class_id'],
          referencedTableName: 'class',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
        new TableForeignKey({
          name: 'fk_class_course_course_id',
          columnNames: ['course_id'],
          referencedTableName: 'course',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      ]);
    }

    const classTable = await queryRunner.getTable('class');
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

      const foreignKey = classTable.foreignKeys.find((item) =>
        item.columnNames.includes('course_id'),
      );
      if (foreignKey) {
        await queryRunner.dropForeignKey('class', foreignKey);
      }
      await queryRunner.dropColumn('class', 'course_id');
    }
  }
}

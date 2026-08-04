import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
  TableForeignKey,
} from 'typeorm';

export class RemoveRedundantCourseFromClassRelations1785822000000 implements MigrationInterface {
  name = 'RemoveRedundantCourseFromClassRelations1785822000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const tableName of ['enrollment', 'finance_transaction']) {
      if (!(await queryRunner.hasTable(tableName))) continue;

      const table = await queryRunner.getTable(tableName);
      if (!table?.findColumnByName('course_id')) continue;

      const foreignKey = table.foreignKeys.find((item) =>
        item.columnNames.includes('course_id'),
      );
      if (foreignKey) {
        await queryRunner.dropForeignKey(tableName, foreignKey);
      }
      await queryRunner.dropColumn(tableName, 'course_id');
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const tableName of ['enrollment', 'finance_transaction']) {
      if (!(await queryRunner.hasTable(tableName))) continue;

      const table = await queryRunner.getTable(tableName);
      if (table?.findColumnByName('course_id')) continue;

      await queryRunner.addColumn(
        tableName,
        new TableColumn({
          name: 'course_id',
          type: 'uuid',
          isNullable: true,
        }),
      );
      await queryRunner.query(`
        UPDATE "${tableName}" target
        SET "course_id" = class_record."course_id"
        FROM "class" class_record
        WHERE class_record."id" = target."class_id"
      `);
      await queryRunner.changeColumn(
        tableName,
        'course_id',
        new TableColumn({
          name: 'course_id',
          type: 'uuid',
          isNullable: false,
        }),
      );
      await queryRunner.createForeignKey(
        tableName,
        new TableForeignKey({
          name: `fk_${tableName}_course_id`,
          columnNames: ['course_id'],
          referencedTableName: 'course',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
    }
  }
}

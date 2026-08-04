import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
  TableForeignKey,
} from 'typeorm';

export class RemoveBranchFromClass1785814000000 implements MigrationInterface {
  name = 'RemoveBranchFromClass1785814000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('class'))) return;

    const table = await queryRunner.getTable('class');
    if (!table?.findColumnByName('branch_id')) return;

    const foreignKey = table.foreignKeys.find((item) =>
      item.columnNames.includes('branch_id'),
    );
    if (foreignKey) {
      await queryRunner.dropForeignKey('class', foreignKey);
    }
    await queryRunner.dropColumn('class', 'branch_id');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('class'))) return;

    const table = await queryRunner.getTable('class');
    if (table?.findColumnByName('branch_id')) return;

    await queryRunner.addColumn(
      'class',
      new TableColumn({
        name: 'branch_id',
        type: 'uuid',
        isNullable: true,
      }),
    );
    await queryRunner.query(`
      UPDATE "class" class_record
      SET "branch_id" = room."branch_id"
      FROM "room" room
      WHERE room."id" = class_record."room_id"
    `);
    await queryRunner.createForeignKey(
      'class',
      new TableForeignKey({
        name: 'fk_class_branch_id',
        columnNames: ['branch_id'],
        referencedTableName: 'branch',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
  }
}

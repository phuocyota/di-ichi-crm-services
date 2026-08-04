import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
  TableForeignKey,
} from 'typeorm';

export class RemoveScheduleFromDocument1785820000000 implements MigrationInterface {
  name = 'RemoveScheduleFromDocument1785820000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('document'))) return;

    const table = await queryRunner.getTable('document');
    if (!table?.findColumnByName('schedule_id')) return;

    const foreignKey = table.foreignKeys.find((item) =>
      item.columnNames.includes('schedule_id'),
    );
    if (foreignKey) {
      await queryRunner.dropForeignKey('document', foreignKey);
    }
    await queryRunner.dropColumn('document', 'schedule_id');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('document'))) return;

    const table = await queryRunner.getTable('document');
    if (table?.findColumnByName('schedule_id')) return;

    await queryRunner.addColumn(
      'document',
      new TableColumn({
        name: 'schedule_id',
        type: 'uuid',
        isNullable: true,
      }),
    );
    await queryRunner.createForeignKey(
      'document',
      new TableForeignKey({
        name: 'fk_document_schedule_id',
        columnNames: ['schedule_id'],
        referencedTableName: 'schedule',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
  }
}

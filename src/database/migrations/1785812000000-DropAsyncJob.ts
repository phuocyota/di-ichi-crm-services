import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
} from 'typeorm';

export class DropAsyncJob1785812000000 implements MigrationInterface {
  name = 'DropAsyncJob1785812000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('async_job', true, true, true);

    if (await queryRunner.hasTable('permission')) {
      await queryRunner.query('DELETE FROM "permission" WHERE "code" LIKE $1', [
        'asyncJob.%',
      ]);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('async_job')) return;

    await queryRunner.createTable(
      new Table({
        name: 'async_job',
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
          { name: 'type', type: 'varchar' },
          { name: 'status', type: 'varchar' },
          { name: 'total_rows', type: 'integer', default: 0 },
          { name: 'success_rows', type: 'integer', default: 0 },
          { name: 'failed_rows', type: 'integer', default: 0 },
          { name: 'result_file_id', type: 'uuid', isNullable: true },
          { name: 'error_file_id', type: 'uuid', isNullable: true },
          { name: 'completed_at', type: 'timestamptz', isNullable: true },
        ],
      }),
    );

    await queryRunner.createForeignKeys('async_job', [
      new TableForeignKey({
        name: 'fk_async_job_result_file_id',
        columnNames: ['result_file_id'],
        referencedTableName: 'file_object',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        name: 'fk_async_job_error_file_id',
        columnNames: ['error_file_id'],
        referencedTableName: 'file_object',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        name: 'fk_async_job_created_by',
        columnNames: ['created_by'],
        referencedTableName: 'user',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    ]);
  }
}

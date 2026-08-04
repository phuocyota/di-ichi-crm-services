import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableUnique,
} from 'typeorm';

export class NormalizeClassDocumentManyToMany1785817000000 implements MigrationInterface {
  name = 'NormalizeClassDocumentManyToMany1785817000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (
      (await queryRunner.hasTable('class_document')) &&
      !(await queryRunner.hasTable('document'))
    ) {
      await queryRunner.renameTable('class_document', 'document');
    }

    if (!(await queryRunner.hasTable('class_document'))) {
      await queryRunner.createTable(
        new Table({
          name: 'class_document',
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
            { name: 'document_id', type: 'uuid' },
          ],
          uniques: [
            new TableUnique({
              name: 'uq_class_document_0',
              columnNames: ['class_id', 'document_id'],
            }),
          ],
        }),
      );
      await queryRunner.createForeignKeys('class_document', [
        new TableForeignKey({
          name: 'fk_class_document_class_id',
          columnNames: ['class_id'],
          referencedTableName: 'class',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
        new TableForeignKey({
          name: 'fk_class_document_document_id',
          columnNames: ['document_id'],
          referencedTableName: 'document',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      ]);
    }

    if (await queryRunner.hasTable('document')) {
      const documentTable = await queryRunner.getTable('document');
      if (documentTable?.findColumnByName('class_id')) {
        await queryRunner.query(`
          INSERT INTO "class_document" (
            "id", "class_id", "document_id", "created_at", "updated_at",
            "created_by", "updated_by"
          )
          SELECT
            uuid_generate_v4(), "class_id", "id", CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP, "created_by", "updated_by"
          FROM "document"
          ON CONFLICT ("class_id", "document_id") DO NOTHING
        `);

        const classForeignKey = documentTable.foreignKeys.find((item) =>
          item.columnNames.includes('class_id'),
        );
        if (classForeignKey) {
          await queryRunner.dropForeignKey('document', classForeignKey);
        }
        await queryRunner.dropColumn('document', 'class_id');
      }
    }

    if (await queryRunner.hasTable('permission')) {
      await queryRunner.query(`
        UPDATE "permission" old_permission
        SET "code" = REPLACE(old_permission."code", 'classDocument.', 'document.')
        WHERE old_permission."code" LIKE 'classDocument.%'
          AND NOT EXISTS (
            SELECT 1
            FROM "permission" new_permission
            WHERE new_permission."code" = REPLACE(
              old_permission."code",
              'classDocument.',
              'document.'
            )
          )
      `);
      await queryRunner.query('DELETE FROM "permission" WHERE "code" LIKE $1', [
        'classDocument.%',
      ]);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('document'))) return;

    const documentTable = await queryRunner.getTable('document');
    if (!documentTable?.findColumnByName('class_id')) {
      await queryRunner.addColumn(
        'document',
        new TableColumn({
          name: 'class_id',
          type: 'uuid',
          isNullable: true,
        }),
      );
      if (await queryRunner.hasTable('class_document')) {
        await queryRunner.query(`
          UPDATE "document" document_record
          SET "class_id" = (
            SELECT relation."class_id"
            FROM "class_document" relation
            WHERE relation."document_id" = document_record."id"
            ORDER BY relation."created_at", relation."id"
            LIMIT 1
          )
        `);
      }
      await queryRunner.createForeignKey(
        'document',
        new TableForeignKey({
          name: 'fk_document_class_id',
          columnNames: ['class_id'],
          referencedTableName: 'class',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
    }

    await queryRunner.dropTable('class_document', true, true, true);
    await queryRunner.renameTable('document', 'class_document');

    if (await queryRunner.hasTable('permission')) {
      await queryRunner.query('DELETE FROM "permission" WHERE "code" LIKE $1', [
        'classDocument.%',
      ]);
      await queryRunner.query(`
        UPDATE "permission"
        SET "code" = REPLACE("code", 'document.', 'classDocument.')
        WHERE "code" LIKE 'document.%'
      `);
    }
  }
}

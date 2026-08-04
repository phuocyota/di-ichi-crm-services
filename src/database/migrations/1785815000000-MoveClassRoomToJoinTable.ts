import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableUnique,
} from 'typeorm';

export class MoveClassRoomToJoinTable1785815000000 implements MigrationInterface {
  name = 'MoveClassRoomToJoinTable1785815000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('class_room'))) {
      await queryRunner.createTable(
        new Table({
          name: 'class_room',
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
            { name: 'room_id', type: 'uuid' },
          ],
          uniques: [
            new TableUnique({
              name: 'uq_class_room_0',
              columnNames: ['class_id', 'room_id'],
            }),
          ],
        }),
      );
      await queryRunner.createForeignKeys('class_room', [
        new TableForeignKey({
          name: 'fk_class_room_class_id',
          columnNames: ['class_id'],
          referencedTableName: 'class',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
        new TableForeignKey({
          name: 'fk_class_room_room_id',
          columnNames: ['room_id'],
          referencedTableName: 'room',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      ]);
    }

    if (!(await queryRunner.hasTable('class'))) return;
    const classTable = await queryRunner.getTable('class');
    if (!classTable?.findColumnByName('room_id')) return;

    await queryRunner.query(`
      INSERT INTO "class_room" (
        "id", "class_id", "room_id", "created_at", "updated_at",
        "created_by", "updated_by"
      )
      SELECT
        uuid_generate_v4(), "id", "room_id", CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP, "created_by", "updated_by"
      FROM "class"
      WHERE "room_id" IS NOT NULL
      ON CONFLICT ("class_id", "room_id") DO NOTHING
    `);

    const roomForeignKey = classTable.foreignKeys.find((item) =>
      item.columnNames.includes('room_id'),
    );
    if (roomForeignKey) {
      await queryRunner.dropForeignKey('class', roomForeignKey);
    }
    await queryRunner.dropColumn('class', 'room_id');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('class'))) return;

    const classTable = await queryRunner.getTable('class');
    if (!classTable?.findColumnByName('room_id')) {
      await queryRunner.addColumn(
        'class',
        new TableColumn({
          name: 'room_id',
          type: 'uuid',
          isNullable: true,
        }),
      );
      if (await queryRunner.hasTable('class_room')) {
        await queryRunner.query(`
          UPDATE "class" class_record
          SET "room_id" = (
            SELECT relation."room_id"
            FROM "class_room" relation
            WHERE relation."class_id" = class_record."id"
            ORDER BY relation."created_at", relation."id"
            LIMIT 1
          )
        `);
      }
      await queryRunner.createForeignKey(
        'class',
        new TableForeignKey({
          name: 'fk_class_room_id',
          columnNames: ['room_id'],
          referencedTableName: 'room',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
    }

    await queryRunner.dropTable('class_room', true, true, true);
  }
}

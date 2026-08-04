import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableUnique,
} from 'typeorm';

export class SimplifyAttendance1785813000000 implements MigrationInterface {
  name = 'SimplifyAttendance1785813000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('attendance_record')) {
      let recordTable = await queryRunner.getTable('attendance_record');

      if (
        recordTable?.findColumnByName('attendance_session_id') &&
        (await queryRunner.hasTable('attendance_session'))
      ) {
        if (!recordTable.findColumnByName('schedule_id')) {
          await queryRunner.addColumn(
            'attendance_record',
            new TableColumn({
              name: 'schedule_id',
              type: 'uuid',
              isNullable: true,
            }),
          );
        }
        if (!recordTable.findColumnByName('checked_in_at')) {
          await queryRunner.addColumn(
            'attendance_record',
            new TableColumn({
              name: 'checked_in_at',
              type: 'timestamptz',
              isNullable: true,
            }),
          );
        }

        await queryRunner.query(`
          UPDATE "attendance_record" ar
          SET
            "schedule_id" = session."schedule_id",
            "checked_in_at" = COALESCE(
              (schedule."start_at"::date + ar."check_in")
                AT TIME ZONE current_setting('TIMEZONE'),
              ar."marked_at",
              ar."created_at"
            )
          FROM "attendance_session" session
          INNER JOIN "schedule" schedule ON schedule."id" = session."schedule_id"
          WHERE session."id" = ar."attendance_session_id"
        `);

        recordTable = await queryRunner.getTable('attendance_record');
        const scheduleColumn = recordTable?.findColumnByName('schedule_id');
        const checkedInColumn = recordTable?.findColumnByName('checked_in_at');
        if (!scheduleColumn || !checkedInColumn) {
          throw new Error('Không thể tạo cột điểm danh đơn giản');
        }

        await queryRunner.changeColumns('attendance_record', [
          {
            oldColumn: scheduleColumn,
            newColumn: new TableColumn({
              name: 'schedule_id',
              type: 'uuid',
              isNullable: false,
            }),
          },
          {
            oldColumn: checkedInColumn,
            newColumn: new TableColumn({
              name: 'checked_in_at',
              type: 'timestamptz',
              isNullable: false,
            }),
          },
        ]);

        recordTable = await queryRunner.getTable('attendance_record');
        const oldUnique = recordTable?.uniques.find((item) =>
          item.columnNames.includes('attendance_session_id'),
        );
        if (oldUnique) {
          await queryRunner.dropUniqueConstraint(
            'attendance_record',
            oldUnique,
          );
        }

        for (const columnName of ['attendance_session_id', 'marked_by']) {
          const foreignKey = recordTable?.foreignKeys.find((item) =>
            item.columnNames.includes(columnName),
          );
          if (foreignKey) {
            await queryRunner.dropForeignKey('attendance_record', foreignKey);
          }
        }

        const obsoleteColumns = [
          'attendance_session_id',
          'status',
          'check_in',
          'note',
          'marked_by',
          'marked_at',
        ].filter((name) => recordTable?.findColumnByName(name));
        await queryRunner.dropColumns('attendance_record', obsoleteColumns);

        await queryRunner.createUniqueConstraint(
          'attendance_record',
          new TableUnique({
            name: 'uq_attendance_record_0',
            columnNames: ['schedule_id', 'student_id'],
          }),
        );
        await queryRunner.createForeignKey(
          'attendance_record',
          new TableForeignKey({
            name: 'fk_attendance_record_schedule_id',
            columnNames: ['schedule_id'],
            referencedTableName: 'schedule',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          }),
        );
      }
    }

    await queryRunner.dropTable('attendance_session', true, true, true);

    if (await queryRunner.hasTable('permission')) {
      await queryRunner.query('DELETE FROM "permission" WHERE "code" LIKE $1', [
        'attendanceSession.%',
      ]);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (
      !(await queryRunner.hasTable('attendance_record')) ||
      (await queryRunner.hasTable('attendance_session'))
    ) {
      return;
    }

    await queryRunner.createTable(
      new Table({
        name: 'attendance_session',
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
          { name: 'schedule_id', type: 'uuid' },
          { name: 'status', type: 'varchar' },
          { name: 'opened_by', type: 'uuid', isNullable: true },
          { name: 'opened_at', type: 'timestamptz', isNullable: true },
          { name: 'closed_by', type: 'uuid', isNullable: true },
          { name: 'closed_at', type: 'timestamptz', isNullable: true },
        ],
        uniques: [
          new TableUnique({
            name: 'uq_attendance_session_0',
            columnNames: ['schedule_id'],
          }),
        ],
      }),
    );
    await queryRunner.createForeignKeys('attendance_session', [
      new TableForeignKey({
        name: 'fk_attendance_session_schedule_id',
        columnNames: ['schedule_id'],
        referencedTableName: 'schedule',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        name: 'fk_attendance_session_opened_by',
        columnNames: ['opened_by'],
        referencedTableName: 'user',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        name: 'fk_attendance_session_closed_by',
        columnNames: ['closed_by'],
        referencedTableName: 'user',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    ]);

    await queryRunner.query(`
      INSERT INTO "attendance_session" (
        "id", "schedule_id", "status", "opened_at", "closed_at",
        "created_at", "updated_at"
      )
      SELECT
        uuid_generate_v4(), "schedule_id", 'closed',
        MIN("checked_in_at"), MAX("checked_in_at"),
        MIN("created_at"), MAX("updated_at")
      FROM "attendance_record"
      GROUP BY "schedule_id"
    `);

    await queryRunner.addColumns('attendance_record', [
      new TableColumn({
        name: 'attendance_session_id',
        type: 'uuid',
        isNullable: true,
      }),
      new TableColumn({ name: 'status', type: 'varchar', isNullable: true }),
      new TableColumn({ name: 'check_in', type: 'time', isNullable: true }),
      new TableColumn({ name: 'note', type: 'text', isNullable: true }),
      new TableColumn({ name: 'marked_by', type: 'uuid', isNullable: true }),
      new TableColumn({
        name: 'marked_at',
        type: 'timestamptz',
        isNullable: true,
      }),
    ]);
    await queryRunner.query(`
      UPDATE "attendance_record" record
      SET
        "attendance_session_id" = session."id",
        "status" = 'present',
        "check_in" = record."checked_in_at"::time,
        "marked_at" = record."checked_in_at"
      FROM "attendance_session" session
      WHERE session."schedule_id" = record."schedule_id"
    `);

    const expandedRecordTable = await queryRunner.getTable('attendance_record');
    const sessionColumn = expandedRecordTable?.findColumnByName(
      'attendance_session_id',
    );
    const statusColumn = expandedRecordTable?.findColumnByName('status');
    if (!sessionColumn || !statusColumn) {
      throw new Error('Không thể khôi phục cột phiên điểm danh');
    }

    await queryRunner.changeColumns('attendance_record', [
      {
        oldColumn: sessionColumn,
        newColumn: new TableColumn({
          name: 'attendance_session_id',
          type: 'uuid',
          isNullable: false,
        }),
      },
      {
        oldColumn: statusColumn,
        newColumn: new TableColumn({
          name: 'status',
          type: 'varchar',
          isNullable: false,
        }),
      },
    ]);

    const recordTable = await queryRunner.getTable('attendance_record');
    const newUnique = recordTable?.uniques.find((item) =>
      item.columnNames.includes('schedule_id'),
    );
    if (newUnique) {
      await queryRunner.dropUniqueConstraint('attendance_record', newUnique);
    }
    const scheduleForeignKey = recordTable?.foreignKeys.find((item) =>
      item.columnNames.includes('schedule_id'),
    );
    if (scheduleForeignKey) {
      await queryRunner.dropForeignKey('attendance_record', scheduleForeignKey);
    }

    await queryRunner.dropColumns('attendance_record', [
      'schedule_id',
      'checked_in_at',
    ]);
    await queryRunner.createUniqueConstraint(
      'attendance_record',
      new TableUnique({
        name: 'uq_attendance_record_0',
        columnNames: ['attendance_session_id', 'student_id'],
      }),
    );
    await queryRunner.createForeignKey(
      'attendance_record',
      new TableForeignKey({
        name: 'fk_attendance_record_attendance_session_id',
        columnNames: ['attendance_session_id'],
        referencedTableName: 'attendance_session',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
    await queryRunner.createForeignKey(
      'attendance_record',
      new TableForeignKey({
        name: 'fk_attendance_record_marked_by',
        columnNames: ['marked_by'],
        referencedTableName: 'user',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
  }
}

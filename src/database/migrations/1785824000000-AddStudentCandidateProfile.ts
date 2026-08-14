import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddStudentCandidateProfile1785824000000 implements MigrationInterface {
  name = 'AddStudentCandidateProfile1785824000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('student'))) return;

    const table = await queryRunner.getTable('student');
    const columns = [
      new TableColumn({
        name: 'birth_date_estimated',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({ name: 'school', type: 'varchar', isNullable: true }),
      new TableColumn({
        name: 'class_name',
        type: 'varchar',
        isNullable: true,
      }),
      new TableColumn({ name: 'address', type: 'text', isNullable: true }),
    ];

    for (const column of columns) {
      if (!table?.findColumnByName(column.name)) {
        await queryRunner.addColumn('student', column);
      }
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('student'))) return;

    const table = await queryRunner.getTable('student');
    for (const name of [
      'address',
      'class_name',
      'school',
      'birth_date_estimated',
    ]) {
      if (table?.findColumnByName(name)) {
        await queryRunner.dropColumn('student', name);
      }
    }
  }
}

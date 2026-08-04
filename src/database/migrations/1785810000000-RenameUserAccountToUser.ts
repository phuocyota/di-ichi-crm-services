import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameUserAccountToUser1785810000000 implements MigrationInterface {
  name = 'RenameUserAccountToUser1785810000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    const hasOldTable = await queryRunner.hasTable('user_account');
    const hasNewTable = await queryRunner.hasTable('user');

    if (hasOldTable && !hasNewTable) {
      await queryRunner.renameTable('user_account', 'user');
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const hasOldTable = await queryRunner.hasTable('user_account');
    const hasNewTable = await queryRunner.hasTable('user');

    if (hasNewTable && !hasOldTable) {
      await queryRunner.renameTable('user', 'user_account');
    }
  }
}

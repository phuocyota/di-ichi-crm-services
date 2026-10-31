import { MigrationInterface, QueryRunner } from 'typeorm';
import { installBranchSecurity } from '../branch-security';

export class EnforceAdminBranchScope1793491200000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await installBranchSecurity(
      q,
      q.connection.entityMetadatas.map((m) => m.tableName),
    );
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Branch security cannot be reverted automatically: disabling policies would restore cross-branch access. Restore a reviewed database backup instead.',
      ),
    );
  }
}

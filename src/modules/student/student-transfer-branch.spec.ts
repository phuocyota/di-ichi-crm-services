import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BranchEntity } from 'src/modules/branch/branch.entity';
import { StudentGuardianEntity } from 'src/modules/student-guardian/student-guardian.entity';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import { UserRoleEntity } from 'src/modules/user-role/user-role.entity';
import { CrmService } from 'src/crm/crm.service';
import { StudentEntity } from './student.entity';
import { StudentResourcePolicy } from './student-resource.policy';
import { StudentService } from './student.service';

const systemBranch = randomUUID();
const target = randomUUID();
const superAdmin = {
  userId: randomUUID(),
  userType: 'SUPER_ADMIN',
} as JwtPayload;

function setup({
  status = 'trial',
  used = false,
  saleBranch = target,
}: { status?: string; used?: boolean; saleBranch?: string } = {}) {
  const student = {
    id: randomUUID(),
    code: 'HV000014',
    status,
    branchId: systemBranch,
    scopeBranchId: systemBranch,
    assignedSaleUserId: null,
  };
  const guardians = [{ id: randomUUID(), scopeBranchId: systemBranch }];
  const saved: Record<string, unknown[]> = { student: [], guardian: [] };
  const sale = {
    id: randomUUID(),
    status: 'ACTIVE',
    lockedAt: null,
    staff: { type: 'Kinh doanh', status: 'active', branchId: saleBranch },
  };
  const manager = {
    query: jest.fn((sql: string) =>
      Promise.resolve(
        sql.includes('reference_rule')
          ? [
              {
                source_table: 'enrollment',
                source_column: 'student_id',
                json_key: '',
              },
              {
                source_table: 'crm_workspace_record',
                source_column: 'content',
                json_key: 'studentId',
              },
            ]
          : used
            ? [{ '?column?': 1 }]
            : [],
      ),
    ),
    getRepository: (entity: unknown) => {
      if (entity === StudentEntity)
        return {
          findOne: () => Promise.resolve(student),
          save: (value: unknown) => {
            saved.student.push({ ...(value as object) });
            return Promise.resolve(value);
          },
        };
      if (entity === BranchEntity)
        return {
          findOne: () => Promise.resolve({ id: target, status: 'active' }),
        };
      if (entity === StudentGuardianEntity)
        return {
          find: () => Promise.resolve(guardians),
          save: (value: unknown[]) => {
            saved.guardian.push(
              ...value.map((row) => ({ ...(row as object) })),
            );
            return Promise.resolve(value);
          },
        };
      if (entity === UserRoleEntity)
        return { exists: () => Promise.resolve(false) };
      if (entity === UserAccountEntity)
        return { findOne: () => Promise.resolve(sale) };
      throw new Error('unexpected repository');
    },
  } as unknown as EntityManager;
  const dataSource = {
    transaction: (work: (m: EntityManager) => Promise<unknown>) =>
      work(manager),
  } as unknown as DataSource;
  const service = new StudentService(
    {} as never,
    {} as CrmService,
    dataSource,
    {} as StudentResourcePolicy,
  );
  return { service, student, saved, sale };
}

describe('StudentService.transferBranch', () => {
  it('moves a candidate and its guardians to the target branch with a Sale there', async () => {
    const { service, student, saved, sale } = setup();
    await expect(
      service.transferBranch(
        student.id,
        { branchId: target, saleUserId: sale.id },
        superAdmin,
      ),
    ).resolves.toMatchObject({ branchId: target, assignedSaleUserId: sale.id });
    expect(saved.student[0]).toMatchObject({
      branchId: target,
      scopeBranchId: target,
    });
    expect(saved.guardian).toEqual([
      expect.objectContaining({ scopeBranchId: target }),
    ]);
  });

  it('rejects candidates that already have branch data, students, and Sales of another branch', async () => {
    for (const options of [{ used: true }, { status: 'active' }]) {
      const { service, student } = setup(options);
      await expect(
        service.transferBranch(student.id, { branchId: target }, superAdmin),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    const { service, student, sale, saved } = setup({
      saleBranch: randomUUID(),
    });
    await expect(
      service.transferBranch(
        student.id,
        { branchId: target, saleUserId: sale.id },
        superAdmin,
      ),
    ).rejects.toThrow();
    expect(saved.student).toHaveLength(0);
  });
});

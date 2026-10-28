import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { resolveStudentSale } from './student-sale.helper';
import { AssignStudentSaleDto } from './dto/assign-student-sale.dto';
import { validate } from 'class-validator';
const branchId = 'branch';
const saleId = 'sale-user';
const admin = { userId: 'admin', userType: UserType.ADMIN };
const sale = { userId: saleId, userType: UserType.KINH_DOANH };
const account = {
  status: 'ACTIVE',
  staff: { branchId, type: 'KINH_DOANH', status: 'active', deletedAt: null },
};
function setup(result: unknown = account, isAdmin = false) {
  const findOne = jest.fn().mockResolvedValue(result);
  const manager = {
    getRepository: () => ({
      findOne,
      exists: jest.fn().mockResolvedValue(isAdmin),
    }),
  } as unknown as EntityManager;
  return { manager, findOne };
}
describe('Explicit Sale assignment', () => {
  it('does not infer a Sale from an admin creator', async () => {
    const { manager, findOne } = setup();
    expect(
      await resolveStudentSale(manager, admin, branchId, undefined, true),
    ).toBeNull();
    expect(findOne).not.toHaveBeenCalled();
  });
  it('automatically assigns a Sale creator to their own candidate', async () => {
    const { manager, findOne } = setup();
    expect(
      await resolveStudentSale(manager, sale, branchId, undefined, true),
    ).toBe(saleId);
    expect(findOne).toHaveBeenCalledWith({
      where: { id: saleId },
      relations: { staff: true },
    });
  });
  it('allows admin to select a valid Sale or clear the assignment', async () => {
    const { manager } = setup();
    expect(
      await resolveStudentSale(manager, admin, branchId, saleId, true),
    ).toBe(saleId);
    expect(
      await resolveStudentSale(manager, admin, branchId, null, false),
    ).toBeNull();
  });
  it.each([
    null,
    { ...account, status: 'INACTIVE' },
    { ...account, staff: { ...account.staff, type: 'ADMIN' } },
    { ...account, staff: { ...account.staff, branchId: 'other' } },
    { ...account, staff: { ...account.staff, status: 'inactive' } },
    { ...account, staff: { ...account.staff, deletedAt: new Date() } },
  ])(
    'rejects an invalid, inactive, admin or cross-branch Sale',
    async (invalid) => {
      const { manager } = setup(invalid);
      await expect(
        resolveStudentSale(manager, admin, branchId, saleId, false),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );
  it('prevents non-admin creation under another Sale or with a null Sale', async () => {
    const { manager } = setup();
    for (const requested of ['other', null]) {
      await expect(
        resolveStudentSale(manager, sale, branchId, requested, true),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }
  });
  it('prevents a Sale from reassigning or clearing ownership', async () => {
    const { manager } = setup();
    await expect(
      resolveStudentSale(manager, sale, branchId, null, false),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rejects a super-admin account even when its staff type is business', async () => {
    const { manager } = setup(account, true);
    await expect(
      resolveStudentSale(manager, admin, branchId, saleId, false),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('requires an assignment body but accepts explicit null', async () => {
    expect(
      await validate(Object.assign(new AssignStudentSaleDto(), {})),
    ).not.toHaveLength(0);
    expect(
      await validate(
        Object.assign(new AssignStudentSaleDto(), { saleUserId: null }),
      ),
    ).toHaveLength(0);
    expect(
      await validate(
        Object.assign(new AssignStudentSaleDto(), { saleUserId: 'not-a-uuid' }),
      ),
    ).not.toHaveLength(0);
  });
});

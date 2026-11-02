import { isAdministrator } from 'src/common/branch-scope/administrator';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { UserRoleEntity } from '../user-role/user-role.entity';
import { UserStatus } from '../user-account/user-account.enum';
import { UserAccountEntity } from '../user-account/user-account.entity';

/** Creation defaults to the Sale's own account. Admin creation has no Sale by default. */
export async function resolveStudentSale(
  manager: EntityManager,
  user: JwtPayload,
  branchId: string,
  requested: string | null | undefined,
  creating: boolean,
): Promise<string | null> {
  if (!creating && !isAdministrator(user.userType)) {
    throw new ForbiddenException(
      'Chỉ admin được gán hoặc chuyển Sale phụ trách.',
    );
  }
  let saleUserId = requested;
  if (creating && !isAdministrator(user.userType)) {
    const ownSaleId =
      user.userType === UserType.KINH_DOANH ? user.userId : null;
    if (requested !== undefined && requested !== ownSaleId) {
      throw new ForbiddenException(
        'Không được chọn Sale khác hoặc bỏ Sale phụ trách.',
      );
    }
    saleUserId = ownSaleId;
  }
  if (!saleUserId) return null;
  const account = await manager.getRepository(UserAccountEntity).findOne({
    where: { id: saleUserId },
    relations: { staff: true },
  });
  if (
    !account ||
    account.status !== UserStatus.ACTIVE ||
    account.lockedAt ||
    !account.staff ||
    account.staff.type
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_') !== 'KINH_DOANH' ||
    account.staff.status.toLowerCase() !== 'active' ||
    account.staff.deletedAt ||
    account.staff.branchId !== branchId
  ) {
    throw new BadRequestException(
      'Sale phải có tài khoản hoạt động, thuộc bộ phận kinh doanh và cùng cơ sở với học viên.',
    );
  }
  const isAdmin = await manager
    .getRepository(UserRoleEntity)
    .exists({ where: { userId: saleUserId, role: { code: 'super_admin' } } });
  if (isAdmin)
    throw new BadRequestException('Tài khoản admin không phải Sale phụ trách.');
  return saleUserId;
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { isEmail } from 'class-validator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { EntityManager } from 'typeorm';
import { CRM_ENTITY_MAP } from '../entities';
import { UserStatus } from './user-account.enum';

export const STUDENT_INITIAL_PASSWORD = '123456';
export const TEACHER_INITIAL_PASSWORD = '123456';

@Injectable()
export class AccountProvisioningService extends BaseService {
  accountEmail(value: unknown): string {
    if (typeof value !== 'string' || !isEmail(value.trim()))
      throw new BadRequestException('Email là bắt buộc và phải đúng định dạng');
    return value.trim().toLowerCase();
  }

  async assertAccountEmailAvailable(
    manager: EntityManager,
    email: string,
    exceptId?: string,
  ) {
    const query = manager
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .createQueryBuilder('account')
      .where('LOWER(account.email) = :email', { email });
    if (exceptId) query.andWhere('account.id <> :exceptId', { exceptId });
    if (await query.getExists())
      throw new ConflictException('Email đã được sử dụng cho tài khoản khác');
  }

  async createLinkedAccount(
    manager: EntityManager,
    owner: { staffId: string } | { studentId: string },
    credentials: { email: string; passwordHash: string },
    actor: Pick<JwtPayload, 'userId' | 'branchId'>,
    scopeBranchId?: string,
    roleOverride?: { code: string; name: string },
  ) {
    const [roleCode, roleName] = roleOverride
      ? [roleOverride.code, roleOverride.name]
      : 'staffId' in owner
        ? ['teacher', 'Giáo viên']
        : ['student', 'Học sinh'];
    const roles = manager.getRepository(CRM_ENTITY_MAP.role);
    let role = await roles.findOneBy({ code: roleCode });
    // Shared roles are read-only for branch requests. Only root provisioning may seed a missing role.
    if (!role) {
      if (actor.branchId)
        throw new ServiceUnavailableException(
          `Chưa cấu hình vai trò ${roleName}. Vui lòng liên hệ quản trị hệ thống.`,
        );
      await roles.upsert({ code: roleCode, name: roleName }, ['code']);
      role = await roles.findOneByOrFail({ code: roleCode });
    }
    const audit = {
      createdBy: actor.userId,
      ...(scopeBranchId ? { scopeBranchId } : {}),
    };
    const accounts = manager.getRepository(CRM_ENTITY_MAP.userAccount);
    const account = await accounts.save(
      accounts.create({
        ...owner,
        ...credentials,
        status: UserStatus.ACTIVE,
        ...audit,
      }),
    );
    await manager
      .getRepository(CRM_ENTITY_MAP.userRole)
      .save({ userId: account.id, roleId: role.id, ...audit });
    return account;
  }
}

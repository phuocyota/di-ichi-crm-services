import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { isEmail } from 'class-validator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { EntityManager } from 'typeorm';
import { CRM_ENTITY_MAP } from '../entities';
import { UserStatus } from './user-account.enum';

export const STUDENT_INITIAL_PASSWORD = '123456';
export const TEACHER_INITIAL_PASSWORD = '123456';

@Injectable()
export class AccountProvisioningService {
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

  async createLinkedTeacherAccount(
    manager: EntityManager,
    staffId: string,
    email: string,
    passwordHash: string,
    user: JwtPayload,
    branchId: string,
  ) {
    const roles = manager.getRepository(CRM_ENTITY_MAP.role);
    let role = await roles.findOneBy({ code: 'teacher' });
    if (!role) {
      if (user.branchId)
        throw new ServiceUnavailableException(
          'Chưa cấu hình vai trò Giáo viên. Vui lòng liên hệ quản trị hệ thống.',
        );
      await roles.upsert({ code: 'teacher', name: 'Giáo viên' }, ['code']);
      role = await roles.findOneByOrFail({ code: 'teacher' });
    }
    const accounts = manager.getRepository(CRM_ENTITY_MAP.userAccount);
    const account = await accounts.save(
      accounts.create({
        staffId,
        email,
        passwordHash,
        status: UserStatus.ACTIVE,
        scopeBranchId: branchId,
        createdBy: user.userId,
      }),
    );
    await manager.getRepository(CRM_ENTITY_MAP.userRole).save({
      userId: account.id,
      roleId: role.id,
      scopeBranchId: branchId,
      createdBy: user.userId,
    });
    return account;
  }

  async createLinkedStudentAccount(
    manager: EntityManager,
    studentId: string,
    email: string,
    passwordHash: string,
    actorId: string,
    branchId?: string,
  ) {
    const accounts = manager.getRepository(CRM_ENTITY_MAP.userAccount);
    const account = await accounts.save(
      accounts.create({
        studentId,
        email,
        passwordHash,
        status: UserStatus.ACTIVE,
        createdBy: actorId,
      }),
    );
    const roles = manager.getRepository(CRM_ENTITY_MAP.role);
    let role = await roles.findOneBy({ code: 'student' });
    // Canonical roles are shared, read-only configuration for branch accounts.
    // An upsert would attempt to update that shared row even when it exists.
    if (!role) {
      if (branchId)
        throw new ServiceUnavailableException(
          'Chưa cấu hình vai trò Học sinh. Vui lòng liên hệ quản trị hệ thống.',
        );
      await roles.upsert({ code: 'student', name: 'Học sinh' }, ['code']);
      role = await roles.findOneByOrFail({ code: 'student' });
    }
    await manager
      .getRepository(CRM_ENTITY_MAP.userRole)
      .save({ userId: account.id, roleId: role.id, createdBy: actorId });
    return account;
  }
}

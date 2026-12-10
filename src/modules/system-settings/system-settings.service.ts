import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { CRM_RESOURCES } from 'src/modules/resource-definitions';
import {
  DataSource,
  EntityManager,
  In,
  IsNull,
  QueryFailedError,
} from 'typeorm';
import { CRM_ENTITY_MAP as E } from '../entities';
import { POTENTIAL_CANDIDATE_PERMISSION_GROUPS } from '../potential-candidate/potential-candidate.permissions';
import { RECORD_PERMISSION_GROUPS } from '../permission/record-ownership';
import { SHIFT_REPORT_PERMISSION_GROUPS } from '../shift-report/shift-report.permissions';
import { WORK_SHIFT_PERMISSION_GROUPS } from '../work-shifts/work-shift.permissions';
import { UserStatus } from '../user-account/user-account.enum';
import {
  isRetiredAccountEmail,
  retiredAccountEmail,
} from '../user-account/retired-account-email';
import { SettingsEmployeeDto, SettingsRoleDto } from './system-settings.dto';

const reserved = (code: string) =>
  ['super_admin', 'branch_admin', 'student'].includes(code.toLowerCase());
@Injectable()
export class SystemSettingsService extends BaseService {
  constructor(private readonly db: DataSource) {
    super();
  }
  private admin(user: JwtPayload) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Cài đặt hệ thống dành cho admin');
  }
  private async write<T>(callback: (manager: EntityManager) => Promise<T>) {
    try {
      return await this.db.transaction(callback);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = (error.driverError as { code?: string }).code;
        if (code === '23505')
          throw new ConflictException('Mã hoặc email đã được sử dụng');
        if (code === '23503')
          throw new ConflictException('Dữ liệu liên quan không hợp lệ');
      }
      throw error;
    }
  }
  private audit(
    m: EntityManager,
    user: JwtPayload,
    kind: string,
    id: string,
    action: string,
    before: Record<string, unknown> | null,
    after: Record<string, unknown> | null,
  ) {
    return m.getRepository(E.auditLog).save({
      actorUserId: user.userId,
      entityType: `system-settings.${kind}`,
      entityId: id,
      action,
      beforeData: before,
      afterData: after,
      createdBy: user.userId,
    });
  }
  async snapshot(user: JwtPayload) {
    this.admin(user);
    const [
      staff,
      accounts,
      roles,
      permissions,
      rolePermissions,
      userRoles,
      branches,
      departments,
      positions,
      specialties,
      auditLogs,
    ] = await Promise.all([
      this.db
        .getRepository(E.staff)
        .find({ where: { deletedAt: IsNull() }, order: { name: 'ASC' } }),
      this.db.getRepository(E.userAccount).find({
        select: {
          id: true,
          staffId: true,
          studentId: true,
          email: true,
          status: true,
          lockedAt: true,
          lastLoginAt: true,
        },
      }),
      this.db.getRepository(E.role).find({ order: { name: 'ASC' } }),
      this.db.getRepository(E.permission).find({ order: { code: 'ASC' } }),
      this.db.getRepository(E.rolePermission).find(),
      this.db.getRepository(E.userRole).find(),
      this.db.getRepository(E.branch).find(),
      this.db.getRepository(E.department).find(),
      this.db.getRepository(E.position).find(),
      this.db.getRepository(E.specialty).find(),
      this.db.getRepository(E.auditLog).find({
        where: {
          entityType: In([
            'system-settings.staff',
            'system-settings.account',
            'system-settings.role',
          ]),
        },
        order: { createdAt: 'DESC' },
        take: 100,
      }),
    ]);
    const studentIds = accounts.flatMap((a) =>
      a.studentId ? [a.studentId] : [],
    );
    const students = studentIds.length
      ? await this.db.getRepository(E.student).find({
          where: { id: In(studentIds) },
          select: { id: true, name: true },
        })
      : [];
    return {
      staff,
      accounts: accounts.map((a) => ({
        ...a,
        displayName:
          staff.find((s) => s.id === a.staffId)?.name ||
          students.find((s) => s.id === a.studentId)?.name ||
          a.email,
      })),
      roles: roles.map((r) => ({
        ...r,
        protected:
          reserved(r.code) ||
          (user.userType === UserType.ADMIN && !r.scopeBranchId),
      })),
      permissions,
      rolePermissions,
      userRoles,
      branches,
      departments,
      positions,
      specialties,
      auditLogs,
      modules: [
        ...CRM_RESOURCES.map((r) => ({ key: r.name, label: r.label })),
        ...SHIFT_REPORT_PERMISSION_GROUPS,
        ...WORK_SHIFT_PERMISSION_GROUPS,
        ...POTENTIAL_CANDIDATE_PERMISSION_GROUPS,
        ...RECORD_PERMISSION_GROUPS,
      ],
      currentUserId: user.userId,
    };
  }
  private async validateRoles(
    m: EntityManager,
    roleIds: string[],
    staffType: string,
  ) {
    if (new Set(roleIds).size !== roleIds.length)
      throw new BadRequestException('Vai trò bị trùng');
    const roles = roleIds.length
      ? await m.getRepository(E.role).findBy({ id: In(roleIds) })
      : [];
    if (roles.length !== roleIds.length)
      throw new BadRequestException('Vai trò không tồn tại');
    if (roles.some((r) => r.code.toLowerCase() === 'student'))
      throw new BadRequestException(
        'Vai trò học sinh không dùng cho tài khoản nhân viên',
      );
    if (
      staffType !== String(UserType.ADMIN) &&
      roles.some((r) => r.code.toLowerCase() === 'super_admin')
    )
      throw new BadRequestException(
        'Vai trò quản trị toàn hệ thống chỉ dành cho nhân viên ADMIN',
      );
  }
  private async replaceRoles(
    m: EntityManager,
    accountId: string,
    roleIds: string[],
  ) {
    const repo = m.getRepository(E.userRole);
    await repo.delete({ userId: accountId });
    if (roleIds.length)
      await repo.save(roleIds.map((roleId) => ({ userId: accountId, roleId })));
  }
  async saveEmployee(user: JwtPayload, dto: SettingsEmployeeDto, id?: string) {
    this.admin(user);
    const { password, roleIds, accountStatus, ...fields } = dto;
    if (!dto.name.trim() || !dto.code.trim())
      throw new BadRequestException('Mã và tên nhân viên là bắt buộc');
    const requestedEmail = dto.email?.trim().toLowerCase() || null;
    // Mỗi nhân viên luôn có tài khoản đăng nhập (app nhân viên/giáo viên), nên email là bắt buộc.
    if (!requestedEmail)
      throw new BadRequestException(
        'Email là bắt buộc để tạo tài khoản đăng nhập.',
      );
    const passwordHash = password ? await hash(password, 12) : null;
    return this.write(async (m) => {
      const staffRepo = m.getRepository(E.staff),
        accountRepo = m.getRepository(E.userAccount);
      const old = id
        ? await staffRepo.findOne({
            where: { id, deletedAt: IsNull() },
            lock: { mode: 'pessimistic_write' },
          })
        : null;
      if (id && !old) throw new NotFoundException('Nhân viên không tồn tại');
      const account = id
        ? await accountRepo.findOne({
            where: { staffId: id },
            lock: { mode: 'pessimistic_write' },
          })
        : null;
      const email = requestedEmail || account?.email || null;
      if (!email && (password || roleIds.length))
        throw new BadRequestException(
          'Nhập email để tạo tài khoản và gán vai trò.',
        );
      const generatedPassword =
        email && !account && !passwordHash
          ? randomBytes(18).toString('base64url')
          : null;
      const newPasswordHash =
        passwordHash ||
        (generatedPassword ? await hash(generatedPassword, 12) : null);
      if (
        account?.id === user.userId &&
        (dto.type !== String(UserType.ADMIN) ||
          dto.status.toLowerCase() !== 'active' ||
          dto.accountStatus !== UserStatus.ACTIVE)
      )
        throw new BadRequestException(
          'Không thể tự vô hiệu hóa tài khoản quản trị đang sử dụng',
        );
      await this.validateRoles(m, dto.roleIds, dto.type);
      const duplicate = accountRepo
        .createQueryBuilder('account')
        .where('LOWER(BTRIM(account.email)) = :email', { email });
      if (account) duplicate.andWhere('account.id <> :id', { id: account.id });
      if (email && (await duplicate.getExists()))
        throw new ConflictException('Email đã được sử dụng cho tài khoản khác');
      const saved = await staffRepo.save(
        staffRepo.create({
          ...old,
          ...fields,
          email,
          name: dto.name.trim(),
          code: dto.code.trim(),
          createdBy: old?.createdBy || user.userId,
          updatedBy: user.userId,
        }),
      );
      const oldRoleIds = account
        ? (
            await m.getRepository(E.userRole).findBy({ userId: account.id })
          ).map((r) => r.roleId)
        : [];
      if (account) {
        const invalidate =
          !!passwordHash ||
          old?.type !== dto.type ||
          old?.status !== dto.status ||
          account.status !== accountStatus ||
          roleIds.length !== oldRoleIds.length ||
          roleIds.some((r) => !oldRoleIds.includes(r));
        await accountRepo.update(account.id, {
          email: email!,
          status: accountStatus,
          ...(passwordHash ? { passwordHash } : {}),
          ...(invalidate ? { tokenVersion: () => '"token_version" + 1' } : {}),
          updatedBy: user.userId,
        });
      }
      const savedAccount =
        account ||
        (email
          ? await accountRepo.save(
              accountRepo.create({
                staffId: saved.id,
                email,
                passwordHash: newPasswordHash!,
                status: accountStatus,
                createdBy: user.userId,
              }),
            )
          : null);
      if (savedAccount) await this.replaceRoles(m, savedAccount.id, roleIds);
      await this.audit(
        m,
        user,
        'staff',
        saved.id,
        old ? 'staff.update' : 'staff.create',
        old
          ? {
              name: old.name,
              email: old.email,
              type: old.type,
              status: old.status,
              roleIds: oldRoleIds,
            }
          : null,
        {
          name: saved.name,
          email,
          type: saved.type,
          status: saved.status,
          accountId: savedAccount?.id || null,
          accountStatus,
          roleIds,
        },
      );
      return {
        id: saved.id,
        accountId: savedAccount?.id || null,
        ...(generatedPassword
          ? { credentials: { email, password: generatedPassword } }
          : {}),
      };
    });
  }
  async removeEmployee(user: JwtPayload, id: string) {
    this.admin(user);
    return this.write(async (m) => {
      const staffRepo = m.getRepository(E.staff);
      const staff = await staffRepo.findOne({
        where: { id, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!staff) throw new NotFoundException('Nhân viên không tồn tại');
      const accountRepo = m.getRepository(E.userAccount);
      const account = await accountRepo.findOne({
        where: { staffId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (account?.id === user.userId)
        throw new BadRequestException(
          'Không thể tự xóa tài khoản quản trị đang sử dụng.',
        );
      const deletedAt = new Date();
      await staffRepo.update(id, {
        deletedAt,
        status: 'inactive',
        updatedBy: user.userId,
      });
      const releasedEmail =
        account && !isRetiredAccountEmail(account.email) ? account.email : null;
      if (account)
        await accountRepo.update(account.id, {
          // Trả email cho hồ sơ mới; email cũ nằm trong audit bên dưới.
          email: retiredAccountEmail(account.id),
          status: UserStatus.INACTIVE,
          lockedAt: deletedAt,
          tokenVersion: () => '"token_version" + 1',
          updatedBy: user.userId,
        });
      await this.audit(
        m,
        user,
        'staff',
        id,
        'staff.delete',
        {
          name: staff.name,
          status: staff.status,
          accountId: account?.id || null,
          accountEmail: releasedEmail,
        },
        {
          deletedAt: deletedAt.toISOString(),
          status: 'inactive',
          accountDisabled: Boolean(account),
          accountEmail: account ? retiredAccountEmail(account.id) : null,
        },
      );
      return { id, deleted: true, accountDisabled: Boolean(account) };
    });
  }
  private async staffAccount(m: EntityManager, id: string) {
    const account = await m
      .getRepository(E.userAccount)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!account?.staffId)
      throw new NotFoundException('Tài khoản nhân viên không tồn tại');
    const staff = await m
      .getRepository(E.staff)
      .findOneBy({ id: account.staffId, deletedAt: IsNull() });
    if (!staff) throw new NotFoundException('Nhân viên không tồn tại');
    account.staff = staff;
    return account;
  }
  async lock(user: JwtPayload, id: string, locked: boolean) {
    this.admin(user);
    if (id === user.userId && locked)
      throw new BadRequestException('Không thể tự khóa tài khoản đang sử dụng');
    return this.write(async (m) => {
      const account = await this.staffAccount(m, id);
      await m.getRepository(E.userAccount).update(id, {
        lockedAt: locked ? new Date() : null,
        tokenVersion: () => '"token_version" + 1',
        updatedBy: user.userId,
      });
      await this.audit(
        m,
        user,
        'account',
        id,
        locked ? 'account.lock' : 'account.unlock',
        { locked: !!account.lockedAt },
        { locked },
      );
      return { id, locked };
    });
  }
  async resetPassword(user: JwtPayload, id: string, password: string) {
    this.admin(user);
    const passwordHash = await hash(password, 12);
    return this.write(async (m) => {
      await this.staffAccount(m, id);
      await m.getRepository(E.userAccount).update(id, {
        passwordHash,
        tokenVersion: () => '"token_version" + 1',
        updatedBy: user.userId,
      });
      await this.audit(m, user, 'account', id, 'account.reset-password', null, {
        passwordReset: true,
      });
      return { id };
    });
  }
  async assignRoles(user: JwtPayload, id: string, roleIds: string[]) {
    this.admin(user);
    return this.write(async (m) => {
      const account = await this.staffAccount(m, id);
      await this.validateRoles(m, roleIds, account.staff!.type);
      const before = await m.getRepository(E.userRole).findBy({ userId: id });
      await this.replaceRoles(m, id, roleIds);
      await m.getRepository(E.userAccount).update(id, {
        tokenVersion: () => '"token_version" + 1',
        updatedBy: user.userId,
      });
      await this.audit(
        m,
        user,
        'account',
        id,
        'account.assign-roles',
        { roleIds: before.map((r) => r.roleId) },
        { roleIds },
      );
      return { id };
    });
  }
  private async validatePermissions(m: EntityManager, ids: string[]) {
    if (
      new Set(ids).size !== ids.length ||
      (ids.length &&
        (await m.getRepository(E.permission).countBy({ id: In(ids) })) !==
          ids.length)
    )
      throw new BadRequestException('Danh sách quyền không hợp lệ');
  }
  private async replacePermissions(
    m: EntityManager,
    id: string,
    ids: string[],
  ) {
    await m.getRepository(E.rolePermission).delete({ roleId: id });
    if (ids.length)
      await m
        .getRepository(E.rolePermission)
        .save(ids.map((permissionId) => ({ roleId: id, permissionId })));
  }
  async saveRole(user: JwtPayload, dto: SettingsRoleDto, id?: string) {
    this.admin(user);
    return this.write(async (m) => {
      const roles = m.getRepository(E.role);
      const old = id
        ? await roles.findOne({
            where: { id },
            lock: { mode: 'pessimistic_write' },
          })
        : null;
      if (id && !old) throw new NotFoundException('Vai trò không tồn tại');
      if ((old && reserved(old.code)) || reserved(dto.code))
        throw new BadRequestException('Không thể thay đổi vai trò hệ thống');
      if (!dto.name.trim())
        throw new BadRequestException('Tên vai trò là bắt buộc');
      await this.validatePermissions(m, dto.permissionIds);
      const saved = await roles.save(
        roles.create({
          ...old,
          code: dto.code.trim(),
          name: dto.name.trim(),
          createdBy: old?.createdBy || user.userId,
          updatedBy: user.userId,
        }),
      );
      await this.replacePermissions(m, saved.id, dto.permissionIds);
      await this.audit(
        m,
        user,
        'role',
        saved.id,
        old ? 'role.update' : 'role.create',
        old ? { name: old.name, code: old.code } : null,
        {
          name: saved.name,
          code: saved.code,
          permissionIds: dto.permissionIds,
        },
      );
      return { id: saved.id };
    });
  }
  async permissions(user: JwtPayload, id: string, ids: string[]) {
    this.admin(user);
    return this.write(async (m) => {
      const role = await m
        .getRepository(E.role)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!role) throw new NotFoundException();
      if (reserved(role.code))
        throw new BadRequestException(
          'Không thể thay đổi quyền của vai trò hệ thống',
        );
      await this.validatePermissions(m, ids);
      const before = await m
        .getRepository(E.rolePermission)
        .findBy({ roleId: id });
      await this.replacePermissions(m, id, ids);
      await m.getRepository(E.role).update(id, { updatedBy: user.userId });
      await this.audit(
        m,
        user,
        'role',
        id,
        'role.permissions',
        { permissionIds: before.map((r) => r.permissionId) },
        { permissionIds: ids },
      );
      return { id };
    });
  }
  async removeRole(user: JwtPayload, id: string) {
    this.admin(user);
    return this.write(async (m) => {
      const role = await m
        .getRepository(E.role)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!role) throw new NotFoundException();
      if (reserved(role.code))
        throw new BadRequestException('Không thể xóa vai trò hệ thống');
      if (await m.getRepository(E.userRole).existsBy({ roleId: id }))
        throw new BadRequestException(
          'Vai trò đang được sử dụng; hãy gỡ tài khoản khỏi vai trò trước',
        );
      await m.getRepository(E.role).delete(id);
      await this.audit(
        m,
        user,
        'role',
        id,
        'role.delete',
        { name: role.name, code: role.code },
        null,
      );
      return { id };
    });
  }
}

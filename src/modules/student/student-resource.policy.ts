import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcryptjs';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import type {
  MutationContext,
  Payload,
  ResourcePolicy,
} from 'src/crm/resource-policy';
import { IsNull } from 'typeorm';
import { CRM_ENTITY_MAP } from '../entities';
import {
  AccountProvisioningService,
  STUDENT_INITIAL_PASSWORD,
} from '../user-account/account-provisioning.service';
import { resolveStudentSale } from './student-sale.helper';
@Injectable()
export class StudentResourcePolicy implements ResourcePolicy {
  constructor(
    private readonly crm: CrmService,
    private readonly accounts: AccountProvisioningService,
  ) {
    crm.registerPolicy('student', this);
  }
  async prepareInput(
    body: Payload,
    partial: boolean,
    state: Payload,
  ): Promise<Payload> {
    const input = { ...body };
    if (!partial || input.email !== undefined)
      input.email = this.accounts.accountEmail(input.email);
    if (!partial) state.passwordHash = await hash(STUDENT_INITIAL_PASSWORD, 12);
    return input;
  }
  async beforeCreate(ctx: MutationContext) {
    const { manager, data, user } = ctx;
    data.email = this.accounts.accountEmail(data.email);
    data.assignedSaleUserId = await resolveStudentSale(
      manager,
      user,
      String(data.branchId),
      data.assignedSaleUserId as string | null | undefined,
      true,
    );
    await this.accounts.assertAccountEmailAvailable(
      manager,
      String(data.email),
    );
  }
  afterCreate(ctx: MutationContext) {
    return this.accounts.createLinkedStudentAccount(
      ctx.manager,
      String(ctx.record.id),
      String(ctx.data.email),
      String(ctx.state.passwordHash),
      ctx.user.userId,
      ctx.user.branchId,
    );
  }
  async beforeUpdate(ctx: MutationContext) {
    const { manager, data, user, record, id } = ctx;
    if (record.deletedAt) throw new NotFoundException('Học viên không tồn tại');
    if (data.email !== undefined) {
      const email = this.accounts.accountEmail(data.email);
      const account = await manager
        .getRepository(CRM_ENTITY_MAP.userAccount)
        .findOneBy({ studentId: id });
      await this.accounts.assertAccountEmailAvailable(
        manager,
        email,
        account?.id,
      );
      if (account)
        await manager
          .getRepository(CRM_ENTITY_MAP.userAccount)
          .update(account.id, {
            email,
            updatedBy: user.userId,
          });
    }
    const branchId = String(data.branchId ?? record.branchId);
    if (data.assignedSaleUserId !== undefined) {
      data.assignedSaleUserId = await resolveStudentSale(
        manager,
        user,
        branchId,
        data.assignedSaleUserId as string | null,
        false,
      );
    } else if (
      data.branchId !== undefined &&
      data.branchId !== record.branchId &&
      record.assignedSaleUserId
    ) {
      await resolveStudentSale(
        manager,
        user,
        branchId,
        record.assignedSaleUserId as string,
        false,
      );
    }
  }
  async createStudentAccount(
    studentId: string,
    emailInput: string,
    user: JwtPayload,
  ) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Chỉ admin được tạo tài khoản học viên');
    const email = this.accounts.accountEmail(emailInput);
    const passwordHash = await hash(STUDENT_INITIAL_PASSWORD, 12);
    return this.crm.execute(async (manager) => {
      const students = manager.getRepository(CRM_ENTITY_MAP.student);
      const student = await students.findOne({
        where: { id: studentId, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!student) throw new NotFoundException('Học viên không tồn tại');
      if (
        await manager
          .getRepository(CRM_ENTITY_MAP.userAccount)
          .existsBy({ studentId })
      )
        throw new ConflictException('Học viên đã có tài khoản đăng nhập');
      await this.accounts.assertAccountEmailAvailable(manager, email);
      const account = await this.accounts.createLinkedStudentAccount(
        manager,
        studentId,
        email,
        passwordHash,
        user.userId,
        user.branchId,
      );
      await students.update(studentId, { email, updatedBy: user.userId });
      return {
        studentId,
        accountId: account.id,
        email,
        userType: UserType.STUDENT,
      };
    });
  }
}

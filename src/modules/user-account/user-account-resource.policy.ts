import { BadRequestException, Injectable } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { CrmService } from 'src/crm/crm.service';
import type {
  MutationContext,
  Payload,
  ResourcePolicy,
} from 'src/crm/resource-policy';
import { CRM_ENTITY_MAP } from '../entities';
import { AccountProvisioningService } from './account-provisioning.service';
@Injectable()
export class UserAccountResourcePolicy implements ResourcePolicy {
  readonly lockOnUpdate = true;
  constructor(
    crm: CrmService,
    private readonly accounts: AccountProvisioningService,
  ) {
    crm.registerPolicy('userAccount', this);
  }
  async prepareInput(input: Payload): Promise<Payload> {
    if ('passwordHash' in input)
      throw new BadRequestException('Không được gửi trực tiếp giá trị hash');
    const body = { ...input };
    if (body.email !== undefined)
      body.email = this.accounts.accountEmail(body.email);
    if (body.password !== undefined) {
      if (typeof body.password !== 'string' || body.password.length < 8)
        throw new BadRequestException('password phải có ít nhất 8 ký tự');
      body.passwordHash = await hash(body.password, 12);
      delete body.password;
    }
    return body;
  }
  async beforeCreate(ctx: MutationContext) {
    ctx.data.email = this.accounts.accountEmail(ctx.data.email);
    await this.accounts.assertAccountEmailAvailable(
      ctx.manager,
      String(ctx.data.email),
    );
  }
  async beforeUpdate(ctx: MutationContext) {
    const { manager, data, record, id, user } = ctx;
    if (data.email !== undefined) {
      const email = this.accounts.accountEmail(data.email);
      await this.accounts.assertAccountEmailAvailable(manager, email, id);
      if (typeof record.studentId === 'string')
        await manager
          .getRepository(CRM_ENTITY_MAP.student)
          .update(record.studentId, {
            email,
            updatedBy: user.userId,
          });
    }
    if (data.passwordHash !== undefined)
      record.tokenVersion = Number(record.tokenVersion ?? 0) + 1;
  }
}

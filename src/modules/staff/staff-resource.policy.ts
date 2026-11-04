import { Injectable } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { CrmService } from 'src/crm/crm.service';
import type {
  MutationContext,
  Payload,
  ResourcePolicy,
} from 'src/crm/resource-policy';
import {
  AccountProvisioningService,
  TEACHER_INITIAL_PASSWORD,
} from '../user-account/account-provisioning.service';
@Injectable()
export class StaffResourcePolicy implements ResourcePolicy {
  constructor(
    crm: CrmService,
    private readonly accounts: AccountProvisioningService,
  ) {
    crm.registerPolicy('staff', this);
  }
  async prepareInput(
    body: Payload,
    partial: boolean,
    state: Payload,
  ): Promise<Payload> {
    if (partial || String(body.type).trim().toUpperCase() !== 'TEACHER')
      return body;
    state.passwordHash = await hash(TEACHER_INITIAL_PASSWORD, 12);
    return { ...body, email: this.accounts.accountEmail(body.email) };
  }
  async beforeCreate(ctx: MutationContext) {
    if (!ctx.state.passwordHash) return;
    await this.accounts.assertAccountEmailAvailable(
      ctx.manager,
      String(ctx.data.email),
    );
  }
  async afterCreate(ctx: MutationContext) {
    if (typeof ctx.state.passwordHash !== 'string') return;
    await this.accounts.createLinkedTeacherAccount(
      ctx.manager,
      String(ctx.record.id),
      String(ctx.data.email),
      ctx.state.passwordHash,
      ctx.user,
      String(ctx.data.branchId),
    );
  }
}

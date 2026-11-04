import { Injectable } from '@nestjs/common';
import { CrmService } from 'src/crm/crm.service';
import type {
  MutationResult,
  Payload,
  ResourcePolicy,
} from 'src/crm/resource-policy';
import { EntityManager } from 'typeorm';
import { CRM_ENTITY_MAP } from '../entities';
@Injectable()
export class FinanceResourcePolicy implements ResourcePolicy {
  constructor(crm: CrmService) {
    for (const resource of [
      'financeTransaction',
      'payment',
      'refund',
      'transactionPromotion',
      'transactionVoucher',
      'transactionScholarship',
      'manualDiscount',
    ])
      crm.registerPolicy(resource, this);
    crm.registerPolicy('financeTransaction', {
      readOnlyFields: [
        'promotionAmount',
        'voucherAmount',
        'discountAmount',
        'scholarshipAmount',
        'payableAmount',
        'paidAmount',
        'refundedAmount',
        'debtAmount',
      ],
    });
  }
  afterMutation(ctx: MutationResult) {
    return this.recalculateFromResource(
      ctx.manager,
      ctx.definition.name,
      ctx.record,
      ctx.previous,
    );
  }
  async recalculateFromResource(
    manager: EntityManager,
    resource: string,
    record: Payload,
    previous?: Payload,
  ) {
    const children = new Set([
      'payment',
      'refund',
      'transactionPromotion',
      'transactionVoucher',
      'transactionScholarship',
      'manualDiscount',
    ]);
    if (resource === 'financeTransaction') {
      await this.recalculateFinance(manager, String(record.id));
    } else if (children.has(resource)) {
      const ids = new Set(
        [record.transactionId, previous?.transactionId]
          .filter(Boolean)
          .map(String),
      );
      for (const id of ids) await this.recalculateFinance(manager, id);
    }
  }

  private async recalculateFinance(manager: EntityManager, id: string) {
    const repo = manager.getRepository(CRM_ENTITY_MAP.financeTransaction);
    const transaction = await repo.findOne({ where: { id } });
    if (!transaction) return;
    const sum = async (resource: string, field: string, where = '') => {
      const row = await manager
        .getRepository(CRM_ENTITY_MAP[resource as keyof typeof CRM_ENTITY_MAP])
        .createQueryBuilder('item')
        .select(`COALESCE(SUM(item.${field}), 0)`, 'total')
        .where('item.transactionId = :id', { id })
        .andWhere(where || '1 = 1')
        .getRawOne<{ total: string }>();
      return Number(row?.total ?? 0);
    };
    const promotionAmount = await sum('transactionPromotion', 'appliedAmount');
    const voucherAmount = await sum('transactionVoucher', 'appliedAmount');
    const scholarshipAmount = await sum(
      'transactionScholarship',
      'appliedAmount',
    );
    const discountAmount = await sum('manualDiscount', 'amount');
    const paidAmount = await sum(
      'payment',
      'amount',
      "item.status = 'successful'",
    );
    const refundedAmount = await sum(
      'refund',
      'amount',
      "item.status IN ('successful', 'completed')",
    );
    const payableAmount = Math.max(
      Number(transaction.tuitionFee) -
        promotionAmount -
        voucherAmount -
        scholarshipAmount -
        discountAmount,
      0,
    );
    const debtAmount = Math.max(payableAmount - paidAmount + refundedAmount, 0);
    let status = String(transaction.status);
    if (status !== 'cancelled') {
      status = debtAmount === 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'debt';
      if (
        status === 'debt' &&
        new Date(String(transaction.dueDate)) < new Date()
      ) {
        status = 'overdue';
      }
    }
    Object.assign(transaction, {
      promotionAmount,
      voucherAmount,
      scholarshipAmount,
      discountAmount,
      payableAmount,
      paidAmount,
      refundedAmount,
      debtAmount,
      status,
    });
    await repo.save(transaction);
  }
}

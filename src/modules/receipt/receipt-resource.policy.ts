import { BadRequestException, Injectable } from '@nestjs/common';
import { CrmService } from 'src/crm/crm.service';
import type { MutationContext, ResourcePolicy } from 'src/crm/resource-policy';
@Injectable()
export class ReceiptResourcePolicy implements ResourcePolicy {
  constructor(crm: CrmService) {
    crm.registerPolicy('receipt', this);
  }
  beforeSave({ data, record }: MutationContext) {
    if (
      (data.status ?? record.status) === 'cancelled' &&
      !(data.cancelReason ?? record.cancelReason)
    )
      throw new BadRequestException(
        'cancelReason là bắt buộc khi hủy phiếu thu',
      );
  }
}

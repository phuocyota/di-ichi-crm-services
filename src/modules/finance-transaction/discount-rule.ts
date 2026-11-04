import { BadRequestException } from '@nestjs/common';
import type { MutationContext } from 'src/crm/resource-policy';
export function validateDiscount({ data, record }: MutationContext): void {
  if (
    (data.discountType ?? record.discountType) === 'percentage' &&
    Number(data.discountValue ?? record.discountValue) > 100
  )
    throw new BadRequestException('discountValue phần trăm không được quá 100');
}

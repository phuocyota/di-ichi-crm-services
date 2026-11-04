import { validateDiscount } from './finance-transaction/discount-rule';
import { enrollmentPolicy } from './enrollment/enrollment-resource.policy';
import { orderedFields } from 'src/common/validation/field-relations';
import { CrmService } from 'src/crm/crm.service';
import { CRM_RESOURCES } from './resource-definitions';
export function registerResourceValidation(crm: CrmService) {
  for (const resource of CRM_RESOURCES) {
    const fields = new Set(resource.columns.map((c) => c.property));
    for (const [start, end] of [
      ['startDate', 'endDate'],
      ['validFrom', 'validTo'],
      ['startTime', 'endTime'],
      ['scheduledAt', 'endAt'],
    ]) {
      if (fields.has(start) && fields.has(end))
        crm.registerPolicy(resource.name, {
          beforeSave: ({ data, record }) =>
            orderedFields(data, record, start, end, start === 'scheduledAt'),
        });
    }
    if (fields.has('discountType') && fields.has('discountValue'))
      crm.registerPolicy(resource.name, { beforeSave: validateDiscount });
  }
  crm.registerPolicy('enrollment', enrollmentPolicy);
}

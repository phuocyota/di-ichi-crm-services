import type { ResourcePolicy } from 'src/crm/resource-policy';
export const enrollmentPolicy: ResourcePolicy = {
  readOnlyFields: ['expiresAt'],
};

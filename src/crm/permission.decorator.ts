import { SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'crm_permission';
export const Permission = (permission: string) =>
  SetMetadata(PERMISSION_KEY, permission);

import { applyDecorators, SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'crm_permission';
export const TEACHER_SELF_READ_KEY = 'crm_teacher_self_read';
export const Permission = (
  permission: string,
  options: { teacherSelfRead?: boolean } = {},
) =>
  applyDecorators(
    SetMetadata(PERMISSION_KEY, permission),
    SetMetadata(TEACHER_SELF_READ_KEY, options.teacherSelfRead === true),
  );

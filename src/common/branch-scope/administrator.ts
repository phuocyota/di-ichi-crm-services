import { UserType } from '../enum/user-type.enum';

export function isAdministrator(value: unknown): boolean {
  return value === UserType.ADMIN || value === UserType.SUPER_ADMIN;
}

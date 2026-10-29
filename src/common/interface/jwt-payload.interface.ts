import { UserType } from '../enum/user-type.enum';

export interface JwtPayload {
  userId: string;
  userType: UserType;
  branchId?: string;
  deviceId?: string;
  tokenVersion?: number;
  iat?: number;
  exp?: number;
}

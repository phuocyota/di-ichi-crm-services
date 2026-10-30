import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { IS_PUBLIC_KEY } from '../decorator/public.decorator';
import { JwtPayload } from '../interface/jwt-payload.interface';
import { ERROR_MESSAGES } from '../constant/error-messages.constant';
import { Request } from 'express';
import { DataSource } from 'typeorm';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import { UserStatus } from 'src/modules/user-account/user-account.enum';

type AuthenticatedRequest = Request & { user?: JwtPayload };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if route is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        ERROR_MESSAGES.MISSING_AUTHORIZATION_HEADER,
      );
    }

    const token = authHeader.replace('Bearer ', '');

    let decoded: JwtPayload;
    try {
      const secret = process.env.JWT_SECRET;
      if (!secret) throw new UnauthorizedException();
      decoded = jwt.verify(token, secret) as JwtPayload;

      // Validate required fields
      if (!decoded.userId || !decoded.userType) {
        throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN_STRUCTURE);
      }
    } catch {
      throw new UnauthorizedException(ERROR_MESSAGES.INVALID_TOKEN);
    }
    const account = await this.dataSource
      .getRepository(UserAccountEntity)
      .findOneBy({ id: decoded.userId });
    const version = decoded.tokenVersion ?? 0;
    if (
      !account ||
      account.status !== UserStatus.ACTIVE ||
      account.lockedAt ||
      !Number.isInteger(version) ||
      version < 0 ||
      version !== Number(account.tokenVersion)
    ) {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hiệu lực');
    }
    request.user = decoded;
    return true;
  }
}

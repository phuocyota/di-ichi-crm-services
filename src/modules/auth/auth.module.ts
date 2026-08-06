import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthSessionEntity } from '../auth-session/auth-session.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { UserRoleEntity } from '../user-role/user-role.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserAccountEntity,
      UserRoleEntity,
      AuthSessionEntity,
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}

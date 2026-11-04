import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { AuthSessionController } from './auth-session.controller';
import { AuthSessionEntity } from './auth-session.entity';
import { AuthSessionService } from './auth-session.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([AuthSessionEntity]),
    ResourceOperationsModule,
  ],
  controllers: [AuthSessionController],
  providers: [AuthSessionService],
  exports: [AuthSessionService],
})
export class AuthSessionModule {}

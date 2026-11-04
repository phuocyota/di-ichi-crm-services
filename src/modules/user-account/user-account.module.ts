import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { UserAccountController } from './user-account.controller';
import { UserAccountEntity } from './user-account.entity';
import { UserAccountService } from './user-account.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserAccountEntity]),
    ResourceOperationsModule,
  ],
  controllers: [UserAccountController],
  providers: [UserAccountService],
  exports: [UserAccountService],
})
export class UserAccountModule {}

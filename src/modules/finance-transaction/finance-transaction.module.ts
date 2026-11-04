import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { FinanceTransactionController } from './finance-transaction.controller';
import { FinanceTransactionEntity } from './finance-transaction.entity';
import { FinanceTransactionService } from './finance-transaction.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([FinanceTransactionEntity]),
    ResourceOperationsModule,
  ],
  controllers: [FinanceTransactionController],
  providers: [FinanceTransactionService],
  exports: [FinanceTransactionService],
})
export class FinanceTransactionModule {}

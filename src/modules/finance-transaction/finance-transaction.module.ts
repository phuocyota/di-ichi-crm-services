import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { FinanceTransactionController } from './finance-transaction.controller';
import { FinanceTransactionEntity } from './finance-transaction.entity';
import { FinanceTransactionService } from './finance-transaction.service';

@Module({
  imports: [TypeOrmModule.forFeature([FinanceTransactionEntity]), CrmModule],
  controllers: [FinanceTransactionController],
  providers: [FinanceTransactionService],
  exports: [FinanceTransactionService],
})
export class FinanceTransactionModule {}

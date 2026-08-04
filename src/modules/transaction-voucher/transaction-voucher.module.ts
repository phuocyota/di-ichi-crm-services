import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { TransactionVoucherController } from './transaction-voucher.controller';
import { TransactionVoucherEntity } from './transaction-voucher.entity';
import { TransactionVoucherService } from './transaction-voucher.service';

@Module({
  imports: [TypeOrmModule.forFeature([TransactionVoucherEntity]), CrmModule],
  controllers: [TransactionVoucherController],
  providers: [TransactionVoucherService],
  exports: [TransactionVoucherService],
})
export class TransactionVoucherModule {}

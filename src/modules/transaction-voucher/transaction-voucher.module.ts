import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { TransactionVoucherController } from './transaction-voucher.controller';
import { TransactionVoucherEntity } from './transaction-voucher.entity';
import { TransactionVoucherService } from './transaction-voucher.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionVoucherEntity]),
    ResourceOperationsModule,
  ],
  controllers: [TransactionVoucherController],
  providers: [TransactionVoucherService],
  exports: [TransactionVoucherService],
})
export class TransactionVoucherModule {}

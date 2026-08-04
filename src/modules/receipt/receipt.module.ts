import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { ReceiptController } from './receipt.controller';
import { ReceiptEntity } from './receipt.entity';
import { ReceiptService } from './receipt.service';

@Module({
  imports: [TypeOrmModule.forFeature([ReceiptEntity]), CrmModule],
  controllers: [ReceiptController],
  providers: [ReceiptService],
  exports: [ReceiptService],
})
export class ReceiptModule {}

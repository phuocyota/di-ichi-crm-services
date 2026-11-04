import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { ReceiptController } from './receipt.controller';
import { ReceiptEntity } from './receipt.entity';
import { ReceiptService } from './receipt.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ReceiptEntity]),
    ResourceOperationsModule,
  ],
  controllers: [ReceiptController],
  providers: [ReceiptService],
  exports: [ReceiptService],
})
export class ReceiptModule {}

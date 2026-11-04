import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { ManualDiscountController } from './manual-discount.controller';
import { ManualDiscountEntity } from './manual-discount.entity';
import { ManualDiscountService } from './manual-discount.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ManualDiscountEntity]),
    ResourceOperationsModule,
  ],
  controllers: [ManualDiscountController],
  providers: [ManualDiscountService],
  exports: [ManualDiscountService],
})
export class ManualDiscountModule {}

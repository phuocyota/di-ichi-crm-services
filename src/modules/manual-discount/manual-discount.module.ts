import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { ManualDiscountController } from './manual-discount.controller';
import { ManualDiscountEntity } from './manual-discount.entity';
import { ManualDiscountService } from './manual-discount.service';

@Module({
  imports: [TypeOrmModule.forFeature([ManualDiscountEntity]), CrmModule],
  controllers: [ManualDiscountController],
  providers: [ManualDiscountService],
  exports: [ManualDiscountService],
})
export class ManualDiscountModule {}

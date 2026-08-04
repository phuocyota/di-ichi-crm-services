import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { TransactionPromotionController } from './transaction-promotion.controller';
import { TransactionPromotionEntity } from './transaction-promotion.entity';
import { TransactionPromotionService } from './transaction-promotion.service';

@Module({
  imports: [TypeOrmModule.forFeature([TransactionPromotionEntity]), CrmModule],
  controllers: [TransactionPromotionController],
  providers: [TransactionPromotionService],
  exports: [TransactionPromotionService],
})
export class TransactionPromotionModule {}

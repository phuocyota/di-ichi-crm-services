import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { TransactionPromotionController } from './transaction-promotion.controller';
import { TransactionPromotionEntity } from './transaction-promotion.entity';
import { TransactionPromotionService } from './transaction-promotion.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionPromotionEntity]),
    ResourceOperationsModule,
  ],
  controllers: [TransactionPromotionController],
  providers: [TransactionPromotionService],
  exports: [TransactionPromotionService],
})
export class TransactionPromotionModule {}

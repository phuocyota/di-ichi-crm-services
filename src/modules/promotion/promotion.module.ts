import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { PromotionController } from './promotion.controller';
import { PromotionEntity } from './promotion.entity';
import { PromotionService } from './promotion.service';

@Module({
  imports: [TypeOrmModule.forFeature([PromotionEntity]), CrmModule],
  controllers: [PromotionController],
  providers: [PromotionService],
  exports: [PromotionService],
})
export class PromotionModule {}

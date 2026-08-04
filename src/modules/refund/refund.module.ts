import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { RefundController } from './refund.controller';
import { RefundEntity } from './refund.entity';
import { RefundService } from './refund.service';

@Module({
  imports: [TypeOrmModule.forFeature([RefundEntity]), CrmModule],
  controllers: [RefundController],
  providers: [RefundService],
  exports: [RefundService],
})
export class RefundModule {}

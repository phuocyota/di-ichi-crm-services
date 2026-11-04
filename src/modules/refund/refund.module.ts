import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { RefundController } from './refund.controller';
import { RefundEntity } from './refund.entity';
import { RefundService } from './refund.service';

@Module({
  imports: [TypeOrmModule.forFeature([RefundEntity]), ResourceOperationsModule],
  controllers: [RefundController],
  providers: [RefundService],
  exports: [RefundService],
})
export class RefundModule {}

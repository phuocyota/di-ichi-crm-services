import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { QrPaymentController } from './qr-payment.controller';
import { QrPaymentEntity } from './qr-payment.entity';
import { QrPaymentService } from './qr-payment.service';

@Module({
  imports: [TypeOrmModule.forFeature([QrPaymentEntity]), CrmModule],
  controllers: [QrPaymentController],
  providers: [QrPaymentService],
  exports: [QrPaymentService],
})
export class QrPaymentModule {}

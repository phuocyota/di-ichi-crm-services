import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { QrPaymentController } from './qr-payment.controller';
import { QrPaymentEntity } from './qr-payment.entity';
import { QrPaymentService } from './qr-payment.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([QrPaymentEntity]),
    ResourceOperationsModule,
  ],
  controllers: [QrPaymentController],
  providers: [QrPaymentService],
  exports: [QrPaymentService],
})
export class QrPaymentModule {}

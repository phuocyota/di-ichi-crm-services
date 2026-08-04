import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { TransactionScholarshipController } from './transaction-scholarship.controller';
import { TransactionScholarshipEntity } from './transaction-scholarship.entity';
import { TransactionScholarshipService } from './transaction-scholarship.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionScholarshipEntity]),
    CrmModule,
  ],
  controllers: [TransactionScholarshipController],
  providers: [TransactionScholarshipService],
  exports: [TransactionScholarshipService],
})
export class TransactionScholarshipModule {}

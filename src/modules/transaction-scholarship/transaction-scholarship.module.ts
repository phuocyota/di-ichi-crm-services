import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { TransactionScholarshipController } from './transaction-scholarship.controller';
import { TransactionScholarshipEntity } from './transaction-scholarship.entity';
import { TransactionScholarshipService } from './transaction-scholarship.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionScholarshipEntity]),
    ResourceOperationsModule,
  ],
  controllers: [TransactionScholarshipController],
  providers: [TransactionScholarshipService],
  exports: [TransactionScholarshipService],
})
export class TransactionScholarshipModule {}

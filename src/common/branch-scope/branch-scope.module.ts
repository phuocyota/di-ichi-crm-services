import { Module } from '@nestjs/common';
import { BranchTransactionService } from './branch-transaction.service';
@Module({
  providers: [BranchTransactionService],
  exports: [BranchTransactionService],
})
export class BranchScopeModule {}

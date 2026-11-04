import { BranchWriteGuard } from './branch-write-guard.service';
import { Module } from '@nestjs/common';
import { BranchTransactionService } from './branch-transaction.service';
import { BranchScopeSubscriber } from './branch-scope.subscriber';
@Module({
  providers: [
    BranchTransactionService,
    BranchWriteGuard,
    BranchScopeSubscriber,
  ],
  exports: [BranchTransactionService],
})
export class BranchScopeModule {}

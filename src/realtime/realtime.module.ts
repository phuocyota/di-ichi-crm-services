import { Global, Module } from '@nestjs/common';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { BranchScopeModule } from 'src/common/branch-scope/branch-scope.module';
import { RealtimeEvents } from './realtime-events.service';
import { UpdatesGateway } from './updates.gateway';
@Global()
@Module({
  imports: [BranchScopeModule],
  providers: [AuthGuard, RealtimeEvents, UpdatesGateway],
  exports: [AuthGuard, RealtimeEvents, BranchScopeModule],
})
export class RealtimeModule {}

import { Module } from '@nestjs/common';
import { ZoomTokenController } from './zoom-token.controller';
import { ZoomTokenService } from './zoom-token.service';

@Module({
  controllers: [ZoomTokenController],
  providers: [ZoomTokenService],
})
export class ZoomTokenModule {}

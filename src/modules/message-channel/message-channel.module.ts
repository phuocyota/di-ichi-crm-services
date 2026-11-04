import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { MessageChannelController } from './message-channel.controller';
import { MessageChannelEntity } from './message-channel.entity';
import { MessageChannelService } from './message-channel.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([MessageChannelEntity]),
    ResourceOperationsModule,
  ],
  controllers: [MessageChannelController],
  providers: [MessageChannelService],
  exports: [MessageChannelService],
})
export class MessageChannelModule {}

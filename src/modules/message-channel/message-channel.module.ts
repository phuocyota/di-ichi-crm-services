import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { MessageChannelController } from './message-channel.controller';
import { MessageChannelEntity } from './message-channel.entity';
import { MessageChannelService } from './message-channel.service';

@Module({
  imports: [TypeOrmModule.forFeature([MessageChannelEntity]), CrmModule],
  controllers: [MessageChannelController],
  providers: [MessageChannelService],
  exports: [MessageChannelService],
})
export class MessageChannelModule {}

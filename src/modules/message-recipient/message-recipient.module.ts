import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { MessageRecipientController } from './message-recipient.controller';
import { MessageRecipientEntity } from './message-recipient.entity';
import { MessageRecipientService } from './message-recipient.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([MessageRecipientEntity]),
    ResourceOperationsModule,
  ],
  controllers: [MessageRecipientController],
  providers: [MessageRecipientService],
  exports: [MessageRecipientService],
})
export class MessageRecipientModule {}

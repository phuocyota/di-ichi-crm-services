import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import {
  CreateMessageRecipientDto,
  UpdateMessageRecipientDto,
} from './dto/create-message-recipient.dto';
import { GetMessageRecipientDto } from './dto/get-message-recipient.dto';
import { MessageRecipientEntity } from './message-recipient.entity';

@Injectable()
export class MessageRecipientService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateMessageRecipientDto,
    UpdateMessageRecipientDto,
    GetMessageRecipientDto
  >
> {
  constructor(
    @InjectRepository(MessageRecipientEntity)
    readonly messageRecipientRepo: Repository<MessageRecipientEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'messageRecipient', engine: crmService });
  }
}

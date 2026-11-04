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
  CreateMessageChannelDto,
  UpdateMessageChannelDto,
} from './dto/create-message-channel.dto';
import { GetMessageChannelDto } from './dto/get-message-channel.dto';
import { MessageChannelEntity } from './message-channel.entity';

@Injectable()
export class MessageChannelService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateMessageChannelDto,
    UpdateMessageChannelDto,
    GetMessageChannelDto
  >
> {
  constructor(
    @InjectRepository(MessageChannelEntity)
    readonly messageChannelRepo: Repository<MessageChannelEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'messageChannel', engine: crmService });
  }
}

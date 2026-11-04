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
  CreateMessageJobDto,
  UpdateMessageJobDto,
} from './dto/create-message-job.dto';
import { GetMessageJobDto } from './dto/get-message-job.dto';
import { MessageJobEntity } from './message-job.entity';

@Injectable()
export class MessageJobService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateMessageJobDto,
    UpdateMessageJobDto,
    GetMessageJobDto
  >
> {
  constructor(
    @InjectRepository(MessageJobEntity)
    readonly messageJobRepo: Repository<MessageJobEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'messageJob', engine: crmService });
  }
}

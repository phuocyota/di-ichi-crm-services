import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { MessageJobEntity } from './message-job.entity';
import {
  CreateMessageJobDto,
  UpdateMessageJobDto,
} from './dto/create-message-job.dto';
import { GetMessageJobDto } from './dto/get-message-job.dto';

@Injectable()
export class MessageJobService {
  constructor(
    @InjectRepository(MessageJobEntity)
    readonly messageJobRepo: Repository<MessageJobEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateMessageJobDto, user: JwtPayload) {
    return this.crmService.create('messageJob', { ...dto }, user);
  }

  findAll(query: GetMessageJobDto) {
    return this.crmService.findAll('messageJob', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('messageJob', id);
  }

  update(id: string, dto: UpdateMessageJobDto, user: JwtPayload) {
    return this.crmService.update('messageJob', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('messageJob', id);
  }
}

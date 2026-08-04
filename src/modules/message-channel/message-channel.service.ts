import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { MessageChannelEntity } from './message-channel.entity';
import {
  CreateMessageChannelDto,
  UpdateMessageChannelDto,
} from './dto/create-message-channel.dto';
import { GetMessageChannelDto } from './dto/get-message-channel.dto';

@Injectable()
export class MessageChannelService {
  constructor(
    @InjectRepository(MessageChannelEntity)
    readonly messageChannelRepo: Repository<MessageChannelEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateMessageChannelDto, user: JwtPayload) {
    return this.crmService.create('messageChannel', { ...dto }, user);
  }

  findAll(query: GetMessageChannelDto) {
    return this.crmService.findAll('messageChannel', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('messageChannel', id);
  }

  update(id: string, dto: UpdateMessageChannelDto, user: JwtPayload) {
    return this.crmService.update('messageChannel', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('messageChannel', id);
  }
}

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { MessageRecipientEntity } from './message-recipient.entity';
import {
  CreateMessageRecipientDto,
  UpdateMessageRecipientDto,
} from './dto/create-message-recipient.dto';
import { GetMessageRecipientDto } from './dto/get-message-recipient.dto';

@Injectable()
export class MessageRecipientService {
  constructor(
    @InjectRepository(MessageRecipientEntity)
    readonly messageRecipientRepo: Repository<MessageRecipientEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateMessageRecipientDto, user: JwtPayload) {
    return this.crmService.create('messageRecipient', { ...dto }, user);
  }

  findAll(query: GetMessageRecipientDto) {
    return this.crmService.findAll('messageRecipient', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('messageRecipient', id);
  }

  update(id: string, dto: UpdateMessageRecipientDto, user: JwtPayload) {
    return this.crmService.update('messageRecipient', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('messageRecipient', id);
  }
}

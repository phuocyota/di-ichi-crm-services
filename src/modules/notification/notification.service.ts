import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { NotificationEntity } from './notification.entity';
import {
  CreateNotificationDto,
  UpdateNotificationDto,
} from './dto/create-notification.dto';
import { GetNotificationDto } from './dto/get-notification.dto';

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(NotificationEntity)
    readonly notificationRepo: Repository<NotificationEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateNotificationDto, user: JwtPayload) {
    return this.crmService.create('notification', { ...dto }, user);
  }

  findAll(query: GetNotificationDto) {
    return this.crmService.findAll('notification', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('notification', id);
  }

  update(id: string, dto: UpdateNotificationDto, user: JwtPayload) {
    return this.crmService.update('notification', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('notification', id);
  }
}

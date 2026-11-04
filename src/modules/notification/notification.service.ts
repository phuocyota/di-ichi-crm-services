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
  CreateNotificationDto,
  UpdateNotificationDto,
} from './dto/create-notification.dto';
import { GetNotificationDto } from './dto/get-notification.dto';
import { NotificationEntity } from './notification.entity';

@Injectable()
export class NotificationService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateNotificationDto,
    UpdateNotificationDto,
    GetNotificationDto
  >
> {
  constructor(
    @InjectRepository(NotificationEntity)
    readonly notificationRepo: Repository<NotificationEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'notification', engine: crmService });
  }
}

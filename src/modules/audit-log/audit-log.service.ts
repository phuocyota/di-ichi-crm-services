import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { AuditLogEntity } from './audit-log.entity';
import {
  CreateAuditLogDto,
  UpdateAuditLogDto,
} from './dto/create-audit-log.dto';
import { GetAuditLogDto } from './dto/get-audit-log.dto';

@Injectable()
export class AuditLogService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateAuditLogDto, UpdateAuditLogDto, GetAuditLogDto>
> {
  constructor(
    @InjectRepository(AuditLogEntity)
    readonly auditLogRepo: Repository<AuditLogEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'auditLog', engine: crmService });
  }
}

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { AuditLogEntity } from './audit-log.entity';
import {
  CreateAuditLogDto,
  UpdateAuditLogDto,
} from './dto/create-audit-log.dto';
import { GetAuditLogDto } from './dto/get-audit-log.dto';

@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLogEntity)
    readonly auditLogRepo: Repository<AuditLogEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateAuditLogDto, user: JwtPayload) {
    return this.crmService.create('auditLog', { ...dto }, user);
  }

  findAll(query: GetAuditLogDto) {
    return this.crmService.findAll('auditLog', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('auditLog', id);
  }

  update(id: string, dto: UpdateAuditLogDto, user: JwtPayload) {
    return this.crmService.update('auditLog', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('auditLog', id);
  }
}

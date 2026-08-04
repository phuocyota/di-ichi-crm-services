import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { PermissionEntity } from './permission.entity';
import {
  CreatePermissionDto,
  UpdatePermissionDto,
} from './dto/create-permission.dto';
import { GetPermissionDto } from './dto/get-permission.dto';

@Injectable()
export class PermissionService {
  constructor(
    @InjectRepository(PermissionEntity)
    readonly permissionRepo: Repository<PermissionEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreatePermissionDto, user: JwtPayload) {
    return this.crmService.create('permission', { ...dto }, user);
  }

  findAll(query: GetPermissionDto) {
    return this.crmService.findAll('permission', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('permission', id);
  }

  update(id: string, dto: UpdatePermissionDto, user: JwtPayload) {
    return this.crmService.update('permission', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('permission', id);
  }
}

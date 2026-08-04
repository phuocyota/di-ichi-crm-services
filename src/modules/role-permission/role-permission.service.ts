import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { RolePermissionEntity } from './role-permission.entity';
import {
  CreateRolePermissionDto,
  UpdateRolePermissionDto,
} from './dto/create-role-permission.dto';
import { GetRolePermissionDto } from './dto/get-role-permission.dto';

@Injectable()
export class RolePermissionService {
  constructor(
    @InjectRepository(RolePermissionEntity)
    readonly rolePermissionRepo: Repository<RolePermissionEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateRolePermissionDto, user: JwtPayload) {
    return this.crmService.create('rolePermission', { ...dto }, user);
  }

  findAll(query: GetRolePermissionDto) {
    return this.crmService.findAll('rolePermission', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('rolePermission', id);
  }

  update(id: string, dto: UpdateRolePermissionDto, user: JwtPayload) {
    return this.crmService.update('rolePermission', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('rolePermission', id);
  }
}

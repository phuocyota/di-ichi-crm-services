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
  CreateRolePermissionDto,
  UpdateRolePermissionDto,
} from './dto/create-role-permission.dto';
import { GetRolePermissionDto } from './dto/get-role-permission.dto';
import { RolePermissionEntity } from './role-permission.entity';

@Injectable()
export class RolePermissionService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateRolePermissionDto,
    UpdateRolePermissionDto,
    GetRolePermissionDto
  >
> {
  constructor(
    @InjectRepository(RolePermissionEntity)
    readonly rolePermissionRepo: Repository<RolePermissionEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'rolePermission', engine: crmService });
  }
}

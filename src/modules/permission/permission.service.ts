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
  CreatePermissionDto,
  UpdatePermissionDto,
} from './dto/create-permission.dto';
import { GetPermissionDto } from './dto/get-permission.dto';
import { PermissionEntity } from './permission.entity';

@Injectable()
export class PermissionService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreatePermissionDto,
    UpdatePermissionDto,
    GetPermissionDto
  >
> {
  constructor(
    @InjectRepository(PermissionEntity)
    readonly permissionRepo: Repository<PermissionEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'permission', engine: crmService });
  }
}

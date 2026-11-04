import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { CreateRoleDto, UpdateRoleDto } from './dto/create-role.dto';
import { GetRoleDto } from './dto/get-role.dto';
import { RoleEntity } from './role.entity';

@Injectable()
export class RoleService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateRoleDto, UpdateRoleDto, GetRoleDto>
> {
  constructor(
    @InjectRepository(RoleEntity)
    readonly roleRepo: Repository<RoleEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'role', engine: crmService });
  }
}

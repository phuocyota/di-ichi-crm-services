import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { RoleEntity } from './role.entity';
import { CreateRoleDto, UpdateRoleDto } from './dto/create-role.dto';
import { GetRoleDto } from './dto/get-role.dto';

@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(RoleEntity)
    readonly roleRepo: Repository<RoleEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateRoleDto, user: JwtPayload) {
    return this.crmService.create('role', { ...dto }, user);
  }

  findAll(query: GetRoleDto) {
    return this.crmService.findAll('role', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('role', id);
  }

  update(id: string, dto: UpdateRoleDto, user: JwtPayload) {
    return this.crmService.update('role', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('role', id);
  }
}

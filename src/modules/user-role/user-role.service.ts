import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { UserRoleEntity } from './user-role.entity';
import {
  CreateUserRoleDto,
  UpdateUserRoleDto,
} from './dto/create-user-role.dto';
import { GetUserRoleDto } from './dto/get-user-role.dto';

@Injectable()
export class UserRoleService {
  constructor(
    @InjectRepository(UserRoleEntity)
    readonly userRoleRepo: Repository<UserRoleEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateUserRoleDto, user: JwtPayload) {
    return this.crmService.create('userRole', { ...dto }, user);
  }

  findAll(query: GetUserRoleDto) {
    return this.crmService.findAll('userRole', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('userRole', id);
  }

  update(id: string, dto: UpdateUserRoleDto, user: JwtPayload) {
    return this.crmService.update('userRole', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('userRole', id);
  }
}

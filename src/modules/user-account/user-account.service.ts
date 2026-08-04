import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { UserAccountEntity } from './user-account.entity';
import {
  CreateUserAccountDto,
  UpdateUserAccountDto,
} from './dto/create-user-account.dto';
import { GetUserAccountDto } from './dto/get-user-account.dto';

@Injectable()
export class UserAccountService {
  constructor(
    @InjectRepository(UserAccountEntity)
    readonly userAccountRepo: Repository<UserAccountEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateUserAccountDto, user: JwtPayload) {
    return this.crmService.create('userAccount', { ...dto }, user);
  }

  findAll(query: GetUserAccountDto) {
    return this.crmService.findAll('userAccount', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('userAccount', id);
  }

  update(id: string, dto: UpdateUserAccountDto, user: JwtPayload) {
    return this.crmService.update('userAccount', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('userAccount', id);
  }
}

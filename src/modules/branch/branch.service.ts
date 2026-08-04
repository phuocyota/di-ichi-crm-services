import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { BranchEntity } from './branch.entity';
import { CreateBranchDto, UpdateBranchDto } from './dto/create-branch.dto';
import { GetBranchDto } from './dto/get-branch.dto';

@Injectable()
export class BranchService {
  constructor(
    @InjectRepository(BranchEntity)
    readonly branchRepo: Repository<BranchEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateBranchDto, user: JwtPayload) {
    return this.crmService.create('branch', { ...dto }, user);
  }

  findAll(query: GetBranchDto) {
    return this.crmService.findAll('branch', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('branch', id);
  }

  update(id: string, dto: UpdateBranchDto, user: JwtPayload) {
    return this.crmService.update('branch', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('branch', id);
  }
}

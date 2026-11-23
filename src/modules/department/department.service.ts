import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { hasGlobalRole } from '../permission/role-permission.query';
import { SUPER_HRM_ROLE } from '../work-shifts/work-shift.permissions';
import { Repository } from 'typeorm';
import { DepartmentEntity } from './department.entity';
import {
  CreateDepartmentDto,
  UpdateDepartmentDto,
} from './dto/create-department.dto';
import { GetDepartmentDto } from './dto/get-department.dto';

@Injectable()
export class DepartmentService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<
    CreateDepartmentDto,
    UpdateDepartmentDto,
    GetDepartmentDto
  >
> {
  constructor(
    @InjectRepository(DepartmentEntity)
    readonly departmentRepo: Repository<DepartmentEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'department', engine: crmService });
  }

  /**
   * Phòng ban là danh mục dùng chung mọi chi nhánh: chỉ tài khoản có vai trò toàn cục `super_hrm`
   * mới được thêm/sửa/xóa. Dưới RLS chi nhánh không đọc được vai trò toàn cục nên luôn bị từ chối.
   */
  async assertCanManage(user: JwtPayload) {
    if (
      !(await hasGlobalRole(
        this.departmentRepo.manager,
        user.userId,
        SUPER_HRM_ROLE.code,
      ))
    )
      throw new ForbiddenException(
        'Chỉ nhân sự phân lịch toàn hệ thống (super_hrm) mới được thay đổi phòng ban.',
      );
  }

  override async create(dto: CreateDepartmentDto, user: JwtPayload) {
    await this.assertCanManage(user);
    return super.create(dto, user);
  }

  override async update(
    id: string,
    dto: UpdateDepartmentDto,
    user: JwtPayload,
  ) {
    await this.assertCanManage(user);
    return super.update(id, dto, user);
  }
}

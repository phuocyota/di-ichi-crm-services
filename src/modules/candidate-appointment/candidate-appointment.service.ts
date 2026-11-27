import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { assertCanMutateRecord } from 'src/modules/permission/record-ownership';
import { Brackets, IsNull, Repository } from 'typeorm';
import { BranchEntity } from '../branch/branch.entity';
import { StudentGuardianEntity } from '../student-guardian/student-guardian.entity';
import { StudentEntity } from '../student/student.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { CandidateAppointmentEntity } from './candidate-appointment.entity';
import {
  CreateCandidateAppointmentDto,
  UpdateCandidateAppointmentDto,
} from './dto/create-candidate-appointment.dto';
import { GetCandidateAppointmentDto } from './dto/get-candidate-appointment.dto';

interface CandidateMetadata {
  customerId?: string;
}

@Injectable()
export class CandidateAppointmentService extends BaseService {
  constructor(
    @InjectRepository(CandidateAppointmentEntity)
    readonly appointmentRepo: Repository<CandidateAppointmentEntity>,
  ) {
    super();
  }

  async create(dto: CreateCandidateAppointmentDto, user: JwtPayload) {
    await this.ensureBranchAccess(dto.branchId, user);
    const identity = await this.resolveIdentity(
      dto.candidateId,
      dto.branchId,
      dto.customer,
      dto.phone,
    );
    const appointment = this.appointmentRepo.create({
      branchId: dto.branchId,
      candidateId: dto.candidateId ?? null,
      customerId: identity.customerId,
      customer: identity.customer,
      phone: identity.phone,
      scheduledAt: new Date(dto.scheduledAt),
      type: dto.type,
      roomName: dto.room.trim(),
      status: dto.status,
      createdBy: user.userId,
    });
    return this.toResponse(await this.appointmentRepo.save(appointment));
  }

  async findAll(query: GetCandidateAppointmentDto, user: JwtPayload) {
    const branchId = await this.resolveBranch(query.branchId, user);
    if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) {
      throw new BadRequestException('dateFrom phải nhỏ hơn hoặc bằng dateTo');
    }
    const qb = this.appointmentRepo
      .createQueryBuilder('appointment')
      .where('appointment.branchId = :branchId', { branchId });

    const keyword = query.q?.trim();
    if (keyword) {
      qb.andWhere(
        new Brackets((nested) => {
          nested
            .where('appointment.customer ILIKE :keyword', {
              keyword: `%${keyword}%`,
            })
            .orWhere('appointment.phone ILIKE :keyword', {
              keyword: `%${keyword}%`,
            })
            .orWhere('appointment.roomName ILIKE :keyword', {
              keyword: `%${keyword}%`,
            });
        }),
      );
    }
    if (query.status) {
      qb.andWhere('appointment.status = :status', { status: query.status });
    }
    if (query.type) {
      qb.andWhere('appointment.type = :type', { type: query.type });
    }
    if (query.dateFrom) {
      qb.andWhere(
        `(appointment.scheduledAt AT TIME ZONE 'Asia/Bangkok')::date >= :dateFrom::date`,
        { dateFrom: query.dateFrom },
      );
    }
    if (query.dateTo) {
      qb.andWhere(
        `(appointment.scheduledAt AT TIME ZONE 'Asia/Bangkok')::date <= :dateTo::date`,
        { dateTo: query.dateTo },
      );
    }

    const sortColumns = {
      scheduledAt: 'appointment.scheduledAt',
      createdAt: 'appointment.createdAt',
      updatedAt: 'appointment.updatedAt',
      customer: 'appointment.customer',
    } as const;
    qb.orderBy(
      sortColumns[query.sortBy],
      query.sortOrder === 'asc' ? 'ASC' : 'DESC',
    )
      .skip((query.page - 1) * query.size)
      .take(query.size);

    const [appointments, total] = await qb.getManyAndCount();
    return {
      page: query.page,
      size: query.size,
      total,
      data: appointments.map((appointment) => this.toResponse(appointment)),
    };
  }

  async findOne(id: string, user: JwtPayload) {
    const appointment = await this.getAppointment(id);
    await this.ensureBranchAccess(appointment.branchId, user);
    return this.toResponse(appointment);
  }

  async update(
    id: string,
    dto: UpdateCandidateAppointmentDto,
    user: JwtPayload,
  ) {
    const appointment = await this.getAppointment(id);
    await this.ensureBranchAccess(appointment.branchId, user);
    await this.ensureOwner(appointment, user, 'candidateAppointment.update');
    const branchId = dto.branchId ?? appointment.branchId;
    await this.ensureBranchAccess(branchId, user);
    const candidateId =
      dto.candidateId === undefined ? appointment.candidateId : dto.candidateId;
    const identity = await this.resolveIdentity(
      candidateId,
      branchId,
      dto.customer ?? appointment.customer,
      dto.phone ?? appointment.phone,
    );

    appointment.branchId = branchId;
    appointment.candidateId = candidateId ?? null;
    appointment.customerId = identity.customerId;
    appointment.customer = identity.customer;
    appointment.phone = identity.phone;
    if (dto.scheduledAt !== undefined) {
      appointment.scheduledAt = new Date(dto.scheduledAt);
    }
    if (dto.type !== undefined) appointment.type = dto.type;
    if (dto.room !== undefined) appointment.roomName = dto.room.trim();
    if (dto.status !== undefined) appointment.status = dto.status;
    appointment.updatedBy = user.userId;

    return this.toResponse(await this.appointmentRepo.save(appointment));
  }

  async remove(id: string, user: JwtPayload): Promise<void> {
    const appointment = await this.getAppointment(id);
    await this.ensureBranchAccess(appointment.branchId, user);
    await this.ensureOwner(appointment, user, 'candidateAppointment.delete');
    if (appointment.status === 'Đã hoàn thành') {
      throw new ConflictException('Không thể xóa lịch hẹn đã hoàn thành');
    }
    await this.appointmentRepo.remove(appointment);
  }

  private async resolveIdentity(
    candidateId: string | null | undefined,
    branchId: string,
    customer?: string,
    phone?: string,
  ) {
    if (candidateId) {
      const candidate = await this.appointmentRepo.manager
        .getRepository(StudentEntity)
        .findOne({ where: { id: candidateId, branchId, deletedAt: IsNull() } });
      if (!candidate) {
        throw new BadRequestException('Ứng viên không thuộc chi nhánh đã chọn');
      }
      const primaryGuardian = candidate.phone
        ? null
        : await this.appointmentRepo.manager
            .getRepository(StudentGuardianEntity)
            .findOne({ where: { studentId: candidateId, isPrimary: true } });
      return {
        customerId: this.parseMetadata(candidate.note).customerId ?? null,
        customer: candidate.name,
        phone: candidate.phone ?? primaryGuardian?.phone ?? '',
      };
    }
    const normalizedCustomer = customer?.trim();
    const normalizedPhone = phone?.trim();
    if (!normalizedCustomer || !normalizedPhone) {
      throw new BadRequestException(
        'customer và phone là bắt buộc khi không có candidateId',
      );
    }
    return {
      customerId: null,
      customer: normalizedCustomer,
      phone: normalizedPhone,
    };
  }

  private async resolveBranch(branchId: string, user: JwtPayload) {
    await this.ensureBranchAccess(branchId, user);
    return branchId;
  }

  private async ensureBranchAccess(branchId: string, user: JwtPayload) {
    const branchExists = await this.appointmentRepo.manager
      .getRepository(BranchEntity)
      .exists({ where: { id: branchId, status: 'active' } });
    if (!branchExists) {
      throw new NotFoundException(
        'Chi nhánh không tồn tại hoặc chưa hoạt động',
      );
    }
    if (isAdministrator(user.userType)) return;
    const account = await this.appointmentRepo.manager
      .getRepository(UserAccountEntity)
      .findOne({ where: { id: user.userId }, relations: { staff: true } });
    if (account?.staff?.branchId !== branchId) {
      throw new ForbiddenException(
        'Bạn không có quyền truy cập lịch hẹn của chi nhánh này',
      );
    }
  }

  /** Người tạo lịch hẹn mặc định được sửa/xóa; lịch của người khác cần thêm `record.manageOthers` (hoặc admin). */
  private ensureOwner(
    appointment: CandidateAppointmentEntity,
    user: JwtPayload,
    permission: string,
  ) {
    return assertCanMutateRecord(this.appointmentRepo.manager, user, {
      createdBy: appointment.createdBy,
      permissions: [permission],
      message: 'Chỉ người tạo lịch hẹn hoặc admin được sửa, xóa lịch hẹn này',
    });
  }

  private async getAppointment(id: string) {
    const appointment = await this.appointmentRepo.findOneBy({ id });
    if (!appointment) {
      throw new NotFoundException('Lịch hẹn không tồn tại');
    }
    return appointment;
  }

  private parseMetadata(note: string | null | undefined): CandidateMetadata {
    if (!note) return {};
    try {
      const value: unknown = JSON.parse(note);
      if (!value || typeof value !== 'object' || Array.isArray(value))
        return {};
      const customerId = (value as Record<string, unknown>).customerId;
      return typeof customerId === 'string' ? { customerId } : {};
    } catch {
      return {};
    }
  }

  private toResponse(appointment: CandidateAppointmentEntity) {
    return {
      id: appointment.id,
      branchId: appointment.branchId,
      candidateId: appointment.candidateId ?? null,
      customerId: appointment.customerId ?? null,
      customer: appointment.customer,
      phone: appointment.phone,
      scheduledAt: appointment.scheduledAt,
      type: appointment.type,
      room: appointment.roomName,
      status: appointment.status,
      createdAt: appointment.createdAt,
      updatedAt: appointment.updatedAt,
    };
  }
}

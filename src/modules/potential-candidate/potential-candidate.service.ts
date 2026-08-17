import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { StudentGuardianEntity } from 'src/modules/student-guardian/student-guardian.entity';
import { StudentEntity } from 'src/modules/student/student.entity';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import {
  CreatePotentialCandidateDto,
  PRIMARY_GUARDIANS,
} from './dto/create-potential-candidate.dto';
import {
  GetPotentialCandidateDto,
  SortOrder,
} from './dto/get-potential-candidate.dto';

const MAX_CODE_RETRIES = 3;

type GuardianKind = (typeof PRIMARY_GUARDIANS)[number];

interface GuardianInput {
  kind: GuardianKind;
  name: string | null;
  phone: string | null;
  relationship: string;
}

@Injectable()
export class PotentialCandidateService {
  constructor(private readonly dataSource: DataSource) {}

  async findAll(query: GetPotentialCandidateDto) {
    const { page, pageSize, sortBy, sortOrder } = query;
    const sortColumns = {
      createdAt: 'candidate.createdAt',
      updatedAt: 'candidate.updatedAt',
      name: 'candidate.name',
      code: 'candidate.code',
    } as const;

    const [records, total] = await this.dataSource
      .getRepository(StudentEntity)
      .createQueryBuilder('candidate')
      .leftJoinAndMapMany(
        'candidate.guardians',
        StudentGuardianEntity,
        'guardian',
        'guardian.studentId = candidate.id',
      )
      .where('candidate.status = :status', { status: 'trial' })
      .andWhere('candidate.deletedAt IS NULL')
      .orderBy(
        sortColumns[sortBy],
        sortOrder === SortOrder.ASC ? 'ASC' : 'DESC',
      )
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return { page, size: pageSize, total, data: records };
  }

  async create(dto: CreatePotentialCandidateDto, user: JwtPayload) {
    const birthDate = this.resolveBirthDate(dto);
    const guardianInputs = this.resolveGuardians(dto);

    for (let attempt = 1; attempt <= MAX_CODE_RETRIES; attempt++) {
      try {
        return await this.dataSource.transaction(async (manager) => {
          const branchId = await this.getCreatorBranchId(manager, user.userId);
          const code = await this.generateStudentCode(manager);
          const studentRepo = manager.getRepository(StudentEntity);
          const student = await studentRepo.save(
            studentRepo.create({
              code,
              branchId,
              name: dto.name.trim(),
              gender: dto.gender,
              birthDate: birthDate.value,
              birthDateEstimated: birthDate.estimated,
              phone: this.optional(dto.phone),
              email: this.optional(dto.email),
              school: this.optional(dto.school),
              className: this.optional(dto.className),
              address: this.optional(dto.address),
              status: 'trial',
              note: this.optional(dto.note),
              createdBy: user.userId,
            }),
          );

          const guardianRepo = manager.getRepository(StudentGuardianEntity);
          const guardians = await guardianRepo.save(
            guardianInputs.map((guardian) =>
              guardianRepo.create({
                studentId: student.id,
                name: guardian.name!.trim(),
                phone: guardian.phone!.trim(),
                relationship: guardian.relationship,
                isPrimary:
                  guardian.kind === this.primaryGuardian(dto, guardianInputs),
                createdBy: user.userId,
              }),
            ),
          );

          return { ...student, guardians };
        });
      } catch (error) {
        if (this.isUniqueConflict(error) && attempt < MAX_CODE_RETRIES) {
          continue;
        }
        if (this.isUniqueConflict(error)) {
          throw new ConflictException(
            'Không thể sinh mã học viên duy nhất sau 3 lần thử.',
          );
        }
        throw error;
      }
    }

    throw new ConflictException('Không thể sinh mã học viên.');
  }

  private async getCreatorBranchId(
    manager: EntityManager,
    userId: string,
  ): Promise<string> {
    const account = await manager.getRepository(UserAccountEntity).findOne({
      where: { id: userId },
      relations: { staff: true },
    });
    if (!account?.staff?.branchId) {
      throw new UnprocessableEntityException(
        'Tài khoản người tạo chưa được gắn với nhân sự và chi nhánh.',
      );
    }
    return account.staff.branchId;
  }

  private async generateStudentCode(manager: EntityManager): Promise<string> {
    const rows = await manager.query<Array<{ nextNumber: string }>>(`
      SELECT (
        COALESCE(MAX(CAST(SUBSTRING("code" FROM 3) AS bigint)), 0) + 1
      )::text AS "nextNumber"
      FROM "student"
      WHERE "code" ~ '^HV[0-9]+$'
    `);
    const nextNumber = rows[0]?.nextNumber ?? '1';
    return `HV${nextNumber.padStart(6, '0')}`;
  }

  private resolveBirthDate(dto: CreatePotentialCandidateDto): {
    value: string | null;
    estimated: boolean;
  } {
    if (dto.birthDate) {
      const year = Number(dto.birthDate.slice(0, 4));
      if (dto.birthYear !== undefined && dto.birthYear !== year) {
        throw new BadRequestException(
          'birthYear không khớp với năm trong birthDate.',
        );
      }
      if (dto.birthDate > new Date().toISOString().slice(0, 10)) {
        throw new BadRequestException('birthDate không được ở tương lai.');
      }
      return { value: dto.birthDate, estimated: false };
    }
    if (dto.birthYear !== undefined) {
      return { value: `${dto.birthYear}-01-01`, estimated: true };
    }
    return { value: null, estimated: false };
  }

  private resolveGuardians(dto: CreatePotentialCandidateDto): GuardianInput[] {
    const candidates: GuardianInput[] = [
      {
        kind: 'father',
        name: this.optional(dto.fatherName),
        phone: this.optional(dto.fatherPhone),
        relationship: 'father',
      },
      {
        kind: 'mother',
        name: this.optional(dto.motherName),
        phone: this.optional(dto.motherPhone),
        relationship: 'mother',
      },
      {
        kind: 'other',
        name: this.optional(dto.parentInfo),
        phone: this.optional(dto.parentPhone),
        relationship: 'other',
      },
    ];

    for (const guardian of candidates) {
      if (Boolean(guardian.name) !== Boolean(guardian.phone)) {
        throw new BadRequestException(
          `Thông tin ${guardian.relationship} phải có đủ họ tên và số điện thoại.`,
        );
      }
    }

    const guardians = candidates.filter(
      (guardian) => guardian.name && guardian.phone,
    );
    if (!guardians.length) {
      throw new BadRequestException(
        'Phải có ít nhất một người giám hộ với đầy đủ họ tên và số điện thoại.',
      );
    }
    if (
      dto.primaryGuardian &&
      !guardians.some((guardian) => guardian.kind === dto.primaryGuardian)
    ) {
      throw new BadRequestException(
        'Người giám hộ chính không có đầy đủ thông tin.',
      );
    }
    return guardians;
  }

  private primaryGuardian(
    dto: CreatePotentialCandidateDto,
    guardians: GuardianInput[],
  ): GuardianKind {
    return dto.primaryGuardian ?? guardians[0].kind;
  }

  private optional(value?: string): string | null {
    const normalized = value?.trim();
    return normalized ? normalized : null;
  }

  private isUniqueConflict(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) return false;
    return (error.driverError as { code?: string }).code === '23505';
  }
}

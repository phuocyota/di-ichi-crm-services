import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { DataSource, Repository } from 'typeorm';
import { CreateStaffDto, UpdateStaffDto } from './dto/create-staff.dto';
import { GetStaffDto } from './dto/get-staff.dto';
import { StaffSummaryResponseDto } from './dto/staff-summary.dto';
import { StaffEntity } from './staff.entity';

@Injectable()
export class StaffService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateStaffDto, UpdateStaffDto, GetStaffDto>
> {
  constructor(
    @InjectRepository(StaffEntity)
    readonly staffRepo: Repository<StaffEntity>,
    crmService: CrmService,
    private readonly dataSource: DataSource,
  ) {
    super({ resource: 'staff', engine: crmService });
  }

  async getSummary(): Promise<StaffSummaryResponseDto> {
    interface StatisticsRow {
      total_staff: string;
      teachers: string;
      employees: string;
      active_staff: string;
      inactive_staff: string;
    }
    interface DepartmentRow {
      department_id: string;
      name: string;
      value: string;
    }
    interface SpecialtyRow {
      specialty_id: string;
      name: string;
      value: string;
    }
    interface AttentionRow {
      id: string;
      code: string;
      name: string;
      position: string | null;
      department: string | null;
      status: string;
    }

    const [statisticsRows, departmentRows, specialtyRows, attentionRows] =
      await Promise.all([
        this.dataSource.query<StatisticsRow[]>(`
          SELECT
            COUNT(*)::bigint AS total_staff,
            COUNT(*) FILTER (WHERE LOWER(type) = 'teacher')::bigint AS teachers,
            COUNT(*) FILTER (WHERE LOWER(type) <> 'teacher')::bigint AS employees,
            COUNT(*) FILTER (WHERE LOWER(status) = 'active')::bigint AS active_staff,
            COUNT(*) FILTER (WHERE LOWER(status) = 'inactive')::bigint AS inactive_staff
          FROM staff
          WHERE deleted_at IS NULL
        `),
        this.dataSource.query<DepartmentRow[]>(`
          SELECT
            department.id AS department_id,
            department.name,
            COUNT(staff.id)::bigint AS value
          FROM department
          JOIN staff ON staff.department_id = department.id AND staff.deleted_at IS NULL
          GROUP BY department.id, department.name
          ORDER BY value DESC, department.name
        `),
        this.dataSource.query<SpecialtyRow[]>(`
          SELECT
            specialty.id AS specialty_id,
            specialty.name,
            COUNT(staff.id)::bigint AS value
          FROM specialty
          JOIN staff ON staff.specialty_id = specialty.id
            AND staff.deleted_at IS NULL
            AND LOWER(staff.type) = 'teacher'
          GROUP BY specialty.id, specialty.name
          ORDER BY value DESC, specialty.name
        `),
        this.dataSource.query<AttentionRow[]>(`
          SELECT
            staff.id,
            staff.code,
            staff.name,
            position.name AS position,
            department.name AS department,
            staff.status
          FROM staff
          LEFT JOIN position ON position.id = staff.position_id
          LEFT JOIN department ON department.id = staff.department_id
          WHERE staff.deleted_at IS NULL AND LOWER(staff.status) <> 'active'
          ORDER BY staff.updated_at DESC
          LIMIT 10
        `),
      ]);

    const statistics = statisticsRows[0];
    const number = (value: string) => Number(value ?? 0);
    const colors = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

    return {
      statistics: {
        totalStaff: number(statistics.total_staff),
        teachers: number(statistics.teachers),
        employees: number(statistics.employees),
        activeStaff: number(statistics.active_staff),
        inactiveStaff: number(statistics.inactive_staff),
      },
      charts: {
        departments: departmentRows.map((row) => ({
          departmentId: row.department_id,
          name: row.name,
          value: number(row.value),
        })),
        specialties: specialtyRows.map((row, index) => ({
          specialtyId: row.specialty_id,
          name: row.name,
          value: number(row.value),
          fill: colors[index % colors.length],
        })),
        monthlyKpi: [],
        kpiCompletion: [],
      },
      staffsNeedAttention: attentionRows,
    };
  }
}

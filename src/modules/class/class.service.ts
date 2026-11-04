import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { ClassOperationsService } from './class-operations.service';
import { ClassEntity } from './class.entity';
import {
  CreateClassDto,
  UpdateClassDto,
  ConvertClassPlanDto,
  QuickClassTeacherDto,
} from './dto/create-class.dto';
import { GetClassDto } from './dto/get-class.dto';

@Injectable()
export class ClassService {
  constructor(
    @InjectRepository(ClassEntity)
    readonly classRepo: Repository<ClassEntity>,
    private readonly crmService: CrmService,
    private readonly dataSource: DataSource,
    private readonly operations: ClassOperationsService,
  ) {}

  create(dto: CreateClassDto, user: JwtPayload) {
    return this.crmService.create('class', { ...dto }, user);
  }
  previewPlan(id: string, user: JwtPayload) {
    return this.operations.previewClassPlan(id, user);
  }
  createTeacher(id: string, dto: QuickClassTeacherDto, user: JwtPayload) {
    return this.operations.createClassTeacher(id, dto, user);
  }
  convertPlan(id: string, dto: ConvertClassPlanDto, user: JwtPayload) {
    return this.operations.convertClassPlan(id, dto, user);
  }

  findAll(query: GetClassDto) {
    return this.crmService.findAll('class', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('class', id);
  }

  async getSummary() {
    interface StatisticsRow {
      total_classes: string;
      active_classes: string;
      upcoming_classes: string;
      finished_classes: string;
      paused_classes: string;
    }
    interface MonthlyRow {
      month: string;
      classes: string;
    }

    const [statisticsRows, monthlyRows] = await Promise.all([
      this.dataSource.query<StatisticsRow[]>(`
        SELECT
          COUNT(*)::bigint AS total_classes,
          COUNT(*) FILTER (WHERE LOWER(status) = 'active')::bigint AS active_classes,
          COUNT(*) FILTER (WHERE LOWER(status) = 'upcoming')::bigint AS upcoming_classes,
          COUNT(*) FILTER (WHERE LOWER(status) = 'finished')::bigint AS finished_classes,
          COUNT(*) FILTER (WHERE LOWER(status) = 'paused')::bigint AS paused_classes
        FROM "class"
        WHERE deleted_at IS NULL
      `),
      this.dataSource.query<MonthlyRow[]>(`
        WITH months AS (
          SELECT generate_series(
            date_trunc('month', CURRENT_DATE) - interval '5 months',
            date_trunc('month', CURRENT_DATE),
            interval '1 month'
          ) AS month_start
        )
        SELECT
          'T' || EXTRACT(MONTH FROM months.month_start)::int AS month,
          COUNT("class".id)::bigint AS classes
        FROM months
        LEFT JOIN "class" ON "class".deleted_at IS NULL
          AND "class".created_at >= months.month_start
          AND "class".created_at < months.month_start + interval '1 month'
        GROUP BY months.month_start
        ORDER BY months.month_start
      `),
    ]);

    const statistics = statisticsRows[0];
    const number = (value: string) => Number(value ?? 0);
    const totalClasses = number(statistics.total_classes);
    const activeClasses = number(statistics.active_classes);
    const upcomingClasses = number(statistics.upcoming_classes);
    const finishedClasses = number(statistics.finished_classes);
    const pausedClasses = number(statistics.paused_classes);
    const percentage = (value: number) =>
      totalClasses ? Math.round((value / totalClasses) * 100) : 0;
    const statusDistribution = [
      {
        name: 'Đang học',
        value: percentage(activeClasses),
        fill: '#10b981',
      },
      {
        name: 'Sắp khai giảng',
        value: percentage(upcomingClasses),
        fill: '#2563eb',
      },
      {
        name: 'Đã kết thúc',
        value: percentage(finishedClasses),
        fill: '#8b5cf6',
      },
    ];
    if (pausedClasses > 0) {
      statusDistribution.push({
        name: 'Tạm dừng',
        value: percentage(pausedClasses),
        fill: '#f59e0b',
      });
    }

    return {
      statistics: {
        totalClasses,
        activeClasses,
        upcomingClasses,
        finishedClasses,
      },
      charts: {
        monthlyClasses: monthlyRows.map((row) => ({
          month: row.month,
          classes: number(row.classes),
        })),
        statusDistribution,
      },
    };
  }

  update(id: string, dto: UpdateClassDto, user: JwtPayload) {
    return this.crmService.update('class', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('class', id);
  }
}

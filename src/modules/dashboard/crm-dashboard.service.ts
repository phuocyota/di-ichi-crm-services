import { ForbiddenException, Injectable } from '@nestjs/common';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import { DEMO_BRANCH_CODE_PATTERN } from 'src/common/branch-scope/demo-branch';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource } from 'typeorm';
import { PUBLIC_REGISTRATION_SOURCE } from 'src/modules/potential-candidate/potential-candidate.service';
import { GetCrmDashboardDto, SYSTEM_SALE_ID } from './dto/crm-dashboard.dto';

type LeadRow = {
  id: string;
  name: string;
  created_at: Date | string;
  created_day: string;
  note: string | null;
  sale_user_id: string | null;
  sale_staff_id: string | null;
  sale_name: string | null;
};

// Sale ownership is explicit; the creator is retained for auditing only.
const SYSTEM_SALE_NAME = 'Hệ thống';
@Injectable()
export class CrmDashboardService extends BaseService {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async getDashboard(query: GetCrmDashboardDto, user: JwtPayload) {
    const admin = isAdministrator(user.userType);
    if (!admin && query.saleUserId && query.saleUserId !== user.userId) {
      throw new ForbiddenException('Không được xem ứng viên của Sale khác.');
    }
    const saleUserId = admin ? (query.saleUserId ?? null) : user.userId;
    // "Hệ thống": ứng viên phụ huynh tự đăng ký (nguồn Website), chưa gán Sale.
    const systemOnly = saleUserId === SYSTEM_SALE_ID;
    const sqlSaleUserId = systemOnly ? null : saleUserId;
    const [clock] = await this.dataSource.query<Array<{ today: string }>>(
      `SELECT TO_CHAR(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD') AS today`,
    );
    const allRows = await this.dataSource.query<LeadRow[]>(
      `SELECT candidate.id, candidate.name, candidate.created_at, candidate.note,
        TO_CHAR(candidate.created_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD') AS created_day,
        owner.id AS sale_user_id, staff.id AS sale_staff_id, staff.name AS sale_name
       FROM student candidate
       LEFT JOIN "user" owner ON owner.id = candidate.assigned_sale_user_id
       LEFT JOIN staff ON staff.id = owner.staff_id
       WHERE candidate.status = 'trial' AND candidate.deleted_at IS NULL
         AND ($1::uuid IS NULL OR candidate.assigned_sale_user_id = $1::uuid)
         AND ($2::uuid IS NULL OR candidate.branch_id = $2::uuid)
         AND ($3::text IS NULL OR NOT EXISTS (
           SELECT 1 FROM branch demo
           WHERE demo.id = candidate.branch_id AND demo.code LIKE $3::text))
       ORDER BY candidate.created_at DESC, candidate.id ASC`,
      [
        sqlSaleUserId,
        query.branchId ?? null,
        user.userType === UserType.SUPER_ADMIN && !query.branchId
          ? DEMO_BRANCH_CODE_PATTERN
          : null,
      ],
    );
    // Super admin tổng hợp theo chi nhánh (đếm trên toàn hệ thống, không phụ thuộc bộ lọc branchId).
    const branches =
      user.userType === UserType.SUPER_ADMIN
        ? await this.dataSource.query<
            Array<{ id: string; code: string; name: string; total: number }>
          >(
            `SELECT branch.id, branch.code, branch.name, COUNT(candidate.id)::int AS total
             FROM branch
             LEFT JOIN student candidate ON candidate.branch_id = branch.id
               AND candidate.status = 'trial' AND candidate.deleted_at IS NULL
               AND ($1::uuid IS NULL OR candidate.assigned_sale_user_id = $1::uuid)
             WHERE branch.code NOT LIKE $2::text
             GROUP BY branch.id, branch.code, branch.name
             ORDER BY total DESC, branch.name ASC`,
            [sqlSaleUserId, DEMO_BRANCH_CODE_PATTERN],
          )
        : [];
    const rows = systemOnly
      ? allRows.filter((row) => this.isSystemLead(row))
      : allRows;
    const today = clock.today;
    const todayDate = new Date(`${today}T00:00:00Z`);
    const weekStart = new Date(todayDate);
    weekStart.setUTCDate(
      weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7),
    );
    const dayKey = (date: Date) => date.toISOString().slice(0, 10);
    const statuses = new Map<string, number>();
    const sales = new Map<
      string,
      { userId: string; staffId: string | null; name: string; total: number }
    >();
    const countsByDay = new Map<string, number>();
    const candidates = rows.map((row) => {
      const metadata = this.metadata(row.note);
      // Missing legacy metadata is shown explicitly instead of fabricating a CRM status.
      const status =
        typeof metadata.candidateStatus === 'string' &&
        metadata.candidateStatus.trim()
          ? metadata.candidateStatus.trim()
          : 'Chưa cập nhật trạng thái';
      statuses.set(status, (statuses.get(status) ?? 0) + 1);
      countsByDay.set(
        row.created_day,
        (countsByDay.get(row.created_day) ?? 0) + 1,
      );
      let assignedSale: {
        userId: string;
        staffId: string | null;
        name: string;
      } | null = null;
      if (row.sale_user_id && row.sale_staff_id && row.sale_name) {
        const sale = sales.get(row.sale_user_id) ?? {
          userId: row.sale_user_id,
          staffId: row.sale_staff_id,
          name: row.sale_name,
          total: 0,
        };
        sale.total++;
        sales.set(sale.userId, sale);
        assignedSale = {
          userId: sale.userId,
          staffId: sale.staffId,
          name: sale.name,
        };
      } else if (this.isSystemLead(row)) {
        const sale = sales.get(SYSTEM_SALE_ID) ?? {
          userId: SYSTEM_SALE_ID,
          staffId: null,
          name: SYSTEM_SALE_NAME,
          total: 0,
        };
        sale.total++;
        sales.set(SYSTEM_SALE_ID, sale);
        assignedSale = {
          userId: SYSTEM_SALE_ID,
          staffId: null,
          name: SYSTEM_SALE_NAME,
        };
      }
      return {
        id: row.id,
        name: row.name,
        createdAt: new Date(row.created_at).toISOString(),
        status,
        source: typeof metadata.source === 'string' ? metadata.source : null,
        sale: assignedSale,
      };
    });
    const period = (kind: 'day' | 'week' | 'month', count: number) => {
      const starts = Array.from({ length: count }, (_, index) => {
        const date = new Date(kind === 'week' ? weekStart : todayDate);
        if (kind === 'month') {
          date.setUTCDate(1);
          date.setUTCMonth(date.getUTCMonth() - (count - 1 - index));
        } else
          date.setUTCDate(
            date.getUTCDate() - (count - 1 - index) * (kind === 'week' ? 7 : 1),
          );
        return dayKey(date);
      });
      return {
        label:
          kind === 'day'
            ? 'Theo ngày'
            : kind === 'week'
              ? 'Theo tuần'
              : 'Theo tháng',
        dataKey: kind,
        data: starts.map((start, index) => ({
          label:
            kind === 'month'
              ? start.slice(0, 7)
              : `${start.slice(8, 10)}/${start.slice(5, 7)}`,
          leads: [...countsByDay].reduce(
            (sum, [day, count]) =>
              day >= start &&
              day < (starts[index + 1] ?? `${today}~`) &&
              day <= today
                ? sum + count
                : sum,
            0,
          ),
        })),
      };
    };
    return {
      date: today,
      scope: {
        saleUserId,
        branchId: query.branchId ?? null,
        ownership: 'assignedSaleUserId',
      },
      summary: {
        totalLeads: rows.length,
        leadsWithoutSale: rows.filter((row) => !row.sale_user_id).length,
        newLeadsToday: countsByDay.get(today) ?? 0,
        newLeadsThisWeek: rows.filter(
          (row) =>
            row.created_day >= dayKey(weekStart) && row.created_day <= today,
        ).length,
      },
      leadChartPeriods: [
        period('day', 7),
        period('week', 4),
        period('month', 6),
      ],
      leadStatusData: [...statuses].map(([name, count]) => ({
        name,
        count,
        value: Math.round((count / rows.length) * 1000) / 10,
      })),
      sales: [...sales.values()].sort((a, b) => b.total - a.total),
      branches: branches.map((branch) => ({
        branchId: branch.id,
        code: branch.code,
        name: branch.name,
        total: Number(branch.total),
      })),
      leads: {
        page: query.page,
        size: query.size,
        total: rows.length,
        items: candidates.slice(
          (query.page - 1) * query.size,
          query.page * query.size,
        ),
      },
    };
  }

  private isSystemLead(row: LeadRow): boolean {
    return (
      !row.sale_user_id &&
      this.metadata(row.note).source === PUBLIC_REGISTRATION_SOURCE
    );
  }

  private metadata(note: string | null): Record<string, unknown> {
    if (!note) return {};
    try {
      const result: unknown = JSON.parse(note);
      return result && typeof result === 'object' && !Array.isArray(result)
        ? (result as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
}

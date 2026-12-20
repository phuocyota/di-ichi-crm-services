import { ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { CrmDashboardService } from './crm-dashboard.service';

const userId = '11111111-1111-4111-8111-111111111111';
const otherId = '22222222-2222-4222-8222-222222222222';
const query = { page: 1, size: 1 };
const candidate = (id: string, day: string, note: string | null = null) => ({
  id,
  name: id,
  created_at: `${day}T10:00:00Z`,
  created_day: day,
  note,
  sale_user_id: userId,
  sale_staff_id: 'staff-1',
  sale_name: 'Sale A',
});
function setup(
  rows: Array<
    Omit<
      ReturnType<typeof candidate>,
      'sale_user_id' | 'sale_staff_id' | 'sale_name'
    > & {
      sale_user_id: string | null;
      sale_staff_id: string | null;
      sale_name: string | null;
    }
  > = [],
) {
  const databaseQuery = jest
    .fn<Promise<unknown>, [string, unknown[]?]>()
    .mockResolvedValueOnce([{ today: '2026-10-28' }])
    .mockResolvedValueOnce(rows);
  return {
    databaseQuery,
    service: new CrmDashboardService({
      query: databaseQuery,
    } as unknown as DataSource),
  };
}

describe('CRM dashboard ownership and aggregation', () => {
  it('keeps admin-created candidates without Sale in the admin total and returns a null Sale', async () => {
    const row = {
      ...candidate('admin-created', '2026-10-28'),
      sale_user_id: null,
      sale_staff_id: null,
      sale_name: null,
    };
    const { service } = setup([row]);
    const result = await service.getDashboard(query, {
      userId,
      userType: UserType.ADMIN,
    });
    expect(result.summary.totalLeads).toBe(1);
    expect(result.summary.leadsWithoutSale).toBe(1);
    expect(result.leads.items[0].sale).toBeNull();
    expect(result.sales).toEqual([]);
    expect(result.scope.ownership).toBe('assignedSaleUserId');
  });
  it('rejects another Sale before reading the database', async () => {
    const { service, databaseQuery } = setup();
    await expect(
      service.getDashboard(
        { ...query, saleUserId: otherId },
        { userId, userType: UserType.KINH_DOANH },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(databaseQuery).not.toHaveBeenCalled();
  });

  it('scopes staff to their own portfolio and paginates only the list, not totals', async () => {
    const { service, databaseQuery } = setup([
      candidate('today', '2026-10-28', '{"candidateStatus":"Đã tư vấn"}'),
      candidate('monday', '2026-10-26', 'legacy plain text'),
      candidate('sunday', '2026-10-25', '[]'),
    ]);
    const result = await service.getDashboard(query, {
      userId,
      userType: UserType.KINH_DOANH,
    });
    expect(databaseQuery.mock.calls[1][1]).toEqual([userId, null, null]);
    expect(result.summary).toEqual({
      leadsWithoutSale: 0,
      totalLeads: 3,
      newLeadsToday: 1,
      newLeadsThisWeek: 2,
    });
    expect(result.leads.total).toBe(3);
    expect(result.leads.items).toHaveLength(1);
    expect(result.leads.items[0].sale?.name).toBe('Sale A');
    expect(result.leadStatusData).toEqual(
      expect.arrayContaining([
        { name: 'Chưa cập nhật trạng thái', count: 2, value: 66.7 },
      ]),
    );
    expect(result.leadChartPeriods[1].data.at(-1)?.leads).toBe(2);
    expect(result.leadChartPeriods[2].data.at(-1)?.leads).toBe(3);
    expect(result.leadChartPeriods[0].data.at(-1)?.leads).toBe(1);
  });

  it('allows admin to filter a Sale and branch', async () => {
    const { service, databaseQuery } = setup();
    await service.getDashboard(
      { ...query, saleUserId: otherId, branchId: 'branch-1' },
      { userId, userType: UserType.ADMIN },
    );
    expect(databaseQuery.mock.calls[1][1]).toEqual([otherId, 'branch-1', null]);
  });

  it('returns actual empty counts and zero-filled charts without invented statuses', async () => {
    const { service, databaseQuery } = setup();
    const result = await service.getDashboard(query, {
      userId,
      userType: UserType.ADMIN,
    });
    expect(databaseQuery.mock.calls[1][1]).toEqual([null, null, null]);
    expect(result.summary.totalLeads).toBe(0);
    expect(result.leadStatusData).toEqual([]);
    expect(result.sales).toEqual([]);
    expect(
      result.leadChartPeriods.every((period) =>
        period.data.every((point) => point.leads === 0),
      ),
    ).toBe(true);
    expect(result.branches).toEqual([]);
    expect(databaseQuery).toHaveBeenCalledTimes(2);
  });

  it('aggregates super admin dashboard by branch, independent of the branch filter', async () => {
    const { service, databaseQuery } = setup();
    databaseQuery.mockResolvedValueOnce([
      { id: 'branch-1', code: 'BR-DL', name: 'Đà Lạt', total: 2 },
      { id: 'branch-2', code: 'BR-VT', name: 'Vũng Tàu', total: 0 },
    ]);
    const result = await service.getDashboard(
      { ...query, branchId: 'branch-1' },
      { userId, userType: UserType.SUPER_ADMIN },
    );
    expect(databaseQuery.mock.calls[1][1]).toEqual([null, 'branch-1', null]);
    expect(databaseQuery.mock.calls[2][0]).toContain('FROM branch');
    expect(databaseQuery.mock.calls[2][1]).toEqual([null, 'DEMO-%']);
    expect(result.branches).toEqual([
      { branchId: 'branch-1', code: 'BR-DL', name: 'Đà Lạt', total: 2 },
      { branchId: 'branch-2', code: 'BR-VT', name: 'Vũng Tàu', total: 0 },
    ]);
  });

  it('shows self-registered Website leads as the "Hệ thống" Sale and filters them', async () => {
    const website = {
      ...candidate('web', '2026-10-28', '{"source":"Website"}'),
      sale_user_id: null,
      sale_staff_id: null,
      sale_name: null,
    };
    const manual = {
      ...candidate('manual', '2026-10-28'),
      sale_user_id: null,
      sale_staff_id: null,
      sale_name: null,
    };
    const all = setup([website, manual, candidate('sale', '2026-10-27')]);
    const result = await all.service.getDashboard(
      { page: 1, size: 10 },
      { userId, userType: UserType.ADMIN },
    );
    expect(result.sales).toHaveLength(2);
    expect(result.sales).toEqual(
      expect.arrayContaining([
        { userId, staffId: 'staff-1', name: 'Sale A', total: 1 },
        { userId: 'system', staffId: null, name: 'Hệ thống', total: 1 },
      ]),
    );
    expect(
      result.leads.items.find((item) => item.id === 'web')?.sale?.name,
    ).toBe('Hệ thống');
    expect(
      result.leads.items.find((item) => item.id === 'manual')?.sale,
    ).toBeNull();

    const system = setup([website, manual]);
    const filtered = await system.service.getDashboard(
      { ...query, saleUserId: 'system' },
      { userId, userType: UserType.ADMIN },
    );
    expect(system.databaseQuery.mock.calls[1][1]?.[0]).toBeNull();
    expect(filtered.summary.totalLeads).toBe(1);
  });

  it('excludes demo branches from the super admin all-branch totals', async () => {
    const { service, databaseQuery } = setup();
    databaseQuery.mockResolvedValueOnce([]);
    await service.getDashboard(query, {
      userId,
      userType: UserType.SUPER_ADMIN,
    });
    expect(databaseQuery.mock.calls[1][1]).toEqual([null, null, 'DEMO-%']);
  });
});

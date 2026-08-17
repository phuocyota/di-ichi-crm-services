import { ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { DashboardService } from './dashboard.service';

describe('DashboardService overview', () => {
  const userId = randomUUID();
  const branchId = randomUUID();
  const query = {
    branchId,
    date: '2026-08-17',
    timezone: 'Asia/Bangkok',
    chartMonths: 6,
    listLimit: 3,
  };

  it('returns branch overview using candidate data', async () => {
    const databaseQuery = jest
      .fn()
      .mockResolvedValueOnce([{ branch_id: branchId }])
      .mockResolvedValueOnce([{ id: branchId }])
      .mockResolvedValueOnce([
        {
          id: randomUUID(),
          name: 'Nguyễn Minh Anh',
          note: JSON.stringify({
            callCount: 2,
            candidateStatus: 'Mới',
            source: 'Facebook Ads',
            nextAction: 'Gọi tư vấn',
          }),
          created_at: '2026-08-17T06:13:05.595Z',
          created_month: '2026-08',
          created_today: true,
          updated_today: true,
        },
        {
          id: randomUUID(),
          name: 'Ứng viên chưa gọi',
          note: null,
          created_at: '2026-07-01T00:00:00.000Z',
          created_month: '2026-07',
          created_today: false,
          updated_today: false,
        },
      ])
      .mockResolvedValueOnce([{ total: '1', placement_test_count: '1' }])
      .mockResolvedValueOnce([
        {
          id: randomUUID(),
          candidate_id: randomUUID(),
          customer: 'Nguyễn Minh Anh',
          phone: '0901234567',
          scheduled_at: '2026-08-17T02:30:00.000Z',
          type: 'placement_test',
          room: 'Room 3',
          status: 'confirmed',
        },
      ]);
    const service = new DashboardService({
      query: databaseQuery,
    } as unknown as DataSource);

    const result = await service.getOverview(query, {
      userId,
      userType: UserType.KINH_DOANH,
    });

    expect(result.summary).toEqual({
      calledCandidates: { value: 1, todayIncrease: 1 },
      newCandidates: { value: 2, todayIncrease: 1 },
      todayAppointments: { value: 1, placementTestCount: 1 },
      pendingTasks: { value: 0, overdueCount: 0 },
    });
    expect(result.calledCandidatesChart).toEqual([
      { month: 'T3', value: 0 },
      { month: 'T4', value: 0 },
      { month: 'T5', value: 0 },
      { month: 'T6', value: 0 },
      { month: 'T7', value: 0 },
      { month: 'T8', value: 1 },
    ]);
    expect(result.newCandidates[0]).toMatchObject({
      name: 'Nguyễn Minh Anh',
      source: 'Facebook Ads',
      status: 'Mới',
      nextAction: 'Gọi tư vấn',
    });
    expect(result.todayAppointments[0]).toMatchObject({
      customer: 'Nguyễn Minh Anh',
      type: 'Test đầu vào',
      room: 'Room 3',
      status: 'Đã xác nhận',
    });
  });

  it('rejects an employee requesting another branch', async () => {
    const databaseQuery = jest
      .fn()
      .mockResolvedValueOnce([{ branch_id: randomUUID() }]);
    const service = new DashboardService({
      query: databaseQuery,
    } as unknown as DataSource);

    await expect(
      service.getOverview(query, {
        userId,
        userType: UserType.KINH_DOANH,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(databaseQuery).toHaveBeenCalledTimes(1);
  });

  it('allows admin to request an active branch', async () => {
    const databaseQuery = jest
      .fn()
      .mockResolvedValueOnce([{ id: branchId }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ total: '0', placement_test_count: '0' }])
      .mockResolvedValueOnce([]);
    const service = new DashboardService({
      query: databaseQuery,
    } as unknown as DataSource);

    const result = await service.getOverview(query, {
      userId,
      userType: UserType.ADMIN,
    });

    expect(result.summary.newCandidates.value).toBe(0);
    expect(databaseQuery).toHaveBeenCalledTimes(4);
  });
});

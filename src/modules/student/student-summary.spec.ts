import { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { StudentService } from './student.service';

function setup() {
  const query = jest
    .fn<Promise<unknown>, [string, unknown[]?]>()
    .mockResolvedValueOnce([{ total_students: '3', active_students: '3' }])
    .mockResolvedValue([]);
  const service = new StudentService(
    {} as never,
    {} as never,
    { query } as unknown as DataSource,
    {} as never,
  );
  return { query, service };
}

describe('StudentService.getSummary demo branches', () => {
  it('excludes demo branches from every super admin aggregate', async () => {
    const { query, service } = setup();
    const result = await service.getSummary({
      userId: 'u',
      userType: UserType.SUPER_ADMIN,
    });
    expect(query).toHaveBeenCalledTimes(4);
    for (const [sql, params] of query.mock.calls) {
      expect(sql).toContain('$1::text');
      expect(params).toEqual(['DEMO-%']);
    }
    expect(result.statistics.totalStudents).toBe(3);
  });

  it('keeps every branch for branch-scoped accounts', async () => {
    const { query, service } = setup();
    await service.getSummary({ userId: 'u', userType: UserType.ADMIN });
    for (const [, params] of query.mock.calls) expect(params).toEqual([null]);
  });
});

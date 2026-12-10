import { QueryFailedError } from 'typeorm';
import { duplicateKeyConflict, duplicateKeyInfo } from './duplicate-key';

const pgError = (driver: Record<string, unknown>) =>
  new QueryFailedError('INSERT', [], Object.assign(new Error('dup'), driver));

describe('duplicateKeyInfo / duplicateKeyConflict', () => {
  it('nêu rõ mã nhân viên bị trùng ở chi nhánh khác', () => {
    const info = duplicateKeyInfo(
      pgError({
        code: '23505',
        table: 'staff',
        constraint: 'UQ_staff_code',
        detail: 'Key (code)=(GVVT01) already exists.',
      }),
    );
    expect(info).toEqual({
      table: 'staff',
      column: 'code',
      value: 'GVVT01',
      constraint: 'UQ_staff_code',
    });
    expect(duplicateKeyConflict(info!).message).toBe(
      'Mã nhân viên "GVVT01" đã được sử dụng trên toàn hệ thống (có thể ở chi nhánh khác hoặc thuộc nhân sự đã nghỉ việc).',
    );
  });

  it('nhận ra email trùng ở bảng staff hoặc user, kể cả index lower()', () => {
    for (const [table, detail] of [
      ['staff', 'Key (email)=(a@b.vn) already exists.'],
      ['user', 'Key (lower((email)::text))=(a@b.vn) already exists.'],
    ]) {
      const info = duplicateKeyInfo(pgError({ code: '23505', table, detail }));
      expect(info?.column).toBe('email');
      expect(duplicateKeyConflict(info!).message).toMatch(
        /^Email "a@b.vn" đã được sử dụng/,
      );
    }
  });

  it('nhận ra CCCD trùng', () => {
    const info = duplicateKeyInfo(
      pgError({
        code: '23505',
        table: 'staff',
        detail: 'Key (citizen_id)=(0123) already exists.',
      }),
    );
    expect(duplicateKeyConflict(info!).message).toMatch(/^Số CCCD "0123"/);
  });

  it('giữ câu chung khi không đọc được cột', () => {
    const info = duplicateKeyInfo(
      pgError({ code: '23505', table: 'user_role' }),
    );
    expect(duplicateKeyConflict(info!).message).toBe(
      'Mã nhân viên hoặc email đã tồn tại.',
    );
  });

  it('nhận diện cột qua tên ràng buộc khi RLS ẩn detail', () => {
    const userEmail = duplicateKeyInfo(
      pgError({
        code: '23505',
        table: 'user',
        constraint: 'UQ_e12875dfb3b1d92d7d7c5377e22',
      }),
    );
    expect(userEmail?.column).toBe('email');
    expect(duplicateKeyConflict(userEmail!).message).toMatch(
      /^Email đã được sử dụng/,
    );
    expect(
      duplicateKeyInfo(
        pgError({
          code: '23505',
          table: 'staff',
          constraint: 'UQ_fbad5f39403ad70365bede283bc',
        }),
      )?.column,
    ).toBe('code');
    expect(
      duplicateKeyInfo(
        pgError({
          code: '23505',
          table: 'staff',
          constraint: 'uq_staff_email_active',
        }),
      )?.column,
    ).toBe('email');
  });

  it('bỏ qua lỗi không phải 23505', () => {
    expect(duplicateKeyInfo(pgError({ code: '23503' }))).toBeUndefined();
    expect(duplicateKeyInfo(new Error('x'))).toBeUndefined();
  });
});

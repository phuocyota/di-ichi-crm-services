import { ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { QueryFailedError } from 'typeorm';

const FALLBACK = 'Mã nhân viên hoặc email đã tồn tại.';
/** Ràng buộc unique là toàn hệ thống, còn RLS chỉ cho thấy chi nhánh hiện tại: nêu rõ để người dùng biết vì sao không tìm thấy. */
const HINT =
  'trên toàn hệ thống (có thể ở chi nhánh khác hoặc thuộc nhân sự đã nghỉ việc)';

/**
 * Bảng có RLS thì Postgres ẩn `detail` (giá trị khóa) của lỗi unique, nên nhận diện cột qua tên ràng buộc:
 * index đặt tên tay, hoặc tên TypeORM sinh = 'UQ_' + sha1('<bảng>_<cột>')[0..27].
 */
const NAMED_CONSTRAINTS: Record<string, string> = {
  uq_user_email_normalized: 'email',
  uq_staff_email_active: 'email',
};
const UNIQUE_COLUMNS: Record<string, string[]> = {
  staff: ['code', 'email', 'citizen_id'],
  user: ['email', 'staff_id', 'student_id'],
};
const typeormUniqueName = (table: string, column: string) =>
  'UQ_' +
  createHash('sha1').update(`${table}_${column}`).digest('hex').slice(0, 27);

function columnOfConstraint(table?: string, constraint?: string) {
  if (!constraint) return undefined;
  if (NAMED_CONSTRAINTS[constraint]) return NAMED_CONSTRAINTS[constraint];
  return (table ? UNIQUE_COLUMNS[table] : undefined)?.find(
    (column) => typeormUniqueName(table!, column) === constraint,
  );
}

export interface DuplicateKeyInfo {
  table?: string;
  column?: string;
  value?: string;
  constraint?: string;
}

/** Đọc lỗi Postgres 23505; trả undefined nếu không phải vi phạm unique. */
export function duplicateKeyInfo(error: unknown): DuplicateKeyInfo | undefined {
  if (!(error instanceof QueryFailedError)) return undefined;
  const driver = error.driverError as {
    code?: string;
    table?: string;
    constraint?: string;
    detail?: string;
  };
  if (driver?.code !== '23505') return undefined;
  // detail dạng: Key (code)=(GVVT01) already exists. / Key (lower((email)::text))=(a@b.c) already exists.
  const match = /^Key \((.+?)\)=\((.*)\) already exists/.exec(
    driver.detail ?? '',
  );
  const column = match?.[1]
    ?.replace(/^lower\(\(?|\)?(::\w+)?\)$/g, '')
    .replace(/[()]/g, '')
    .replace(/::\w+$/, '');
  return {
    table: driver.table,
    column: column || columnOfConstraint(driver.table, driver.constraint),
    value: match?.[2],
    constraint: driver.constraint,
  };
}

/** Thông báo 409 cụ thể theo cột bị trùng; không đoán được thì giữ câu chung cũ. */
export function duplicateKeyConflict(
  info: DuplicateKeyInfo,
): ConflictException {
  const value = info.value ? ` "${info.value}"` : '';
  if (info.table === 'staff' && info.column === 'code')
    return new ConflictException(
      `Mã nhân viên${value} đã được sử dụng ${HINT}.`,
    );
  if (
    (info.table === 'staff' || info.table === 'user') &&
    info.column === 'email'
  )
    return new ConflictException(`Email${value} đã được sử dụng ${HINT}.`);
  if (info.table === 'staff' && info.column === 'citizen_id')
    return new ConflictException(`Số CCCD${value} đã được sử dụng ${HINT}.`);
  return new ConflictException(FALLBACK);
}

import { ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

const FALLBACK = 'Mã nhân viên hoặc email đã tồn tại.';
/** Ràng buộc unique là toàn hệ thống, còn RLS chỉ cho thấy chi nhánh hiện tại: nêu rõ để người dùng biết vì sao không tìm thấy. */
const HINT =
  'trên toàn hệ thống (có thể ở chi nhánh khác hoặc thuộc nhân sự đã nghỉ việc)';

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
    column,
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

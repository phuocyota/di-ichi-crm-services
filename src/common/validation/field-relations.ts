import { BadRequestException } from '@nestjs/common';
type Payload = Record<string, unknown>;
export function orderedFields(
  data: Payload,
  existing: Payload,
  start: string,
  end: string,
  dateTime = false,
) {
  const a = data[start] ?? existing[start],
    b = data[end] ?? existing[end];
  if (typeof a !== 'string' && typeof a !== 'number' && !(a instanceof Date))
    return;
  if (typeof b !== 'string' && typeof b !== 'number' && !(b instanceof Date))
    return;
  if (
    a &&
    b &&
    (dateTime
      ? new Date(String(a)).getTime() >= new Date(String(b)).getTime()
      : String(a) >= String(b))
  )
    throw new BadRequestException(`${start} phải nhỏ hơn ${end}`);
}

import type { Response } from 'express';

/** Trả ảnh chấm công dạng nhị phân (không qua envelope `{ success, data }`), chỉ cache riêng tư. */
export function sendAttendancePhoto(
  res: Response,
  photo: { mimeType: string; buffer: Buffer },
) {
  res.setHeader('Content-Type', photo.mimeType);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(photo.buffer);
}

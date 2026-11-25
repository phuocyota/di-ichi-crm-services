export type ImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

/**
 * Nhận diện ảnh theo magic bytes (không tin `mimetype` hay phần mở rộng do client gửi).
 * Trả về null nếu không phải JPEG, PNG hoặc WebP.
 */
export function detectImageMime(buffer: Buffer): ImageMime | null {
  if (buffer.length >= 3 && buffer.subarray(0, 3).toString('hex') === 'ffd8ff')
    return 'image/jpeg';
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
  )
    return 'image/png';
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('latin1') === 'RIFF' &&
    buffer.subarray(8, 12).toString('latin1') === 'WEBP'
  )
    return 'image/webp';
  return null;
}

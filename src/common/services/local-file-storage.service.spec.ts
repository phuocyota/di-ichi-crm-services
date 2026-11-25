import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { detectImageMime } from 'src/common/utils/image-signature';
import { LocalFileStorageService } from './local-file-storage.service';

describe('LocalFileStorageService', () => {
  let dir: string;
  const storage = new LocalFileStorageService();
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'local-file-storage-'));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it('ghi, đọc và xóa tệp theo khóa UUID', async () => {
    const key = await storage.write(join(dir, 'nested'), Buffer.from('abc'));
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect((await storage.read(join(dir, 'nested'), key)).toString()).toBe(
      'abc',
    );
    await storage.remove(join(dir, 'nested'), key);
    expect(await readdir(join(dir, 'nested'))).toEqual([]);
    // Xóa lần hai không lỗi.
    await storage.remove(join(dir, 'nested'), key);
  });

  it('từ chối khóa không phải UUID và tệp đã mất', async () => {
    await expect(storage.read(dir, '../etc/passwd')).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      storage.read(dir, '00000000-0000-4000-8000-000000000000'),
    ).rejects.toMatchObject({ status: 404 });
    await expect(storage.remove(dir, '../x')).resolves.toBeUndefined();
  });
});

describe('detectImageMime', () => {
  it('nhận diện JPEG, PNG, WebP theo magic bytes', () => {
    expect(detectImageMime(Buffer.from('ffd8ffe000104a46', 'hex'))).toBe(
      'image/jpeg',
    );
    expect(detectImageMime(Buffer.from('89504e470d0a1a0a0000', 'hex'))).toBe(
      'image/png',
    );
    expect(
      detectImageMime(
        Buffer.concat([
          Buffer.from('RIFF'),
          Buffer.alloc(4),
          Buffer.from('WEBPVP8 '),
        ]),
      ),
    ).toBe('image/webp');
  });

  it('từ chối nội dung khác dù đặt tên ảnh', () => {
    expect(detectImageMime(Buffer.from('<html><script>'))).toBeNull();
    expect(detectImageMime(Buffer.from('%PDF-1.7'))).toBeNull();
    expect(detectImageMime(Buffer.alloc(0))).toBeNull();
  });
});

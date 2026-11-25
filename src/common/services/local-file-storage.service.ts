import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BaseService } from 'src/common/sql/base.service';

const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Lưu tệp nhị phân trên đĩa cục bộ của máy chủ (dùng chung giữa các PM2 worker cùng máy).
 * Không chứa nghiệp vụ: nơi gọi tự quyết định thư mục, kiểm tra định dạng và lưu metadata.
 * Khóa tệp luôn là UUID do service sinh ra nên không thể trỏ ra ngoài thư mục.
 */
@Injectable()
export class LocalFileStorageService extends BaseService {
  /** Ghi tệp mới (không ghi đè) và trả về khóa UUID. */
  async write(directory: string, buffer: Buffer): Promise<string> {
    const key = randomUUID();
    const dir = resolve(directory);
    await mkdir(dir, { recursive: true });
    await writeFile(resolve(dir, key), buffer, { flag: 'wx' });
    return key;
  }

  /** Đọc tệp theo khóa; khóa sai định dạng hoặc tệp không còn thì báo 404. */
  async read(directory: string, key: string): Promise<Buffer> {
    if (!KEY.test(key)) throw new NotFoundException('Không tìm thấy tệp');
    try {
      return await readFile(resolve(directory, key));
    } catch {
      throw new NotFoundException('Tệp không còn trên máy chủ');
    }
  }

  /** Xóa tệp; bỏ qua khi khóa không hợp lệ hoặc tệp đã không còn. */
  async remove(directory: string, key: string): Promise<void> {
    if (!KEY.test(key)) return;
    try {
      await unlink(resolve(directory, key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource, In, IsNull } from 'typeorm';
import { ClassEntity } from '../class/class.entity';
import { PortalService } from '../portal/portal.service';
import {
  LibraryLessonDto,
  LibraryLinkDto,
  LibraryQueryDto,
} from './lesson-library.dto';
import {
  LibraryAssetEntity,
  LibraryLessonEntity,
} from './lesson-library.entity';

export interface LibraryUpload {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}
const formats: Record<string, [string, string]> = {
  '.pdf': ['pdf', 'application/pdf'],
  '.doc': ['word', 'application/msword'],
  '.docx': [
    'word',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  '.ppt': ['powerpoint', 'application/vnd.ms-powerpoint'],
  '.pptx': [
    'powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ],
  '.mp4': ['video', 'video/mp4'],
  '.webm': ['video', 'video/webm'],
  '.mov': ['video', 'video/quicktime'],
};

@Injectable()
export class LessonLibraryService extends BaseService {
  constructor(
    private readonly db: DataSource,
    private readonly portal: PortalService,
  ) {
    super();
  }
  private branch(u: JwtPayload) {
    if (!u.branchId)
      throw new ForbiddenException('Tài khoản chưa có chi nhánh');
    return u.branchId;
  }
  private admin(u: JwtPayload) {
    if (!isAdministrator(u.userType))
      throw new ForbiddenException('Chỉ quản trị được quản lý thư viện');
    return this.branch(u);
  }
  private directory() {
    return resolve(
      process.env.LIBRARY_UPLOAD_DIR || './private-uploads/library',
    );
  }
  async options(u: JwtPayload) {
    this.branch(u);
    const classes = isAdministrator(u.userType)
      ? await this.db.getRepository(ClassEntity).find({
          where: { scopeBranchId: u.branchId, deletedAt: IsNull() },
          order: { name: 'ASC' },
        })
      : (await this.portal.context(u)).classes;
    return {
      canManage: isAdministrator(u.userType),
      classes: classes.map((c) => ({ id: c.id, name: c.name })),
    };
  }
  async list(u: JwtPayload, query: LibraryQueryDto) {
    const qb = this.db
      .getRepository(LibraryLessonEntity)
      .createQueryBuilder('l')
      .where('l.scopeBranchId = :branch', { branch: this.branch(u) });
    if (!isAdministrator(u.userType)) {
      const ctx = await this.portal.context(u);
      if (!ctx.classIds.length)
        return { items: [], total: 0, page: query.page, size: query.size };
      qb.andWhere('l.status = :published', { published: 'published' })
        .andWhere(':audience = ANY(l.audiences)', { audience: u.userType })
        .andWhere('l.classIds && CAST(:classes AS uuid[])', {
          classes: ctx.classIds,
        });
    }
    if (query.status)
      qb.andWhere('l.status = :status', { status: query.status });
    if (query.subject)
      qb.andWhere('l.subject = :subject', { subject: query.subject });
    if (query.grade) qb.andWhere('l.grade = :grade', { grade: query.grade });
    if (query.search?.trim())
      qb.andWhere(
        '(l.title ILIKE :term OR l.description ILIKE :term OR l.topic ILIKE :term)',
        { term: `%${query.search.trim().replace(/[\\%_]/g, '\\$&')}%` },
      );
    const [items, total] = await qb
      .orderBy('l.createdAt', 'DESC')
      .addOrderBy('l.id', 'DESC')
      .skip((query.page - 1) * query.size)
      .take(query.size)
      .getManyAndCount();
    if (items.length) {
      const assets = await this.db
        .getRepository(LibraryAssetEntity)
        .findBy({ lessonId: In(items.map((l) => l.id)) });
      for (const item of items)
        item.assets = assets.filter((a) => a.lessonId === item.id);
    }
    return { items, total, page: query.page, size: query.size };
  }
  async get(u: JwtPayload, id: string) {
    const lesson = await this.db.getRepository(LibraryLessonEntity).findOne({
      where: { id, scopeBranchId: this.branch(u) },
      relations: { assets: true },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài giảng');
    if (!isAdministrator(u.userType)) {
      const ctx = await this.portal.context(u);
      if (
        lesson.status !== 'published' ||
        !lesson.audiences.includes(u.userType) ||
        !lesson.classIds.some((id) => ctx.classIds.includes(id))
      )
        throw new ForbiddenException(
          'Bạn chưa được cấp quyền xem bài giảng này',
        );
    }
    return lesson;
  }
  async save(u: JwtPayload, dto: LibraryLessonDto, id?: string) {
    const branch = this.admin(u);
    const existing = id ? await this.get(u, id) : null;
    if (!dto.title.trim())
      throw new BadRequestException('Tên bài giảng là bắt buộc');
    if (
      dto.status === 'published' &&
      (!dto.classIds.length || !dto.audiences.length)
    )
      throw new BadRequestException('Chọn lớp và đối tượng trước khi xuất bản');
    if (dto.classIds.length) {
      const n = await this.db.getRepository(ClassEntity).countBy({
        id: In(dto.classIds),
        scopeBranchId: branch,
        deletedAt: IsNull(),
      });
      if (n !== dto.classIds.length)
        throw new BadRequestException(
          'Lớp không tồn tại hoặc thuộc chi nhánh khác',
        );
    }
    const repo = this.db.getRepository(LibraryLessonEntity);
    await repo
      .save(
        repo.create({
          ...(existing ? { id: existing.id } : { createdBy: u.userId }),
          scopeBranchId: branch,
          title: dto.title.trim(),
          description: dto.description?.trim() || '',
          subject: dto.subject?.trim() || '',
          grade: dto.grade?.trim() || '',
          topic: dto.topic?.trim() || '',
          status: dto.status,
          classIds: dto.classIds,
          audiences: dto.audiences,
          updatedBy: u.userId,
        }),
      )
      .then((l) => {
        id = l.id;
      });
    return this.get(u, id!);
  }
  async remove(u: JwtPayload, id: string) {
    this.admin(u);
    await this.get(u, id);
    // Keep private bytes for backup/retention; removing metadata revokes all access.
    await this.db
      .getRepository(LibraryLessonEntity)
      .delete({ id, scopeBranchId: u.branchId });
    return { deleted: true };
  }
  async link(u: JwtPayload, id: string, dto: LibraryLinkDto) {
    this.admin(u);
    await this.get(u, id);
    let url: URL;
    try {
      url = new URL(dto.url);
    } catch {
      throw new BadRequestException('Liên kết không hợp lệ');
    }
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      !dto.name.trim()
    )
      throw new BadRequestException('Nhập tên và liên kết HTTP/HTTPS hợp lệ');
    return this.db.getRepository(LibraryAssetEntity).save({
      lessonId: id,
      scopeBranchId: u.branchId,
      name: dto.name.trim(),
      kind: 'link',
      url: url.href,
      createdBy: u.userId,
    });
  }
  async upload(u: JwtPayload, id: string, file?: LibraryUpload) {
    this.admin(u);
    await this.get(u, id);
    if (!file || !file.size || file.size > 100 * 1024 * 1024)
      throw new BadRequestException('Chọn tệp từ 1 byte đến 100 MB');
    const format = formats[extname(file.originalname).toLowerCase()];
    if (!format)
      throw new BadRequestException(
        'Chỉ hỗ trợ PDF, Word, PowerPoint, MP4, WebM và MOV',
      );
    const [kind, mimeType] = format;
    // Reject renamed executables/HTML and mismatched document containers.
    const b = file.buffer;
    const valid =
      kind === 'pdf'
        ? b.subarray(0, 5).toString() === '%PDF-'
        : ['word', 'powerpoint'].includes(kind)
          ? file.originalname.toLowerCase().endsWith('x')
            ? b.subarray(0, 2).toString() === 'PK'
            : b.subarray(0, 8).toString('hex') === 'd0cf11e0a1b11ae1'
          : mimeType === 'video/webm'
            ? b.subarray(0, 4).toString('hex') === '1a45dfa3'
            : b.subarray(4, 8).toString() === 'ftyp';
    if (!valid)
      throw new BadRequestException('Nội dung tệp không khớp định dạng');
    const storageKey = randomUUID();
    await mkdir(this.directory(), { recursive: true });
    await writeFile(resolve(this.directory(), storageKey), b, { flag: 'wx' });
    try {
      const asset = await this.db.getRepository(LibraryAssetEntity).save({
        lessonId: id,
        scopeBranchId: u.branchId,
        name: file.originalname.replace(/[\r\n\\/]/g, '_').slice(0, 300),
        kind,
        mimeType,
        sizeBytes: file.size,
        storageKey,
        createdBy: u.userId,
      });
      return this.db
        .getRepository(LibraryAssetEntity)
        .findOneByOrFail({ id: asset.id });
    } catch (e) {
      await unlink(resolve(this.directory(), storageKey));
      throw e;
    }
  }
  async removeAsset(u: JwtPayload, id: string, assetId: string) {
    this.admin(u);
    await this.get(u, id);
    const result = await this.db
      .getRepository(LibraryAssetEntity)
      .delete({ id: assetId, lessonId: id, scopeBranchId: u.branchId });
    if (!result.affected) throw new NotFoundException();
    return { deleted: true };
  }
  async file(u: JwtPayload, id: string, assetId: string) {
    await this.get(u, id);
    const asset = await this.db
      .getRepository(LibraryAssetEntity)
      .createQueryBuilder('a')
      .addSelect('a.storageKey')
      .where(
        'a.id = :assetId AND a.lessonId = :id AND a.scopeBranchId = :branch',
        { assetId, id, branch: this.branch(u) },
      )
      .getOne();
    if (!asset?.storageKey || !/^[0-9a-f-]{36}$/.test(asset.storageKey))
      throw new NotFoundException('Không tìm thấy tệp');
    try {
      return {
        asset,
        buffer: await readFile(resolve(this.directory(), asset.storageKey)),
      };
    } catch {
      throw new NotFoundException('Tệp không còn trên máy chủ');
    }
  }
}

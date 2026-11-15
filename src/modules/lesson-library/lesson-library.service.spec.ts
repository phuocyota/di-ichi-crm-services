import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { PortalService } from '../portal/portal.service';
import {
  LibraryAssetEntity,
  LibraryLessonEntity,
} from './lesson-library.entity';
import { LessonLibraryService, LibraryUpload } from './lesson-library.service';

// Repository thật và tệp tạm riêng tư; không đọc cấu hình triển khai hoặc DB ngoài.
describe('LessonLibraryService teacher ownership', () => {
  let db: DataSource, service: LessonLibraryService, dir: string;
  const previousDir = process.env.LIBRARY_UPLOAD_DIR;
  const teacher: JwtPayload = {
    userId: randomUUID(),
    branchId: randomUUID(),
    userType: UserType.TEACHER,
  };
  const admin: JwtPayload = {
    ...teacher,
    userId: randomUUID(),
    userType: UserType.ADMIN,
  };
  const student: JwtPayload = {
    ...teacher,
    userId: randomUUID(),
    userType: UserType.STUDENT,
  };
  const other: JwtPayload = { ...teacher, userId: randomUUID() };
  const context = jest.fn();
  const draft = {
    title: 'PDF lesson',
    status: 'draft',
    classIds: [],
    audiences: ['STUDENT'],
  };
  const pdf = (
    originalname = 'lesson.pdf',
    content = '%PDF-1.7 bytes',
  ): LibraryUpload => ({
    originalname,
    buffer: Buffer.from(content),
    size: Buffer.byteLength(content),
    mimetype: 'application/pdf',
  });
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'library-unit-'));
    process.env.LIBRARY_UPLOAD_DIR = dir;
    const memory = newDb();
    memory.public.registerFunction({
      name: 'current_database',
      implementation: () => 'library_test',
    });
    memory.public.registerFunction({
      name: 'version',
      implementation: () => 'PostgreSQL 16',
    });
    memory.public.registerFunction({
      name: 'uuid_generate_v4',
      returns: DataType.uuid,
      impure: true,
      implementation: randomUUID,
    });
    memory.public.registerFunction({
      name: 'quote_ident',
      args: [DataType.text],
      returns: DataType.text,
      implementation: (v: string) => v,
    });
    memory.public.registerFunction({
      name: 'obj_description',
      args: [DataType.regclass, DataType.text],
      returns: DataType.text,
      implementation: () => null,
    });
    db = memory.adapters.createTypeormDataSource({
      type: 'postgres',
      entities: [LibraryLessonEntity, LibraryAssetEntity],
      synchronize: true,
    }) as DataSource;
    await db.initialize();
    service = new LessonLibraryService(db, {
      context,
    } as unknown as PortalService);
  });
  beforeEach(() => {
    context.mockReset();
    context.mockResolvedValue({ classIds: [], classes: [] });
  });
  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
    await rm(dir, { recursive: true, force: true });
    if (previousDir === undefined) delete process.env.LIBRARY_UPLOAD_DIR;
    else process.env.LIBRARY_UPLOAD_DIR = previousDir;
  });
  it('creates an owned draft without any assigned classes and preserves ownership on admin edit', async () => {
    const lesson = await service.save(teacher, draft);
    expect(lesson).toMatchObject({ createdBy: teacher.userId, canEdit: true });
    const edited = await service.save(
      admin,
      { ...draft, title: 'Edited' },
      lesson.id,
    );
    expect(edited).toMatchObject({
      title: 'Edited',
      createdBy: teacher.userId,
      updatedBy: admin.userId,
    });
    expect(await service.get(teacher, lesson.id)).toMatchObject({
      canEdit: true,
    });
    await expect(service.get(other, lesson.id)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.get(student, lesson.id)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
  it('rejects all writes to another owner and keeps links admin-only', async () => {
    const lesson = await service.save(admin, draft);
    for (const work of [
      () => service.save(teacher, draft, lesson.id),
      () => service.remove(teacher, lesson.id),
      () => service.upload(teacher, lesson.id, pdf()),
      () => service.removeAsset(teacher, lesson.id, randomUUID()),
      () =>
        service.link(teacher, lesson.id, {
          name: 'Link',
          url: 'https://example.org',
        }),
    ])
      await expect(work()).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rejects invalid formats and excessive sizes before writing bytes', async () => {
    const lesson = await service.save(teacher, draft);
    const before = await readdir(dir);
    for (const file of [
      pdf('fake.pdf', '<html>'),
      pdf('word.docx', 'PKzip'),
      pdf('video.mp4', '0000ftyp'),
      { ...pdf(), size: 100 * 1024 * 1024 + 1 },
      { ...pdf(), size: 0 },
    ]) {
      await expect(
        service.upload(teacher, lesson.id, file),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(await readdir(dir)).toEqual(before);
  });
  it('rejects unassigned class additions and cross-branch editing', async () => {
    await expect(
      service.save(teacher, { ...draft, classIds: [randomUUID()] }),
    ).rejects.toThrow('Chỉ chọn được lớp bạn đang dạy');
    const lesson = await service.save(teacher, draft);
    await expect(
      service.remove({ ...teacher, branchId: randomUUID() }, lesson.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('uploads a valid PDF, previews an owned draft and revokes file access after removal', async () => {
    const lesson = await service.save(teacher, draft);
    const asset = await service.upload(teacher, lesson.id, pdf('lesson.PDF'));
    expect(asset).toMatchObject({ kind: 'pdf', mimeType: 'application/pdf' });
    expect(asset.storageKey).toBeUndefined();
    expect(
      (await service.file(teacher, lesson.id, asset.id)).buffer.toString(),
    ).toBe('%PDF-1.7 bytes');
    await expect(
      service.file(other, lesson.id, asset.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await service.removeAsset(teacher, lesson.id, asset.id);
    await expect(
      service.file(teacher, lesson.id, asset.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('rejects file 21 without writing bytes', async () => {
    const lesson = await service.save(teacher, draft);
    await db.getRepository(LibraryAssetEntity).save(
      Array.from({ length: 20 }, (_, i) => ({
        lessonId: lesson.id,
        scopeBranchId: teacher.branchId,
        name: `asset-${i}`,
        kind: 'pdf',
      })),
    );
    const before = await readdir(dir);
    await expect(service.upload(teacher, lesson.id, pdf())).rejects.toThrow(
      'Mỗi bài giảng tối đa 20 tệp',
    );
    expect(await readdir(dir)).toEqual(before);
  });
  it('requires active portal context for all teacher writes', async () => {
    const lesson = await service.save(teacher, draft);
    context.mockRejectedValue(
      new ForbiddenException('Tài khoản không hoạt động'),
    );
    for (const work of [
      () => service.save(teacher, draft),
      () => service.save(teacher, draft, lesson.id),
      () => service.remove(teacher, lesson.id),
      () => service.upload(teacher, lesson.id, pdf()),
      () => service.removeAsset(teacher, lesson.id, randomUUID()),
    ])
      await expect(work()).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.save(student, draft)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

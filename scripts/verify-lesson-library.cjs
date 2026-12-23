// Isolated PostgreSQL/WASM + TypeORM + real HTTP. Never reads deployment config.
require('ts-node/register');
require('tsconfig-paths/register');
require('reflect-metadata');
const { HTTP_GLOBAL_PROVIDERS, configureHttpApplication } = require('../src/common/http-pipeline');
const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const { DataSource } = require('typeorm');
const { Test } = require('@nestjs/testing');
const { Logger, Global, Module } = require('@nestjs/common');
const request = require('supertest');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { mkdtemp, readdir, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { CRM_ENTITIES, CRM_ENTITY_MAP: E } = require('../src/modules/entities');
const { installBranchSecurity } = require('../src/database/branch-security');
const { CreateLessonLibrary1793404800000 } = require('../src/database/migrations/1793404800000-CreateLessonLibrary');
const { AddLibraryLessonAiDescription1794614400000 } = require('../src/database/migrations/1794614400000-AddLibraryLessonAiDescription');
const { AddLibraryLessonShares1795737600000 } = require('../src/database/migrations/1795737600000-AddLibraryLessonShares');
const { BranchTransactionService } = require('../src/common/branch-scope/branch-transaction.service');
const { BranchScopeModule } = require('../src/common/branch-scope/branch-scope.module');
const { LessonLibraryModule } = require('../src/modules/lesson-library/lesson-library.module');

(async () => {
  Logger.overrideLogger(false);
  const embedded = new PGlite();
  const socket = new PGLiteSocketServer({ db: embedded, port: 0, host: '127.0.0.1' });
  const oldSecret = process.env.JWT_SECRET, oldDir = process.env.LIBRARY_UPLOAD_DIR;
  let db, app, dir, checks = 0;
  try {
    process.env.JWT_SECRET = 'isolated-library-tests-only';
    dir = await mkdtemp(join(tmpdir(), 'di-ichi-library-test-'));
    process.env.LIBRARY_UPLOAD_DIR = dir;
    await socket.start();
    db = new DataSource({ type: 'postgres', host: '127.0.0.1', port: Number(socket.getServerConn().split(':').pop()), username: 'postgres', database: 'postgres', entities: CRM_ENTITIES, synchronize: true, installExtensions: false, uuidExtension: 'pgcrypto', extra: { max: 1 } });
    await db.initialize();
    const save = (key, values) => db.getRepository(E[key]).save(values);
    const fixtures = {};
    for (const suffix of ['A', 'B']) {
      const branch = await save('branch', { code: suffix, name: suffix, status: 'active' });
      const scopeBranchId = branch.id;
      const course = await save('course', { scopeBranchId, code: suffix, name: suffix, status: 'active' });
      const cls = await save('class', { scopeBranchId, code: suffix, name: suffix, courseId: course.id, maxSize: 20, startDate: '2026-01-01', endDate: '2027-01-01', status: 'active' });
      const tokens = {};
      for (const type of ['ADMIN', 'TEACHER']) {
        const staff = await save('staff', { scopeBranchId, code: type + suffix, name: type + suffix, branchId: branch.id, type, status: 'active' });
        const user = await save('userAccount', { scopeBranchId, staffId: staff.id, email: type + suffix + '@test.local', passwordHash: 'test-only', status: 'ACTIVE' });
        tokens[type] = jwt.sign({ userId: user.id, userType: type, branchId: branch.id, tokenVersion: 0 }, process.env.JWT_SECRET);
        if (type === 'TEACHER') await save('classStaff', { scopeBranchId, classId: cls.id, staffId: staff.id, role: 'teacher' });
      }
      for (const suffix2 of ['', 'OUTSIDER']) {
        const student = await save('student', { scopeBranchId, code: 'S' + suffix + suffix2, name: suffix, branchId: branch.id, status: 'active' });
        const user = await save('userAccount', { scopeBranchId, studentId: student.id, email: 'S' + suffix + suffix2 + '@test.local', passwordHash: 'test-only', status: 'ACTIVE' });
        tokens[suffix2 || 'STUDENT'] = jwt.sign({ userId: user.id, userType: 'STUDENT', branchId: branch.id, tokenVersion: 0 }, process.env.JWT_SECRET);
        if (!suffix2) await save('enrollment', { scopeBranchId, classId: cls.id, studentId: student.id, status: 'active', isCurrent: true, enrolledAt: '2026-01-01' });
      }
      fixtures[suffix] = { branch, cls, tokens };
    }
    // Exercise the upgrade path after branch security was already installed.
    await db.query('DROP TABLE library_asset'); await db.query('DROP TABLE library_lesson');
    await new CreateLessonLibrary1793404800000().up({ query: (s,p) => db.query(s,p) });
    checks++;
    await db.query('DROP TABLE library_asset'); await db.query('DROP TABLE library_lesson');
    await installBranchSecurity({ query: (s,p) => db.query(s,p) }, db.entityMetadatas.map(m => m.tableName).filter(t => !t.startsWith('library_')));
    await new CreateLessonLibrary1793404800000().up({ query: (s,p) => db.query(s,p) });
    await new AddLibraryLessonAiDescription1794614400000().up({ query: (s,p) => db.query(s,p) });
    await new AddLibraryLessonShares1795737600000().up({ query: (s,p) => db.query(s,p) });
    await db.query('CREATE ROLE library_app NOSUPERUSER NOBYPASSRLS');
    await db.query('GRANT USAGE ON SCHEMA public TO library_app');
    await db.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO library_app');
    await db.query('SET ROLE library_app');
    class TestDatabaseModule {}
    Global()(TestDatabaseModule);
    Module({ providers: [{ provide: DataSource, useValue: db }], exports: [DataSource] })(TestDatabaseModule);
    const module = await Test.createTestingModule({ providers: [...HTTP_GLOBAL_PROVIDERS], imports: [TestDatabaseModule, BranchScopeModule, LessonLibraryModule] }).compile();
    // Imported feature modules resolve DataSource from the global DB module in production.
    app = module.createNestApplication();
    const transactions = module.get(BranchTransactionService);
    configureHttpApplication(app);
    await app.init();
    // Shared ORM stamping: plain save, bulk insert, isolated branch contexts,
    // cross-branch rejection, and RLS rejection when ORM validation is bypassed.
    const courses = db.getRepository(E.course);
    for (const suffix of ['A', 'B']) {
      const branchId = fixtures[suffix].branch.id;
      const entity = await transactions.run(branchId, () => courses.save({ code: 'SCOPE-' + suffix, name: 'Scope', status: 'active' }));
      assert.equal(entity.scopeBranchId, branchId); checks++;
      assert.equal((await courses.findOneByOrFail({ id: entity.id })).scopeBranchId, branchId); checks++;
    }
    await transactions.run(fixtures.A.branch.id, () => courses.insert([
      { code: 'SCOPE-BULK-1', name: 'Bulk', status: 'active' },
      { code: 'SCOPE-BULK-2', name: 'Bulk', status: 'active', scopeBranchId: null },
    ]));
    for (const code of ['SCOPE-BULK-1', 'SCOPE-BULK-2']) {
      assert.equal((await courses.findOneByOrFail({ code })).scopeBranchId, fixtures.A.branch.id); checks++;
    }
    await assert.rejects(
      transactions.run(fixtures.A.branch.id, () => courses.save({ code: 'SCOPE-WRONG', name: 'Wrong', status: 'active', scopeBranchId: fixtures.B.branch.id })),
      e => e.getStatus?.() === 403,
    );
    assert.equal(await courses.countBy({ code: 'SCOPE-WRONG' }), 0); checks++;
    await assert.rejects(transactions.run(fixtures.A.branch.id, () => courses.createQueryBuilder().insert().values({ code: 'SCOPE-DB', name: 'Bypass', status: 'active' }).callListeners(false).execute()), e => e.driverError?.code === '42501');
    assert.equal(await courses.countBy({code:'SCOPE-DB'}),0); checks++;
    const http = app.getHttpServer();
    const call = async (method, path, token, body, status = 200) => {
      let r = request(http)[method]('/lesson-library' + path);
      if (token) r = r.auth(token, { type: 'bearer' });
      if (body) r = r.send(body);
      const result = await r;
      assert.equal(result.status, status, JSON.stringify(result.body)); checks++;
      return result.body.data;
    };
    const a = fixtures.A.tokens, b = fixtures.B.tokens;
    await call('get', '', null, null, 401);
    await call('get', '?page=abc', a.ADMIN, null, 400);
    await call('get', '/not-uuid', a.ADMIN, null, 400);
    const input = { title: 'Library algebra', subject: 'Math', grade: '6', topic: 'Algebra', description: 'Durable library', status: 'draft', classIds: [fixtures.A.cls.id], audiences: ['TEACHER','STUDENT'] };
    await call('post', '', a.STUDENT, input, 403);
    await call('post', '', a.ADMIN, { ...input, classIds: [fixtures.B.cls.id] }, 400);
    await call('post', '', a.ADMIN, { ...input, title: '   ' }, 400);
    const lesson = await call('post', '', a.ADMIN, input, 201);
    assert.equal((await call('get', '', a.ADMIN)).total, 1); checks++;
    assert.equal((await call('get', '', a.STUDENT)).total, 0); checks++;
    await call('get', '/' + lesson.id, a.TEACHER, null, 403);
    await call('get', '/' + lesson.id, b.ADMIN, null, 404);
    const path = '/' + lesson.id;
    await call('post', path + '/links', a.ADMIN, { name: 'Bad', url: 'javascript:alert(1)' }, 400);
    await call('post', path + '/links', a.ADMIN, { name: 'Bad', url: 'https://user:pass@example.org' }, 400);
    await call('post', path + '/links', a.ADMIN, { name: 'Reference', url: 'https://example.org/lesson' }, 201);
    let uploaded = await request(http).post('/lesson-library' + path + '/files').auth(a.ADMIN, { type: 'bearer' }).attach('file', Buffer.from('executable'), 'bad.pdf');
    assert.equal(uploaded.status, 400); checks++;
    uploaded = await request(http).post('/lesson-library' + path + '/files').auth(a.ADMIN, { type: 'bearer' }).attach('file', Buffer.from('%PDF-1.7\nprivate library bytes'), 'lesson.pdf');
    assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body)); checks++;
    const asset = uploaded.body.data;
    assert.ok(!('storageKey' in asset)); checks++;
    await call('put', path, a.ADMIN, { ...input, status: 'published', classIds: [] }, 400);
    await call('put', path, a.ADMIN, { ...input, status: 'published' });
    for (const token of [a.TEACHER, a.STUDENT]) {
      const result = await call('get', '?search=algebra&subject=Math&grade=6&page=1&size=1', token);
      assert.equal(result.total, 1); assert.equal(result.items[0].assets.length, 2); checks++;
      const file = await request(http).get('/lesson-library' + path + '/assets/' + asset.id + '/file').auth(token, { type: 'bearer' });
      assert.equal(file.status, 200); assert.equal(file.body.toString(), '%PDF-1.7\nprivate library bytes'); assert.equal(file.headers['cache-control'], 'private, no-store'); checks++;
    }
    assert.equal((await call('get', '', a.OUTSIDER)).total, 0); checks++;
    for (const token of [a.OUTSIDER, b.STUDENT, b.ADMIN]) {
      const file = await request(http).get('/lesson-library' + path + '/assets/' + asset.id + '/file').auth(token, { type: 'bearer' });
      assert.ok([403,404].includes(file.status)); checks++;
    }
    await call('put', path, a.ADMIN, { ...input, status: 'published', audiences: ['TEACHER'] });
    await call('get', path, a.STUDENT, null, 403);
    await call('get', path + '/assets/' + asset.id + '/file', a.STUDENT, null, 403);
    await call('get', path, a.TEACHER);
    await call('put', path, a.ADMIN, { ...input, status: 'archived' });
    await call('get', path + '/assets/' + asset.id + '/file', a.TEACHER, null, 403);
    await call('delete', path + '/assets/' + asset.id, a.ADMIN);
    await call('get', path + '/assets/' + asset.id + '/file', a.ADMIN, null, 404);
    await call('delete', path, a.ADMIN);
    assert.equal((await call('get', '', a.ADMIN)).total, 0); checks++;
    // Teacher ownership workflow through the real guards, DTOs, SQL and file endpoints.
    const teacherLesson = await call('post', '', a.TEACHER, input, 201);
    const teacherPath = '/' + teacherLesson.id;
    assert.equal(teacherLesson.canEdit, true); checks++;
    assert.equal((await call('get', '/options', a.TEACHER)).canCreate, true); checks++;
    assert.equal((await call('get', '/options', a.STUDENT)).canCreate, false); checks++;
    const secondStaff = await save('staff', { scopeBranchId: fixtures.A.branch.id, branchId: fixtures.A.branch.id, code: 'SECOND', name: 'Second', type: 'TEACHER', status: 'active' });
    const secondUser = await save('userAccount', { scopeBranchId: fixtures.A.branch.id, staffId: secondStaff.id, email: 'second@test.local', passwordHash: 'test-only', status: 'ACTIVE' });
    const second = jwt.sign({ userId: secondUser.id, userType: 'TEACHER', branchId: fixtures.A.branch.id, tokenVersion: 0 }, process.env.JWT_SECRET);
    await save('classStaff', { scopeBranchId: fixtures.A.branch.id, classId: fixtures.A.cls.id, staffId: secondStaff.id, role: 'teacher' });
    await call('get', teacherPath, second, null, 403);
    assert.equal((await call('get', '', second)).total, 0); checks++;
    for (const token of [second, a.STUDENT]) {
      await call('put', teacherPath, token, input, 403);
      await call('delete', teacherPath, token, null, 403);
      await call('delete', teacherPath + '/assets/' + asset.id, token, null, 403);
      const denied = await request(http).post('/lesson-library' + teacherPath + '/files').auth(token, { type: 'bearer' }).attach('file', Buffer.from('%PDF-1.7'), 'a.pdf');
      assert.equal(denied.status, 403); checks++;
    }
    await call('put', teacherPath, a.TEACHER, { ...input, classIds: [fixtures.B.cls.id] }, 400);
    const unassigned = await save('class', { scopeBranchId: fixtures.A.branch.id, courseId: fixtures.A.cls.courseId, code: 'UNASSIGNED', name: 'Unassigned', maxSize: 20, startDate: '2026-01-01', endDate: '2027-01-01', status: 'active' });
    await call('put', teacherPath, a.TEACHER, { ...input, classIds: [unassigned.id] }, 400);
    await call('post', teacherPath + '/links', a.TEACHER, { name: 'Link', url: 'https://example.org' }, 403);
    await call('get', teacherPath, b.ADMIN, null, 404);
    // Chia sẻ riêng cho một giáo viên: chỉ xem, thu hồi được, không vượt chi nhánh.
    const sharePath = teacherPath + '/shares';
    const options = (await call('get', sharePath, a.TEACHER)).teachers;
    assert.deepEqual(options.map(t => [t.id, t.name, t.shared]), [[secondUser.id, 'Second', false]]); checks++;
    await call('get', sharePath, second, null, 403);
    await call('post', sharePath, second, { teacherId: secondUser.id }, 403);
    await call('post', sharePath, a.STUDENT, { teacherId: secondUser.id }, 403);
    await call('post', sharePath, a.TEACHER, { teacherId: 'bad' }, 400);
    for (const token of [a.TEACHER, b.TEACHER, a.STUDENT, a.ADMIN])
      await call('post', sharePath, a.TEACHER, { teacherId: jwt.decode(token).userId }, 400);
    await call('post', sharePath, a.TEACHER, { teacherId: secondUser.id }, 201);
    const again = await call('post', sharePath, a.TEACHER, { teacherId: secondUser.id }, 201);
    assert.equal(again.teachers[0].shared, true); checks++;
    const sharedView = await call('get', teacherPath, second);
    assert.equal(sharedView.canEdit, false); assert.ok(!('sharedUserIds' in sharedView)); checks++;
    const sharedList = await call('get', '', second);
    assert.equal(sharedList.total, 1); assert.ok(!('sharedUserIds' in sharedList.items[0])); checks++;
    assert.equal((await call('get', '?mine=true', second)).total, 0); checks++;
    await call('put', teacherPath, second, input, 403);
    await call('delete', teacherPath, second, null, 403);
    await call('get', teacherPath, a.STUDENT, null, 403);
    // Sửa bài không làm mất danh sách chia sẻ; ngừng sử dụng thì ẩn với người nhận.
    assert.deepEqual((await call('put', teacherPath, a.TEACHER, input)).sharedUserIds, [secondUser.id]); checks++;
    await call('put', teacherPath, a.TEACHER, { ...input, status: 'archived' });
    await call('get', teacherPath, second, null, 403);
    assert.equal((await call('get', '', second)).total, 0); checks++;
    await call('put', teacherPath, a.TEACHER, input);
    await call('get', teacherPath, second);
    await call('delete', sharePath + '/' + secondUser.id, a.TEACHER);
    await call('get', teacherPath, second, null, 403);
    const beforeFiles = (await readdir(dir)).length;
    for (const [name, bytes] of [['fake.pdf', 'html'], ['file.docx', 'PKzip'], ['video.mp4', '0000ftyp'], ['file.txt', 'text']]) {
      const invalid = await request(http).post('/lesson-library' + teacherPath + '/files').auth(a.TEACHER, { type: 'bearer' }).attach('file', Buffer.from(bytes), name);
      assert.equal(invalid.status, 400); checks++;
    }
    assert.equal((await readdir(dir)).length, beforeFiles); checks++;
    const uploadTeacher = () => request(http).post('/lesson-library' + teacherPath + '/files').auth(a.TEACHER, { type: 'bearer' }).attach('file', Buffer.from('%PDF-1.7 teacher bytes'), 'teacher.PDF');
    const teacherUpload = await uploadTeacher();
    assert.equal(teacherUpload.status, 201, JSON.stringify(teacherUpload.body)); checks++;
    const filePath = teacherPath + '/assets/' + teacherUpload.body.data.id + '/file';
    await call('get', filePath, a.TEACHER);
    await call('get', filePath, second, null, 403);
    await call('get', filePath, a.STUDENT, null, 403);
    assert.equal((await call('get', '?mine=true&status=draft', a.TEACHER)).total, 1); checks++;
    assert.equal((await call('get', '?mine=true', a.ADMIN)).total, 0); checks++;
    // Removing the class assignment preserves ownership and the pre-existing class grant.
    const teacherUser = jwt.decode(a.TEACHER).userId;
    const owner = await db.getRepository(E.userAccount).findOneByOrFail({ id: teacherUser });
    await db.getRepository(E.classStaff).delete({ staffId: owner.staffId });
    assert.equal((await call('get', '?mine=true', a.TEACHER)).items[0].id, teacherLesson.id); checks++;
    await call('put', teacherPath, a.TEACHER, { ...input, status: 'published' });
    assert.equal((await call('get', '?mine=true', a.STUDENT)).total, 1); checks++;
    await call('get', filePath, a.STUDENT);
    await call('get', filePath, a.OUTSIDER, null, 403);
    const adminEdited = await call('put', teacherPath, a.ADMIN, { ...input, title: 'Admin edited', status: 'published' });
    assert.equal(adminEdited.createdBy, teacherUser); checks++;
    assert.equal((await call('get', teacherPath, second)).canEdit, false); checks++;
    // Active-account and staff checks are enforced for every write.
    for (const values of [{ status: 'INACTIVE' }, { status: 'ACTIVE', lockedAt: new Date() }]) {
      await db.getRepository(E.userAccount).save({ id: teacherUser, ...values });
      await call('post', '', a.TEACHER, input, 401);
      await call('put', teacherPath, a.TEACHER, input, 401);
      await call('delete', teacherPath, a.TEACHER, null, 401);
      await call('delete', teacherPath + '/assets/' + teacherUpload.body.data.id, a.TEACHER, null, 401);
      assert.equal((await uploadTeacher()).status, 401); checks++;
    }
    await db.getRepository(E.userAccount).save({ id: teacherUser, status: 'ACTIVE', lockedAt: null });
    await db.getRepository(E.staff).save({ id: owner.staffId, status: 'inactive' });
    await call('post', '', a.TEACHER, input, 401);
    await call('put', teacherPath, a.TEACHER, input, 401);
    await call('delete', teacherPath, a.TEACHER, null, 401);
    await call('delete', teacherPath + '/assets/' + teacherUpload.body.data.id, a.TEACHER, null, 401);
    assert.equal((await uploadTeacher()).status, 401); checks++;
    await db.getRepository(E.staff).save({ id: owner.staffId, status: 'active' });
    for (let i = 1; i < 20; i++) {
      const accepted = await uploadTeacher();
      assert.equal(accepted.status, 201, JSON.stringify(accepted.body)); checks++;
    }
    const fullFiles = (await readdir(dir)).length;
    assert.equal((await uploadTeacher()).status, 400); checks++;
    assert.equal((await readdir(dir)).length, fullFiles); checks++;
    const adminWord = await request(http).post('/lesson-library' + teacherPath + '/files').auth(a.ADMIN, { type: 'bearer' }).attach('file', Buffer.from('PKzip'), 'admin.docx');
    assert.equal(adminWord.status, 201, JSON.stringify(adminWord.body)); checks++;
    await call('delete', teacherPath + '/assets/' + adminWord.body.data.id, a.ADMIN);
    await call('delete', teacherPath + '/assets/' + teacherUpload.body.data.id, a.TEACHER);
    assert.equal((await uploadTeacher()).status, 201); checks++;
    await call('delete', teacherPath, a.TEACHER);
    assert.equal((await call('get', '?mine=true', a.TEACHER)).total, 0); checks++;
    console.log(JSON.stringify({ passed: checks, engine: 'PostgreSQL/PGlite + TypeORM + Nest HTTP + RLS', productionDatabaseTouched: false }));
  } finally {
    if (app) await app.close();
    if (db?.isInitialized) await db.destroy();
    await socket.stop(); await embedded.close();
    if (dir && resolve(dir).startsWith(resolve(tmpdir()) + require('node:path').sep) && require('node:path').basename(dir).startsWith('di-ichi-library-test-')) await rm(dir, { recursive: true, force: true });
    if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret;
    if (oldDir === undefined) delete process.env.LIBRARY_UPLOAD_DIR; else process.env.LIBRARY_UPLOAD_DIR = oldDir;
  }
})().catch(e => { console.error(e); process.exitCode = 1; });

// Isolated PostgreSQL/WASM + TypeORM + real HTTP. Never reads deployment config.
require('ts-node/register');
require('tsconfig-paths/register');
require('reflect-metadata');
const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const { DataSource } = require('typeorm');
const { Test } = require('@nestjs/testing');
const { ValidationPipe, Logger, Global, Module } = require('@nestjs/common');
const { Reflector } = require('@nestjs/core');
const request = require('supertest');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { Subject } = require('rxjs');
const {
  AddSocketClusterAttachments1793750400000,
} = require('../src/database/migrations/1793750400000-AddSocketClusterAttachments');
const {
  ResourceChangesInterceptor,
} = require('../src/realtime/resource-changes.interceptor');
const {
  RESOURCE_CHANGES_CHANNEL,
  CLASSROOM_CHANGES_CHANNEL,
} = require('../src/realtime/realtime-events.service');
const {
  LessonProgressEvents,
  LESSON_PROGRESS_CHANNEL,
} = require('../src/modules/portal/lesson-progress.events');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { CRM_ENTITIES, CRM_ENTITY_MAP: E } = require('../src/modules/entities');
const { installBranchSecurity } = require('../src/database/branch-security');
const {
  CreateLessonLibrary1793404800000,
} = require('../src/database/migrations/1793404800000-CreateLessonLibrary');
const {
  BranchTransactionService,
} = require('../src/common/branch-scope/branch-transaction.service');
const {
  BranchScopeInterceptor,
} = require('../src/common/branch-scope/branch-scope.interceptor');
const { AuthGuard } = require('../src/common/guard/auth.guard');
const {
  SuccessResponseInterceptor,
} = require('../src/common/interceptors/success-response.interceptor');
const { PortalModule } = require('../src/modules/portal/portal.module');
const {
  AllowUnassignedLessonDraft1793577600000,
} = require('../src/database/migrations/1793577600000-AllowUnassignedLessonDraft');

(async () => {
  Logger.overrideLogger(false);
  const embedded = new PGlite();
  const socket = new PGLiteSocketServer({
    db: embedded,
    port: 0,
    host: '127.0.0.1',
  });
  const oldSecret = process.env.JWT_SECRET,
    oldDir = process.env.LIBRARY_UPLOAD_DIR;
  const oldPortalDir = process.env.PORTAL_UPLOAD_DIR;
  const progressSockets = [];
  let db,
    app,
    dir,
    checks = 0;
  try {
    process.env.JWT_SECRET = 'isolated-library-tests-only';
    dir = await mkdtemp(join(tmpdir(), 'di-ichi-library-test-'));
    process.env.LIBRARY_UPLOAD_DIR = dir;
    process.env.PORTAL_UPLOAD_DIR = dir;
    await socket.start();
    db = new DataSource({
      type: 'postgres',
      host: '127.0.0.1',
      port: Number(socket.getServerConn().split(':').pop()),
      username: 'postgres',
      database: 'postgres',
      entities: CRM_ENTITIES,
      synchronize: true,
      installExtensions: false,
      uuidExtension: 'pgcrypto',
      extra: { max: 1 },
    });
    await db.initialize();
    await new AddSocketClusterAttachments1793750400000().up({
      query: (sql, params) => db.query(sql, params),
    });
    // Reproduce an existing database, then exercise the actual upgrade.
    await db.query(
      'ALTER TABLE portal_record ALTER COLUMN class_id SET NOT NULL',
    );
    await new AllowUnassignedLessonDraft1793577600000().up({
      query: (s, p) => db.query(s, p),
    });
    const save = (key, values) => db.getRepository(E[key]).save(values);
    const fixtures = {};
    for (const suffix of ['A', 'B']) {
      const branch = await save('branch', {
        code: suffix,
        name: suffix,
        status: 'active',
      });
      const scopeBranchId = branch.id;
      const course = await save('course', {
        scopeBranchId,
        code: suffix,
        name: suffix,
        status: 'active',
      });
      const cls = await save('class', {
        scopeBranchId,
        code: suffix,
        name: suffix,
        courseId: course.id,
        maxSize: 20,
        startDate: '2026-01-01',
        endDate: '2027-01-01',
        status: 'active',
      });
      const tokens = {};
      for (const type of ['ADMIN', 'TEACHER']) {
        const staff = await save('staff', {
          scopeBranchId,
          code: type + suffix,
          name: type + suffix,
          branchId: branch.id,
          type,
          status: 'active',
        });
        const user = await save('userAccount', {
          scopeBranchId,
          staffId: staff.id,
          email: type + suffix + '@test.local',
          passwordHash: 'test-only',
          status: 'ACTIVE',
        });
        tokens[type] = jwt.sign(
          {
            userId: user.id,
            userType: type,
            branchId: branch.id,
            tokenVersion: 0,
          },
          process.env.JWT_SECRET,
        );
        if (type === 'TEACHER')
          await save('classStaff', {
            scopeBranchId,
            classId: cls.id,
            staffId: staff.id,
            role: 'teacher',
          });
      }
      for (const suffix2 of ['', 'OUTSIDER']) {
        const student = await save('student', {
          scopeBranchId,
          code: 'S' + suffix + suffix2,
          name: suffix,
          branchId: branch.id,
          status: 'active',
        });
        const user = await save('userAccount', {
          scopeBranchId,
          studentId: student.id,
          email: 'S' + suffix + suffix2 + '@test.local',
          passwordHash: 'test-only',
          status: 'ACTIVE',
        });
        tokens[suffix2 || 'STUDENT'] = jwt.sign(
          {
            userId: user.id,
            userType: 'STUDENT',
            branchId: branch.id,
            tokenVersion: 0,
          },
          process.env.JWT_SECRET,
        );
        if (!suffix2)
          await save('enrollment', {
            scopeBranchId,
            classId: cls.id,
            studentId: student.id,
            status: 'active',
            isCurrent: true,
            enrolledAt: '2026-01-01',
          });
      }
      fixtures[suffix] = { branch, cls, tokens };
    }

    const branchA = fixtures.A.branch.id;
    const staff2 = await save('staff', {
      scopeBranchId: branchA,
      code: 'SECOND',
      name: 'Second teacher',
      branchId: branchA,
      type: 'TEACHER',
      status: 'active',
    });
    const user2 = await save('userAccount', {
      scopeBranchId: branchA,
      staffId: staff2.id,
      email: 'second@test.local',
      passwordHash: 'test-only',
      status: 'ACTIVE',
    });
    await save('classStaff', {
      scopeBranchId: branchA,
      classId: fixtures.A.cls.id,
      staffId: staff2.id,
      role: 'teacher',
    });
    const second = jwt.sign(
      {
        userId: user2.id,
        userType: 'TEACHER',
        branchId: branchA,
        tokenVersion: 0,
      },
      process.env.JWT_SECRET,
    );
    const unassignedStaff = await save('staff', {
      scopeBranchId: branchA,
      code: 'UNASSIGNED',
      name: 'Unassigned teacher',
      branchId: branchA,
      type: 'TEACHER',
      status: 'active',
    });
    const unassignedUser = await save('userAccount', {
      scopeBranchId: branchA,
      staffId: unassignedStaff.id,
      email: 'unassigned@test.local',
      passwordHash: 'test-only',
      status: 'ACTIVE',
    });
    const unassigned = jwt.sign(
      {
        userId: unassignedUser.id,
        userType: 'TEACHER',
        branchId: branchA,
        tokenVersion: 0,
      },
      process.env.JWT_SECRET,
    );
    const otherClass = await save('class', {
      ...fixtures.A.cls,
      id: undefined,
      code: 'A-OTHER',
      name: 'Other class',
    });
    const teacherA = await db.getRepository(E.userAccount).findOneByOrFail({
      email: 'TEACHERA@test.local',
    });
    await save('classStaff', {
      scopeBranchId: branchA,
      classId: otherClass.id,
      staffId: teacherA.staffId,
      role: 'teacher',
    });
    await installBranchSecurity(
      { query: (s, p) => db.query(s, p) },
      db.entityMetadatas.map((m) => m.tableName),
    );
    await db.query('CREATE ROLE library_app NOSUPERUSER NOBYPASSRLS');
    await db.query('GRANT USAGE ON SCHEMA public TO library_app');
    await db.query(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO library_app',
    );
    await db.query('SET ROLE library_app');
    class TestDatabaseModule {}
    Global()(TestDatabaseModule);
    Module({
      providers: [{ provide: DataSource, useValue: db }],
      exports: [DataSource],
    })(TestDatabaseModule);
    // PGlite shares one backend across socket clients. Its wire bridge delivers
    // NotificationResponse to the active writer instead of a separate LISTEN
    // session. Forward those real DB packets only in this test harness.
    const changes = new Subject(),
      resources = new Subject(),
      classroom = new Subject();
    const stops = await Promise.all(
      [
        LESSON_PROGRESS_CHANNEL,
        RESOURCE_CHANGES_CHANNEL,
        CLASSROOM_CHANGES_CHANNEL,
      ].map((channel) => embedded.listen(channel, () => {})),
    );
    const unlisten = async () => {
      for (const stop of stops) await stop();
    };
    const forwardNotifications = (client) =>
      client.on('notification', (message) => {
        if (message.channel === RESOURCE_CHANGES_CHANNEL)
          resources.next(JSON.parse(message.payload));
        if (message.channel === CLASSROOM_CHANGES_CHANNEL)
          classroom.next(JSON.parse(message.payload));
        if (message.channel === LESSON_PROGRESS_CHANNEL)
          changes.next(JSON.parse(message.payload));
      });
    for (const client of db.driver.master._clients)
      forwardNotifications(client);
    db.driver.master.on('connect', forwardNotifications);
    const module = await Test.createTestingModule({
      imports: [TestDatabaseModule, PortalModule],
    })
      .overrideProvider(LessonProgressEvents)
      .useValue({
        changes,
        resources,
        classroom,
        availability: new Subject(),
        ready: true,
        onModuleDestroy: unlisten,
      })
      .compile();
    // Imported feature modules resolve DataSource from the global DB module in production.
    app = module.createNestApplication();
    const transactions = app.get(BranchTransactionService);
    app.useGlobalGuards(new AuthGuard(new Reflector(), db));
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalInterceptors(
      new BranchScopeInterceptor(transactions),
      new ResourceChangesInterceptor(db),
      new SuccessResponseInterceptor(),
    );
    await app.init();
    await app.listen(0, '127.0.0.1');
    const http = app.getHttpServer();
    const connectProgress = async (token, namespace = 'lesson-progress') => {
      // HTTP fixtures deliberately omit expiry; realtime requires an expiring session.
      token = jwt.sign(
        {
          ...jwt.verify(token, process.env.JWT_SECRET),
          exp: Math.floor(Date.now() / 1000) + 300,
        },
        process.env.JWT_SECRET,
      );
      const client = new WebSocket(
        `ws://127.0.0.1:${http.address().port}/socket.io/?EIO=4&transport=websocket`,
      );
      progressSockets.push(client);
      const packets = [];
      const waiters = new Set();
      const receive = (match) => {
        const index = packets.findIndex(match);
        if (index >= 0) return Promise.resolve(packets.splice(index, 1)[0]);
        return new Promise((resolve, reject) => {
          const waiter = {
            match,
            resolve: (packet) => {
              clearTimeout(timer);
              waiters.delete(waiter);
              resolve(packet);
            },
          };
          const timer = setTimeout(() => {
            waiters.delete(waiter);
            reject(
              new Error(
                `Realtime packet timeout: ${match.toString()}; packets=${JSON.stringify(packets)}`,
              ),
            );
          }, 3000);
          waiters.add(waiter);
        });
      };
      client.addEventListener('message', ({ data }) => {
        const packet = String(data);
        if (packet === '2') {
          client.send('3');
          return;
        }
        const waiter = [...waiters].find((w) => w.match(packet));
        if (waiter) waiter.resolve(packet);
        else packets.push(packet);
      });
      await receive((p) => p.startsWith('0'));
      client.send(`40/${namespace},` + JSON.stringify({ token }));
      await receive((p) => p.startsWith(`40/${namespace},`));
      return {
        receive,
        watch: async (planId) => {
          client.send(
            `42/${namespace},1` +
              JSON.stringify([
                namespace === 'updates'
                  ? 'updates:watch'
                  : 'lesson-progress:watch',
                { planId },
              ]),
          );
          const packet = await receive((p) =>
            p.startsWith(`43/${namespace},1`),
          );
          const result = JSON.parse(
            packet.slice(`43/${namespace},1`.length),
          )[0];
          return result.data ?? result;
        },
      };
    };
    const call = async (method, path, token, body, status = 200) => {
      let r = request(http)[method]('/portal/lesson-plans' + path);
      if (token) r = r.auth(token, { type: 'bearer' });
      if (body) r = r.send(body);
      const result = await r;
      assert.equal(result.status, status, JSON.stringify(result.body));
      checks++;
      return result.body.data;
    };
    const a = fixtures.A.tokens,
      b = fixtures.B.tokens;
    await call('get', '', null, null, 401);
    await call('get', '/not-uuid', a.ADMIN, null, 400);

    const block = (type, fields = {}) => ({
      id: require('node:crypto').randomUUID(),
      type,
      title: 'Activity',
      body: 'Instruction',
      minutes: 5,
      url: '',
      options: [],
      answer: 0,
      pairs: [],
      sequence: [],
      ...fields,
    });
    const input = {
      title: 'Interactive lesson',
      classId: fixtures.A.cls.id,
      subject: 'Math',
      grade: '6',
      duration: 45,
      teachingDate: '2026-11-02',
      status: 'ready',
      revision: 0,
      blocks: [
        block('text'),
        block('quiz', { title: '1+1?', options: ['1', '2'], answer: 1 }),
        block('matching', {
          pairs: [
            { left: 'A', right: '1' },
            { left: 'B', right: '2' },
          ],
        }),
        block('ordering', { sequence: ['First', 'Second'] }),
      ],
    };
    const ec = async (method, path, token, body, status = 200) => {
      let req = request(http)[method]('/portal/elearning' + path);
      if (token) req = req.auth(token, { type: 'bearer' });
      if (body) req = req.send(body);
      const res = await req;
      assert.equal(res.status, status, JSON.stringify(res.body));
      checks++;
      return res.body.data;
    };
    const pages = [
      { id: require('node:crypto').randomUUID(), title: 'Introduction' },
      { id: require('node:crypto').randomUUID(), title: 'Practice' },
    ];
    const eInput = {
      ...input,
      status: 'draft',
      editorMode: 'elearning',
      pages,
      blocks: [
        block('text', {
          pageId: pages[0].id,
          layout: { x: 10, y: 20, width: 400, height: 300 },
        }),
        block('quiz', {
          pageId: pages[1].id,
          title: '1+1?',
          options: ['1', '2'],
          answer: 1,
          layout: { x: 20, y: 20, width: 500, height: 400 },
        }),
      ],
    };
    const ePlan = await call('post', '', a.TEACHER, eInput, 201);
    await call(
      'post',
      '',
      a.TEACHER,
      { ...eInput, pages: [pages[0], pages[0]] },
      400,
    );
    await call('post', '', a.TEACHER, { ...eInput, pages: [] }, 400);
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...eInput,
        blocks: [
          block('text', { pageId: require('node:crypto').randomUUID() }),
        ],
      },
      400,
    );
    assert.equal(
      (await call('get', '', a.TEACHER)).items.find((p) => p.id === ePlan.id)
        .pageCount,
      2,
    );
    checks++;
    await ec('get', '', null, null, 401);
    await ec('post', '/publish/' + ePlan.id, a.STUDENT, { revision: 1 }, 403);
    await ec('post', '/publish/' + ePlan.id, b.TEACHER, { revision: 1 }, 403);
    await ec('post', '/publish/' + ePlan.id, a.TEACHER, { revision: 9 }, 409);
    const course = await ec(
      'post',
      '/publish/' + ePlan.id,
      a.TEACHER,
      { revision: 1 },
      201,
    );
    assert.equal((await ec('get', '', a.STUDENT)).items.length, 1);
    checks++;
    assert.equal((await ec('get', '', b.STUDENT)).items.length, 0);
    checks++;
    await ec('get', '/' + course.id, b.STUDENT, null, 404);
    await ec('get', '/' + course.id, a.STUDENT);
    await ec(
      'post',
      '/' + course.id + '/visit',
      a.TEACHER,
      { version: 1, pageId: pages[0].id },
      403,
    );
    await ec(
      'post',
      '/' + course.id + '/visit',
      a.STUDENT,
      { version: 1, pageId: require('node:crypto').randomUUID() },
      400,
    );
    await ec(
      'post',
      '/' + course.id + '/visit',
      a.STUDENT,
      { version: 2, pageId: pages[0].id },
      409,
    );
    await ec(
      'post',
      '/' + course.id + '/visit',
      a.STUDENT,
      { version: 1, pageId: pages[0].id },
      201,
    );
    await ec(
      'post',
      '/' + course.id + '/visit',
      a.STUDENT,
      { version: 1, pageId: pages[1].id },
      201,
    );
    assert.equal(
      (await ec('get', '/' + course.id, a.STUDENT)).visitedPageIds.length,
      2,
    );
    checks++;
    const updatedE = await call('put', '/' + ePlan.id, a.TEACHER, {
      ...eInput,
      pages: undefined,
      title: 'Edited draft',
      revision: 1,
    });
    assert.deepEqual(updatedE.pages, pages);
    checks++;
    assert.notEqual(
      (await ec('get', '/' + course.id, a.STUDENT)).title,
      'Edited draft',
    );
    checks++;
    const republished = await ec(
      'post',
      '/publish/' + ePlan.id,
      a.TEACHER,
      { revision: 2 },
      201,
    );
    assert.equal(republished.id, course.id);
    checks++;
    assert.equal(
      (await ec('get', '/' + course.id, a.STUDENT)).visitedPageIds.length,
      0,
    );
    checks++;
    await ec(
      'post',
      '/' + course.id + '/visit',
      a.STUDENT,
      { version: 1, pageId: pages[0].id },
      409,
    );
    await ec('delete', '/' + course.id, b.TEACHER, null, 404);
    await ec('delete', '/' + course.id, a.TEACHER);
    await ec('get', '/' + course.id, a.STUDENT, null, 404);
    await ec(
      'post',
      '/' + course.id + '/visit',
      a.STUDENT,
      { version: 2, pageId: pages[0].id },
      404,
    );
    assert.equal((await ec('get', '', a.STUDENT)).items.length, 0);
    checks++;
    await call('delete', '/' + ePlan.id, a.TEACHER);
    const canvasInput = {
      ...input,
      editorMode: 'activity',
      blocks: [
        block('matching', {
          pairs: [
            { left: 'A', right: 'One' },
            { left: 'B', right: 'Two' },
          ],
          layout: { x: 120, y: 60, width: 500, height: 500 },
        }),
      ],
    };
    const canvas = await call('post', '', a.TEACHER, canvasInput, 201);
    const canvasLoaded = await call('get', '/' + canvas.id, a.TEACHER);
    assert.equal(canvasLoaded.editorMode, 'activity');
    assert.deepEqual(
      canvasLoaded.blocks[0].layout,
      canvasInput.blocks[0].layout,
    );
    checks++;
    assert.equal(
      (await call('get', '', a.TEACHER)).items.find((p) => p.id === canvas.id)
        .editorMode,
      'activity',
    );
    checks++;
    await call('put', '/' + canvas.id, a.TEACHER, {
      ...canvasInput,
      revision: 1,
      blocks: canvasInput.blocks.map((b) => ({
        ...b,
        layout: { x: 400, y: 100, width: 500, height: 500 },
      })),
    });
    assert.equal(
      (await call('get', '/' + canvas.id, a.TEACHER)).blocks[0].layout.x,
      400,
    );
    checks++;
    await call('get', '/' + canvas.id, b.TEACHER, null, 404);
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...canvasInput,
        blocks: canvasInput.blocks.map((b) => ({
          ...b,
          layout: { x: 999, y: 0, width: 500, height: 500 },
        })),
      },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...canvasInput,
        blocks: canvasInput.blocks.map((b) => ({
          ...b,
          layout: { x: 0, y: 0, width: 50, height: 500 },
        })),
      },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      { ...canvasInput, editorMode: 'untrusted' },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...canvasInput,
        blocks: Array.from({ length: 31 }, () => block('text')),
      },
      400,
    );
    await call('delete', '/' + canvas.id, a.TEACHER);
    const appearance = {
      background: 'mint',
      backgroundImage: '',
      backgroundFileId: null,
      opacity: 75,
      animation: 'slide',
      decorations: true,
      mascot: 'astronaut',
      mascotSide: 'left',
      mascotMotion: 'wave',
    };
    const scenePlan = await call(
      'post',
      '',
      a.TEACHER,
      { ...input, appearance },
      201,
    );
    assert.deepEqual(
      (await call('get', '/' + scenePlan.id, a.TEACHER)).appearance,
      appearance,
    );
    checks++;
    await call('put', '/' + scenePlan.id, a.TEACHER, { ...input, revision: 1 });
    assert.deepEqual(
      (await call('get', '/' + scenePlan.id, a.TEACHER)).appearance,
      appearance,
    );
    checks++;
    await call('delete', '/' + scenePlan.id, a.TEACHER);
    for (const invalid of [
      { ...appearance, backgroundImage: 'javascript:alert(1)' },
      {
        ...appearance,
        backgroundImage: 'https://name:password@example.org/image.png',
      },
      { ...appearance, opacity: 101 },
      { ...appearance, animation: 'untrusted' },
      { ...appearance, decorations: 'yes' },
    ])
      await call('post', '', a.TEACHER, { ...input, appearance: invalid }, 400);
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6XkAAAAASUVORK5CYII=',
      'base64',
    );
    const upload = async (token, bytes, name, mime) => {
      const r = await request(http)
        .post('/portal/files')
        .auth(token, { type: 'bearer' })
        .attach('file', bytes, { filename: name, contentType: mime });
      assert.equal(r.status, 201, JSON.stringify(r.body));
      checks++;
      return r.body.data.id;
    };
    const imageId = await upload(a.TEACHER, png, 'background.png', 'image/png');
    const imageAppearance = {
      ...appearance,
      background: 'image',
      backgroundFileId: imageId,
    };
    const imageCoursePlan = await call(
      'post',
      '',
      a.TEACHER,
      { ...eInput, appearance: imageAppearance },
      201,
    );
    await ec(
      'post',
      '/publish/' + imageCoursePlan.id,
      second,
      { revision: 1 },
      403,
    );
    const imageCourse = await ec(
      'post',
      '/publish/' + imageCoursePlan.id,
      a.TEACHER,
      { revision: 1 },
      201,
    );
    const imageGet = async (token, status) => {
      const res = await request(http)
        .get('/portal/files/' + imageId)
        .auth(token, { type: 'bearer' });
      assert.equal(res.status, status);
      checks++;
    };
    await imageGet(a.STUDENT, 200);
    await imageGet(b.STUDENT, 404);
    const privateSnapshot = await request(http)
      .get('/portal/snapshot')
      .auth(a.TEACHER, { type: 'bearer' });
    assert.ok(
      !privateSnapshot.body.data.records.some((r) =>
        ['teacher-plan', 'elearning-course', 'elearning-progress'].includes(
          r.kind,
        ),
      ),
    );
    checks++;
    await ec('get', '/' + imageCourse.id, second, null, 404);
    await call('delete', '/' + imageCoursePlan.id, a.TEACHER);
    await ec('get', '/' + imageCourse.id, a.STUDENT, null, 404);
    await imageGet(a.STUDENT, 403);
    const incomplete = await call(
      'post',
      '',
      a.TEACHER,
      { ...eInput, blocks: [eInput.blocks[0]] },
      201,
    );
    await ec(
      'post',
      '/publish/' + incomplete.id,
      a.TEACHER,
      { revision: 1 },
      400,
    );
    await call('delete', '/' + incomplete.id, a.TEACHER);
    const imagePlan = await call(
      'post',
      '',
      a.TEACHER,
      { ...input, appearance: imageAppearance },
      201,
    );
    assert.equal(
      (await call('get', '/' + imagePlan.id, a.TEACHER)).appearance
        .backgroundFileId,
      imageId,
    );
    checks++;
    await call('get', '/' + imagePlan.id, b.TEACHER, null, 404);
    await call(
      'post',
      '',
      b.TEACHER,
      { ...input, classId: fixtures.B.cls.id, appearance: imageAppearance },
      403,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...input,
        appearance: {
          ...imageAppearance,
          backgroundImage: 'https://example.org/image.png',
        },
      },
      400,
    );
    const fakeImageId = await upload(
      a.TEACHER,
      Buffer.from('<html>not an image</html>'),
      'fake.png',
      'image/png',
    );
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...input,
        appearance: { ...imageAppearance, backgroundFileId: fakeImageId },
      },
      400,
    );
    await call('delete', '/' + imagePlan.id, a.TEACHER);
    const draftInput = {
      ...input,
      title: '',
      classId: null,
      status: 'draft',
      blocks: [
        block('matching', {
          minutes: 60,
          pairs: [
            { left: '', right: '' },
            { left: '', right: '' },
          ],
        }),
      ],
    };
    const draft = await call('post', '', unassigned, draftInput, 201);
    assert.equal(draft.classId, null);
    assert.equal(draft.title, 'Giáo án chưa đặt tên');
    checks++;
    const draftPath = '/' + draft.id;
    assert.equal((await call('get', '', unassigned)).items[0].id, draft.id);
    checks++;
    assert.deepEqual(
      (await call('get', draftPath, unassigned)).blocks,
      draftInput.blocks,
    );
    checks++;
    await call('get', draftPath, a.TEACHER, null, 404);
    await call('get', draftPath, b.TEACHER, null, 404);
    await call('get', draftPath, a.STUDENT, null, 403);
    await call(
      'put',
      draftPath,
      unassigned,
      { ...input, classId: null, revision: 1 },
      400,
    );
    await call('put', draftPath, unassigned, { ...input, revision: 1 }, 403);
    await call('put', draftPath, unassigned, {
      ...draftInput,
      classId: '',
      title: 'Draft updated',
      revision: 1,
    });
    await call(
      'put',
      draftPath,
      a.TEACHER,
      { ...draftInput, revision: 2 },
      404,
    );
    await call('delete', draftPath, a.TEACHER, null, 404);
    await db.getRepository(E.classStaff).save({
      scopeBranchId: branchA,
      classId: fixtures.A.cls.id,
      staffId: unassignedStaff.id,
      role: 'teacher',
    });
    const assigned = await call('put', draftPath, unassigned, {
      ...input,
      revision: 2,
    });
    assert.equal(assigned.classId, fixtures.A.cls.id);
    assert.equal(assigned.status, 'ready');
    checks++;
    await call('delete', draftPath, unassigned);
    await call('get', draftPath, unassigned, null, 404);
    await assert.rejects(
      db.query(
        `INSERT INTO portal_record(scope_branch_id,class_id,kind,content) VALUES($1,NULL,'lesson','{}')`,
        [branchA],
      ),
      (e) => e.code === '23514',
    );
    checks++;
    await call('get', '', a.STUDENT, null, 403);
    await call('get', '', a.ADMIN, null, 403);
    await call('post', '', a.TEACHER, { ...input, ownerId: user2.id }, 400);
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, classId: fixtures.B.cls.id },
      403,
    );
    await call('post', '', a.TEACHER, { ...input, title: ' ' }, 400);
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, teachingDate: '2026-02-30' },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, blocks: [block('video', { url: 'javascript:alert(1)' })] },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, blocks: [block('quiz', { options: ['a', 'b'], answer: 7 })] },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, blocks: [block('quiz', { options: ['', ''], answer: 0 })] },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, blocks: [block('text', { minutes: 46 })] },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, blocks: [input.blocks[0], input.blocks[0]] },
      400,
    );
    await call('post', '', a.STUDENT, input, 403);
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, appearance: { ...appearance, mascot: 'untrusted' } },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, appearance: { ...appearance, mascotSide: 'middle' } },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, appearance: { ...appearance, mascotMotion: 'run' } },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...input,
        blocks: [
          block('wheel', { wheelTheme: 'untrusted', sequence: ['A', 'B'] }),
        ],
      },
      400,
    );
    const activities = [
      block('wheel', {
        wheelTheme: 'show',
        sequence: ['Task A', 'Task B', 'Task C'],
      }),
      block('group-sort', {
        pairs: [
          { left: '2', right: 'Even' },
          { left: '3', right: 'Odd' },
        ],
      }),
      block('open-box', {
        pairs: [
          { left: 'Question A', right: 'Answer A' },
          { left: 'Question B', right: 'Answer B' },
        ],
      }),
      block('memory', {
        pairs: [
          { left: 'Cat', right: 'Meo' },
          { left: 'Dog', right: 'Cho' },
        ],
      }),
    ];
    const activityPlan = await call(
      'post',
      '',
      a.TEACHER,
      { ...input, title: 'Activity templates', blocks: activities },
      201,
    );
    const activityLoaded = await call('get', '/' + activityPlan.id, a.TEACHER);
    assert.deepEqual(activityLoaded.blocks, activities);
    checks++;
    await call('put', '/' + activityPlan.id, a.TEACHER, {
      ...input,
      title: 'Edited templates',
      blocks: activities.map((b) => ({ ...b, body: 'Edited instructions' })),
      revision: 1,
    });
    assert.ok(
      (await call('get', '/' + activityPlan.id, a.TEACHER)).blocks.every(
        (b) => b.body === 'Edited instructions',
      ),
    );
    checks++;
    await call(
      'post',
      '',
      a.TEACHER,
      { ...input, blocks: [block('wheel', { sequence: ['Only one'] })] },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...input,
        blocks: [
          block('group-sort', {
            pairs: [
              { left: 'A', right: 'Same group' },
              { left: 'B', right: 'Same group' },
            ],
          }),
        ],
      },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...input,
        blocks: [
          block('open-box', {
            pairs: [
              { left: 'A', right: '' },
              { left: 'B', right: 'Answer' },
            ],
          }),
        ],
      },
      400,
    );
    await call(
      'post',
      '',
      a.TEACHER,
      {
        ...input,
        blocks: [
          block('memory', {
            pairs: [
              { left: 'A', right: '' },
              { left: 'B', right: 'Answer' },
            ],
          }),
        ],
      },
      400,
    );
    await call('delete', '/' + activityPlan.id, a.TEACHER);
    const plan = await call('post', '', a.TEACHER, input, 201);
    assert.equal(plan.revision, 1);
    checks++;
    const shared = async (path, token, status = 200) => {
      let req = request(http).get('/portal/class-lesson-plans' + path);
      if (token) req = req.auth(token, { type: 'bearer' });
      const res = await req;
      assert.equal(res.status, status, JSON.stringify(res.body));
      checks++;
      return res.body.data;
    };
    await shared('', null, 401);
    await shared('', a.TEACHER, 403);
    const trackedInput = {
      ...input,
      blocks: [
        ...input.blocks,
        block('group-sort', {
          pairs: [
            { left: 'Cat', right: 'Animal' },
            { left: 'Rose', right: 'Plant' },
          ],
        }),
      ],
    };
    const updatesWatcher = await connectProgress(a.TEACHER, 'updates');
    assert.equal((await updatesWatcher.watch()).ok, true);
    const tracked = await call('post', '', a.TEACHER, trackedInput, 201);
    const resourcePacket = await updatesWatcher.receive(
      (p) => p.startsWith('42/updates,') && p.includes('resources:changed'),
    );
    assert.deepEqual(JSON.parse(resourcePacket.slice('42/updates,'.length)), [
      'resources:changed',
      { resource: 'portal' },
    ]);
    checks++;
    const watcher = await connectProgress(a.TEACHER);
    assert.equal((await watcher.watch(tracked.id)).ok, true);
    const rejectedWatcher = await connectProgress(second);
    assert.equal((await rejectedWatcher.watch(tracked.id)).ok, false);
    checks += 2;
    const reportPath = '/' + tracked.id + '/progress';
    let report = await call('get', reportPath, a.TEACHER);
    assert.equal(report.items.length, 1);
    assert.equal(report.items[0].answered, 0);
    assert.equal(report.items[0].total, 6);
    const answer = async (
      token,
      blockId,
      values,
      revision = 1,
      status = 201,
    ) => {
      const result = await request(http)
        .post('/portal/class-lesson-plans/' + tracked.id + '/answers')
        .auth(token, { type: 'bearer' })
        .send({ revision, blockId, values });
      assert.equal(result.status, status, JSON.stringify(result.body));
      checks++;
      return result.body.data;
    };
    const quizId = tracked.blocks[1].id;
    await answer(a.TEACHER, quizId, [1], 1, 403);
    await answer(a.OUTSIDER, quizId, [1], 1, 404);
    await answer(b.STUDENT, quizId, [1], 1, 404);
    await call('get', reportPath, a.STUDENT, null, 403);
    await call('get', reportPath, b.TEACHER, null, 404);
    await call('get', reportPath, second, null, 404);
    await answer(a.STUDENT, quizId, [99], 1, 400);
    await answer(a.STUDENT, tracked.blocks[0].id, [0], 1, 400);
    await answer(a.STUDENT, tracked.blocks[2].id, [0, 0], 1, 400);
    assert.equal((await answer(a.STUDENT, quizId, [0])).incorrect, 1);
    const changedPacket = await watcher.receive(
      (p) =>
        p.startsWith('42/lesson-progress,') &&
        p.includes('lesson-progress:changed'),
    );
    let rollbackNotifications = 0;
    const rollbackObserver = changes.subscribe(() => rollbackNotifications++);
    await assert.rejects(
      transactions.run(branchA, async () => {
        await db.query('SELECT pg_notify($1, $2)', [
          LESSON_PROGRESS_CHANNEL,
          JSON.stringify({ planId: tracked.id, ownerId: teacherA.id }),
        ]);
        throw new Error('intentional rollback');
      }),
      /intentional rollback/,
    );
    assert.equal(rollbackNotifications, 0);
    rollbackObserver.unsubscribe();
    assert.deepEqual(
      JSON.parse(changedPacket.slice('42/lesson-progress,'.length)),
      ['lesson-progress:changed', { planId: tracked.id }],
    );
    assert.equal(
      (await call('get', reportPath, a.TEACHER)).items[0].answered,
      1,
    );
    checks++;
    await answer(a.STUDENT, quizId, [0]);
    report = await call('get', reportPath, a.TEACHER);
    assert.equal(report.items[0].answered, 1);
    await answer(a.STUDENT, quizId, [1]);
    await Promise.all([
      answer(a.STUDENT, tracked.blocks[2].id, [0, 1]),
      answer(a.STUDENT, tracked.blocks[3].id, [1, 0]),
    ]);
    await answer(a.STUDENT, tracked.blocks[4].id, [0, 1]);
    report = await call('get', reportPath, a.TEACHER);
    assert.deepEqual(
      [
        report.items[0].answered,
        report.items[0].correct,
        report.items[0].incorrect,
      ],
      [6, 5, 1],
    );
    assert.ok(report.items[0].lastSubmittedAt);
    assert.equal(
      (await shared('/' + tracked.id, a.STUDENT)).progress.answered,
      6,
    );
    const snapshot = await request(http)
      .get('/portal/snapshot')
      .auth(a.STUDENT, { type: 'bearer' });
    assert.equal(snapshot.status, 200);
    assert.ok(
      !snapshot.body.data.records.some((r) => r.kind === 'lesson-progress'),
    );
    await call('put', '/' + tracked.id, a.TEACHER, {
      ...trackedInput,
      revision: 1,
    });
    assert.equal(
      (await call('get', reportPath, a.TEACHER)).items[0].answered,
      0,
    );
    await answer(a.STUDENT, quizId, [1], 1, 409);
    await answer(a.STUDENT, quizId, [1], 2);
    await call('put', '/' + tracked.id, a.TEACHER, {
      ...trackedInput,
      status: 'draft',
      revision: 2,
    });
    await answer(a.STUDENT, quizId, [1], 3, 404);
    await call('delete', '/' + tracked.id, a.TEACHER);
    assert.ok(
      (await shared('', a.STUDENT)).items.some((r) => r.id === plan.id),
    );
    assert.deepEqual(
      (await shared('/' + plan.id, a.STUDENT)).blocks,
      input.blocks,
    );
    await shared('/' + plan.id, a.OUTSIDER, 404);
    await shared('/' + plan.id, b.STUDENT, 404);
    assert.equal((await shared('', a.OUTSIDER)).items.length, 0);
    assert.equal((await shared('', b.STUDENT)).items.length, 0);
    // Bản nháp và e-learning chưa giao không xuất hiện trong giáo án của lớp.
    assert.ok(
      !(await shared('', a.STUDENT)).items.some((r) => r.id === ePlan.id),
    );
    const sharedImage = await call(
      'post',
      '',
      a.TEACHER,
      {
        ...input,
        appearance: {
          ...appearance,
          background: 'image',
          backgroundFileId: imageId,
        },
      },
      201,
    );
    await imageGet(a.STUDENT, 200);
    await call('put', '/' + sharedImage.id, a.TEACHER, {
      ...input,
      status: 'draft',
      revision: 1,
      appearance: {
        ...appearance,
        background: 'image',
        backgroundFileId: imageId,
      },
    });
    await shared('/' + sharedImage.id, a.STUDENT, 404);
    await imageGet(a.STUDENT, 403);
    await call('put', '/' + sharedImage.id, a.TEACHER, {
      ...input,
      revision: 2,
      appearance: {
        ...appearance,
        background: 'image',
        backgroundFileId: imageId,
      },
    });
    await shared('/' + sharedImage.id, a.STUDENT);
    // Chuyển lớp thu hồi quyền của học viên lớp cũ ngay lập tức.
    await call('put', '/' + sharedImage.id, a.TEACHER, {
      ...input,
      classId: otherClass.id,
      revision: 3,
    });
    await shared('/' + sharedImage.id, a.STUDENT, 404);
    await call('delete', '/' + sharedImage.id, a.TEACHER);
    await shared('/' + sharedImage.id, a.STUDENT, 404);
    const path = '/' + plan.id;
    const loaded = await call('get', path, a.TEACHER);
    assert.deepEqual(loaded.blocks, input.blocks);
    checks++;
    const listed = (await call('get', '', a.TEACHER)).items;
    assert.equal(listed.length, 1);
    assert.equal(listed[0].blockCount, input.blocks.length);
    assert.equal(listed[0].duration, input.duration);
    assert.equal(listed[0].grade, input.grade);
    checks++;
    for (const token of [second, b.TEACHER]) {
      await call('get', path, token, null, 404);
      await call(
        'put',
        path,
        token,
        { ...input, revision: 1 },
        token === second ? 404 : 403,
      );
      await call('delete', path, token, null, 404);
      assert.equal((await call('get', '', token)).items.length, 0);
      checks++;
    }
    await call('put', path, a.TEACHER, input, 409);
    const changed = await call('put', path, a.TEACHER, {
      ...input,
      revision: 1,
      blocks: [...input.blocks].reverse(),
    });
    assert.equal(changed.revision, 2);
    assert.equal(changed.blocks[0].type, 'ordering');
    checks++;
    for (const token of [a.TEACHER, second, a.STUDENT]) {
      const snapshot = await request(http)
        .get('/portal/snapshot')
        .auth(token, { type: 'bearer' });
      assert.equal(snapshot.status, 200, JSON.stringify(snapshot.body));
      assert.ok(!snapshot.body.data.records.some((r) => r.id === plan.id));
      checks++;
    }
    const genericDelete = await request(http)
      .delete('/portal/records/' + plan.id)
      .auth(second, { type: 'bearer' });
    assert.equal(genericDelete.status, 403);
    checks++;
    const clone = await call(
      'post',
      '',
      a.TEACHER,
      { ...input, title: 'Copy' },
      201,
    );
    await call('delete', '/' + clone.id, a.TEACHER);
    await call('delete', path, a.TEACHER);
    await call('get', path, a.TEACHER, null, 404);
    assert.equal((await call('get', '', a.TEACHER)).items.length, 0);
    checks++;
    console.log(
      JSON.stringify({
        passed: checks,
        engine: 'PostgreSQL/PGlite + TypeORM + Nest HTTP + RLS',
        productionDatabaseTouched: false,
      }),
    );
  } finally {
    for (const client of progressSockets) client.close();
    if (app) await app.close();
    if (db?.isInitialized) await db.destroy();
    await socket.stop();
    await embedded.close();
    if (
      dir &&
      resolve(dir).startsWith(resolve(tmpdir()) + require('node:path').sep) &&
      require('node:path').basename(dir).startsWith('di-ichi-library-test-')
    )
      await rm(dir, { recursive: true, force: true });
    if (oldSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldSecret;
    if (oldDir === undefined) delete process.env.LIBRARY_UPLOAD_DIR;
    else process.env.LIBRARY_UPLOAD_DIR = oldDir;
    if (oldPortalDir === undefined) delete process.env.PORTAL_UPLOAD_DIR;
    else process.env.PORTAL_UPLOAD_DIR = oldPortalDir;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

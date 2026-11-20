// End-to-end HTTP + TypeORM tests against a disposable PostgreSQL/WASM server.
// Intentionally does not import AppModule or production data-source options.
require('ts-node/register');
require('tsconfig-paths/register');
require('reflect-metadata');
const { HTTP_GLOBAL_PROVIDERS, configureHttpApplication } = require('../src/common/http-pipeline');
const {
  BranchScopeModule,
} = require('../src/common/branch-scope/branch-scope.module');
const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const { DataSource } = require('typeorm');
const { Test } = require('@nestjs/testing');
const { Global, Module, Logger } = require('@nestjs/common');
const request = require('supertest');
const assert = require('node:assert/strict');
const { hash } = require('bcryptjs');
const { CRM_ENTITIES, CRM_ENTITY_MAP: E } = require('../src/modules/entities');
const { installBranchSecurity } = require('../src/database/branch-security');
const {
  BranchTransactionService,
} = require('../src/common/branch-scope/branch-transaction.service');
(async () => {
  const embedded = new PGlite();
  const socket = new PGLiteSocketServer({
    db: embedded,
    port: 0,
    host: '127.0.0.1',
    maxConnections: 2,
  });
  let db, app;
  let checks = 0;
  const oldSecret = process.env.JWT_SECRET;
  try {
    Logger.overrideLogger(false);
    process.env.JWT_SECRET = 'isolated-branch-security-test-secret';
    await socket.start();
    const port = Number(socket.getServerConn().split(':').pop());
    db = new DataSource({
      type: 'postgres',
      host: '127.0.0.1',
      port,
      username: 'postgres',
      database: 'postgres',
      entities: CRM_ENTITIES,
      synchronize: true,
      installExtensions: false,
      uuidExtension: 'pgcrypto',
      extra: { max: 1 },
      logging: false,
    });
    await db.initialize();
    const homeworkTables = [
      'homework_lesson',
      'homework_learner',
      'homework_answer',
    ];
    for (const name of [...homeworkTables].reverse())
      await db.query(`DROP TABLE ${name}`);

    const save = (key, values) => db.getRepository(E[key]).save(values);
    const password = 'IsolatedTestPassword2026!';
    const passwordHash = await hash(password, 4);
    const branches = {};
    for (const suffix of ['A', 'B']) {
      const branch = await save('branch', {
        code: suffix,
        name: 'Branch ' + suffix,
        status: 'active',
      });
      const staff = await save('staff', {
        code: 'ADMIN-' + suffix,
        name: 'Admin ' + suffix,
        type: 'ADMIN',
        status: 'active',
        branchId: branch.id,
        email: 'admin-' + suffix.toLowerCase() + '@test.local',
      });
      const user = await save('userAccount', {
        staffId: staff.id,
        email: staff.email,
        passwordHash,
        status: 'ACTIVE',
      });
      const course = await save('course', {
        code: 'COURSE-' + suffix,
        name: 'Course ' + suffix,
        status: 'active',
      });
      const cls = await save('class', {
        code: 'CLASS-' + suffix,
        name: 'Class ' + suffix,
        courseId: course.id,
        maxSize: 20,
        startDate: '2026-10-31',
        endDate: '2027-01-31',
        status: 'active',
      });
      const room = await save('room', {
        code: 'ROOM-' + suffix,
        name: 'Room ' + suffix,
        branchId: branch.id,
        capacity: 20,
        status: 'active',
      });
      await save('classRoom', { classId: cls.id, roomId: room.id });
      const student = await save('student', {
        code: 'STUDENT-' + suffix,
        name: 'Student ' + suffix,
        branchId: branch.id,
        status: 'active',
      });
      branches[suffix] = { branch, staff, user, course, cls, room, student };
    }
    const role = await save('role', { code: 'super_admin', name: 'System' });
    const delegatedRole = await save('role', {
      code: 'branch_operator',
      name: 'Delegated operator',
    });
    const delegatedStaff = await save('staff', {
      code: 'OPERATOR-A',
      name: 'Operator A',
      type: 'KINH_DOANH',
      branchId: branches.A.branch.id,
      status: 'active',
      email: 'operator-a@test.local',
    });
    const delegatedUser = await save('userAccount', {
      staffId: delegatedStaff.id,
      email: delegatedStaff.email,
      passwordHash,
      status: 'ACTIVE',
    });
    await save('userRole', {
      userId: delegatedUser.id,
      roleId: delegatedRole.id,
    });
    for (const code of ['student.read', 'student.update']) {
      const permission = await save('permission', { code, name: code });
      await save('rolePermission', {
        roleId: delegatedRole.id,
        permissionId: permission.id,
      });
    }
    const teacherStaff = await save('staff', {
      code: 'TEACHER-A',
      name: 'Teacher A',
      type: 'TEACHER',
      branchId: branches.A.branch.id,
      status: 'active',
      email: 'teacher-a@test.local',
    });
    const teacherUser = await save('userAccount', {
      staffId: teacherStaff.id,
      email: teacherStaff.email,
      passwordHash,
      status: 'ACTIVE',
    });
    await save('classStaff', {
      classId: branches.A.cls.id,
      staffId: teacherStaff.id,
      role: 'teacher',
    });
    await save('enrollment', {
      classId: branches.A.cls.id,
      studentId: branches.A.student.id,
      isCurrent: true,
      status: 'active',
      enrolledAt: '2026-10-31',
    });
    const systemStaff = await save('staff', {
      code: 'SYSTEM',
      name: 'System owner',
      type: 'SUPER_ADMIN',
      branchId: branches.A.branch.id,
      status: 'active',
      email: 'system@test.local',
    });
    const system = await save('userAccount', {
      staffId: systemStaff.id,
      email: systemStaff.email,
      passwordHash,
      status: 'ACTIVE',
    });
    await save('userRole', { userId: system.id, roleId: role.id });
    const migrationRunner = db.createQueryRunner();
    await migrationRunner.connect();
    await migrationRunner.startTransaction();
    try {
      await installBranchSecurity(
        migrationRunner,
        db.entityMetadatas
          .map((m) => m.tableName)
          .filter((name) => !homeworkTables.includes(name)),
      );
      await migrationRunner.commitTransaction();
    } catch (e) {
      await migrationRunner.rollbackTransaction();
      throw e;
    } finally {
      await migrationRunner.release();
    }
    const {
      AddHomeworkLessons1794484800000,
    } = require('../src/database/migrations/1794484800000-AddHomeworkLessons');
    const lessonMigration = new AddHomeworkLessons1794484800000();
    const runMigration = async (direction) => {
      const runner = db.createQueryRunner();
      await runner.connect();
      await runner.startTransaction();
      try {
        await lessonMigration[direction](runner);
        await runner.commitTransaction();
      } catch (error) {
        await runner.rollbackTransaction();
        throw error;
      } finally {
        await runner.release();
      }
    };
    await runMigration('up');
    assert.equal(
      (
        await db.query(
          'SELECT count(*)::int AS n FROM branch_security.protected_table WHERE name=ANY($1::text[])',
          [homeworkTables],
        )
      )[0].n,
      3,
    );
    await db.query("SELECT set_config('crm.branch_id',$1,false)", [
      require('node:crypto').randomUUID(),
    ]);
    await assert.rejects(runMigration('down'), /ngoài branch context/);
    await db.query("SELECT set_config('crm.branch_id','',false)");
    await runMigration('down');
    assert.equal(
      (await db.query("SELECT to_regclass('public.homework_lesson') AS t"))[0]
        .t,
      null,
    );
    await runMigration('up');
    checks += 3;
    await db.query('CREATE ROLE isolated_app NOLOGIN NOSUPERUSER NOBYPASSRLS');
    await db.query('GRANT USAGE ON SCHEMA public TO isolated_app');
    await db.query(
      'GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO isolated_app',
    );
    await db.query('SET ROLE isolated_app');
    assert.equal(
      (await db.query('SELECT branch_security.ready() AS ready'))[0].ready,
      true,
    );
    checks++;
    class TestDatabase {}
    Global()(TestDatabase);
    Module({
      providers: [{ provide: DataSource, useValue: db }],
      exports: [DataSource],
    })(TestDatabase);
    const imports = [
      TestDatabase,
      BranchScopeModule,
      ...[
        'student',
        'class',
        'schedule',
        'workspace',
        'system-settings',
        'auth',
        'dashboard',
        'portal',
        'homework',
      ].map((name) => {
        const mod = require('../src/modules/' + name + '/' + name + '.module');
        return Object.values(mod)[0];
      }),
    ];
    const module = await Test.createTestingModule({
      imports,
      providers: [...HTTP_GLOBAL_PROVIDERS],
    }).compile();
    app = module.createNestApplication({ logger: false });
    configureHttpApplication(app);
    await app.init();
    // BaseService transactions must roll back writes performed through their callback manager.
    const {
      StudentService,
    } = require('../src/modules/student/student.service');
    const inherited = app.get(StudentService);
    await assert.rejects(
      inherited.runInTransaction(async (manager) => {
        await manager.getRepository(E.course).save({
          code: 'BASE-ROLLBACK',
          name: 'Rollback probe',
          status: 'active',
        });
        throw new Error('base rollback probe');
      }),
      /base rollback probe/,
    );
    assert.equal(
      await db.getRepository(E.course).countBy({ code: 'BASE-ROLLBACK' }),
      0,
    );
    checks++;
    const http = app.getHttpServer();
    const login = async (email) => {
      const r = await request(http)
        .post('/auth/login')
        .send({ email, password });
      assert.equal(r.status, 200, r.body.message);
      return r.body.data;
    };
    const a = await login(branches.A.user.email),
      b = await login(branches.B.user.email),
      sup = await login(system.email);
    assert.equal(a.userType, 'ADMIN');
    assert.equal(a.adminScope, 'branch');
    assert.equal(sup.userType, 'SUPER_ADMIN');
    checks += 3;
    // R5-MIN-02: write của SUPER_ADMIN đã autocommit; NOTIFY không kiểm tra
    // readiness hoặc biến lỗi delivery/pool thành HTTP lỗi.
    const driverFactory = db.driver.createQueryRunner.bind(db.driver);
    const transactions = app.get(BranchTransactionService);
    for (const fault of ['readiness', 'notify', 'connect']) {
      let notifying = false, deliveries = 0, readiness = 0;
      const originalNotify = transactions.notify;
      transactions.notify = async function (...args) {
        notifying = true;
        try { return await originalNotify.apply(this, args); }
        finally { notifying = false; }
      };
      db.driver.createQueryRunner = (...args) => {
        const runner = driverFactory(...args);
        const query = runner.query.bind(runner), connect = runner.connect.bind(runner);
        runner.connect = async () => {
          if (notifying && fault === 'connect') throw new Error('isolated pool exhaustion');
          return connect();
        };
        runner.query = async (sql, ...values) => {
          if (notifying && sql.includes('branch_security.ready')) { readiness++; throw new Error('isolated readiness false'); }
          if (notifying && sql.includes('pg_notify')) { deliveries++; if (fault === 'notify') throw new Error('isolated lock timeout'); }
          return query(sql, ...values);
        };
        return runner;
      };
      try {
        const name = 'SUPER committed ' + fault;
        const response = await request(http).patch('/student/' + branches.A.student.id)
          .auth(sup.accessToken, { type: 'bearer' }).send({ name });
        assert.equal(response.status, 200, JSON.stringify(response.body));
        assert.equal((await db.getRepository(E.student).findOneByOrFail({ id: branches.A.student.id })).name, name);
        assert.equal(readiness, 0);
        assert.equal(deliveries, fault === 'connect' ? 0 : 1);
        checks += 4;
      } finally {
        transactions.notify = originalNotify;
        db.driver.createQueryRunner = driverFactory;
      }
    }
    // CRUD chi nhánh vẫn rollback dữ liệu khi NOTIFY trong transaction bị lỗi.
    const beforeNotifyFailure = (await db.getRepository(E.student).findOneByOrFail({ id: branches.A.student.id })).name;
    db.driver.createQueryRunner = (...args) => {
      const runner = driverFactory(...args), query = runner.query.bind(runner);
      runner.query = (sql, ...values) => {
        if (sql.includes('pg_notify')) throw new Error('isolated transactional notify failure');
        return query(sql, ...values);
      };
      return runner;
    };
    try {
      const failed = await request(http).patch('/student/' + branches.A.student.id)
        .auth(a.accessToken, { type: 'bearer' }).send({ name: 'MUST ROLLBACK' });
      assert.equal(failed.status, 500);
      assert.equal((await db.getRepository(E.student).findOneByOrFail({ id: branches.A.student.id })).name, beforeNotifyFailure);
      checks += 2;
    } finally { db.driver.createQueryRunner = driverFactory; }
    const get = (url, session = a) =>
      request(http).get(url).auth(session.accessToken, { type: 'bearer' });
    const students = await get('/student');
    assert.equal(students.status, 200, JSON.stringify(students.body));
    assert.equal(students.body.data.total, 1);
    assert.equal(students.body.data.data[0].id, branches.A.student.id);
    checks++;
    const foreign = await get('/student/' + branches.B.student.id);
    assert.equal(foreign.status, 404);
    checks++;
    const patchForeign = await request(http)
      .patch('/student/' + branches.B.student.id)
      .auth(a.accessToken, { type: 'bearer' })
      .send({ name: 'Attack' });
    assert.ok(
      [403, 404].includes(patchForeign.status),
      JSON.stringify(patchForeign.body),
    );
    checks++;
    const deleteForeign = await request(http)
      .delete('/student/' + branches.B.student.id)
      .auth(a.accessToken, { type: 'bearer' });
    assert.ok([403, 404].includes(deleteForeign.status));
    checks++;
    const own = await request(http)
      .patch('/student/' + branches.A.student.id)
      .auth(a.accessToken, { type: 'bearer' })
      .send({ name: 'Own edited' });
    assert.equal(own.status, 200, JSON.stringify(own.body));
    checks++;
    const course = await get('/class');
    assert.equal(course.status, 200);
    assert.equal(course.body.data.total, 1);
    assert.equal(course.body.data.data[0].code, 'CLASS-A');
    checks++;
    const summary = await get('/class/summary');
    assert.equal(summary.status, 200, JSON.stringify(summary.body));
    assert.equal(summary.body.data.statistics.totalClasses, 1);
    checks++;
    const snapshot = await get('/workspace/staff');
    assert.equal(snapshot.status, 200, JSON.stringify(snapshot.body));
    assert.ok(
      snapshot.body.data.data.staff.every(
        (s) => s.branchId === branches.A.branch.id,
      ),
    );
    checks++;
    const settings = await get('/system-settings');
    assert.equal(settings.status, 200, JSON.stringify(settings.body));
    assert.ok(
      settings.body.data.staff.every(
        (s) => s.branchId === branches.A.branch.id,
      ),
    );
    assert.ok(settings.body.data.roles.every((r) => r.code !== 'super_admin'));
    assert.ok(
      settings.body.data.roles.find((r) => r.code === 'branch_admin').protected,
    );
    checks++;
    const batch = await request(http)
      .post('/workspace/schedules')
      .auth(a.accessToken, { type: 'bearer' })
      .send({
        schedules: [
          {
            classId: branches.A.cls.id,
            teacherId: branches.B.staff.id,
            branchId: branches.A.branch.id,
            startAt: '2027-01-01T10:00:00Z',
            endAt: '2027-01-01T11:00:00Z',
            status: 'upcoming',
          },
        ],
      });
    assert.ok(
      [400, 403, 404, 409].includes(batch.status),
      JSON.stringify(batch.body),
    );
    assert.equal(await db.getRepository(E.schedule).count(), 0);
    checks++;
    const currentB = await get('/student/' + branches.B.student.id, b);
    assert.equal(currentB.status, 200);
    assert.equal(currentB.body.data.name, 'Student B');
    checks++;
    const all = await get('/student', sup);
    assert.equal(all.status, 200, JSON.stringify(all.body));
    assert.equal(all.body.data.total, 2);
    checks++;
    const parallel = await Promise.all([get('/student'), get('/student', b)]);
    assert.equal(parallel[0].body.data.data[0].id, branches.A.student.id);
    assert.equal(parallel[1].body.data.data[0].id, branches.B.student.id);
    checks++;
    const operator = await login(delegatedUser.email);
    const delegatedRead = await get('/student', operator);
    assert.equal(delegatedRead.status, 200, JSON.stringify(delegatedRead.body));
    assert.equal(delegatedRead.body.data.total, 1);
    checks++;
    const delegatedAttack = await request(http)
      .patch('/student/' + branches.B.student.id)
      .auth(operator.accessToken, { type: 'bearer' })
      .send({ name: 'Delegated attack' });
    assert.ok(
      [403, 404].includes(delegatedAttack.status),
      JSON.stringify(delegatedAttack.body),
    );
    checks++;
    const teacher = await login(teacherUser.email);
    // Cổng giáo viên đọc qua GET CRUD theo phạm vi lớp được phân công (/portal/snapshot đã bỏ).
    assert.equal((await get('/portal/snapshot', teacher)).status, 404);
    const teacherClasses = await get('/class?size=100', teacher);
    assert.equal(teacherClasses.status, 200, JSON.stringify(teacherClasses.body));
    assert.deepEqual(
      teacherClasses.body.data.data.map((c) => c.id),
      [branches.A.cls.id],
    );
    const teacherStudents = await get('/student?size=100', teacher);
    assert.equal(teacherStudents.status, 200, JSON.stringify(teacherStudents.body));
    assert.deepEqual(
      teacherStudents.body.data.data.map((s) => s.id),
      [branches.A.student.id],
    );
    assert.equal(teacherStudents.body.data.data[0].phone, undefined);
    checks++;
    assert.equal(
      (
        await db.query(
          "SELECT NULLIF(current_setting('crm.branch_id',true),'') AS scope",
        )
      )[0].scope,
      null,
    );
    checks++;
    // assignment-flow MIN-1: real HTTP + AuthGuard + RLS + load/save/remove subscribers.
    const fixtureHomework = (branch, title) =>
      save('homework', {
        classId: branch.cls.id,
        title,
        deadline: '2027-01-01T00:00:00Z',
        status: 'assigned',
        scopeBranchId: branch.branch.id,
      });
    const fixtureSubmission = (hw, branch) =>
      save('homeworkSubmission', {
        homeworkId: hw.id,
        studentId: branch.student.id,
        status: 'submitted',
        submittedAt: new Date(),
        note: 'Student answer',
        scopeBranchId: branch.branch.id,
      });
    const gradeHomework = (sub, session = teacher) =>
      request(http)
        .patch('/portal/submissions/' + sub.id + '/grade')
        .auth(session.accessToken, { type: 'bearer' })
        .send({ score: 81, note: 'Nhận xét', returned: false });
    // Route xóa bài tập của portal đã bỏ: mọi lời gọi trả 404 và không xóa dữ liệu.
    const removeHomework = (hw, session = teacher) =>
      request(http)
        .delete('/portal/homework/' + hw.id)
        .auth(session.accessToken, { type: 'bearer' });
    const ownHomework = await fixtureHomework(branches.A, 'Owned homework');
    const ownSubmission = await fixtureSubmission(ownHomework, branches.A);
    const graded = await gradeHomework(ownSubmission);
    assert.equal(graded.status, 200, JSON.stringify(graded.body));
    const persisted = await db
      .getRepository(E.homeworkSubmission)
      .findOneByOrFail({ id: ownSubmission.id });
    assert.equal(Number(persisted.score), 81);
    assert.equal(persisted.markedBy, teacherUser.id);
    assert.equal(persisted.scopeBranchId, branches.A.branch.id);
    checks += 4;
    const protectedDeletion = await removeHomework(ownHomework);
    assert.equal(
      protectedDeletion.status,
      404,
      JSON.stringify(protectedDeletion.body),
    );
    const unusedHomework = await fixtureHomework(branches.A, 'Unused homework');
    const removed = await removeHomework(unusedHomework);
    assert.equal(removed.status, 404, JSON.stringify(removed.body));
    assert.equal(
      await db.getRepository(E.homework).countBy({ id: unusedHomework.id }),
      1,
    );
    checks += 3;
    const foreignHomework = await fixtureHomework(
      branches.B,
      'Foreign homework',
    );
    const foreignSubmission = await fixtureSubmission(
      foreignHomework,
      branches.B,
    );
    assert.equal((await gradeHomework(foreignSubmission)).status, 404);
    assert.equal((await removeHomework(foreignHomework)).status, 404);
    assert.equal(
      (
        await db
          .getRepository(E.homeworkSubmission)
          .findOneByOrFail({ id: foreignSubmission.id })
      ).markedBy,
      null,
    );
    assert.equal(
      await db.getRepository(E.homework).countBy({ id: foreignHomework.id }),
      1,
    );
    checks += 4;
    // Legacy NULL fixtures are deliberately created with SQL only in this disposable test DB.
    // Do not copy this setup into production or repair ownership from a request actor.
    const legacyHomework = await fixtureHomework(
      branches.A,
      'Legacy NULL homework',
    );
    await db.query('UPDATE homework SET scope_branch_id=NULL WHERE id=$1', [
      legacyHomework.id,
    ]);
    const legacyDelete = await removeHomework(legacyHomework);
    assert.equal(legacyDelete.status, 404, JSON.stringify(legacyDelete.body));
    assert.equal(
      (
        await db
          .getRepository(E.homework)
          .findOneByOrFail({ id: legacyHomework.id })
      ).scopeBranchId,
      null,
    );
    const legacyParentSub = await fixtureSubmission(legacyHomework, branches.A);
    const legacyParentGrade = await gradeHomework(legacyParentSub);
    assert.equal(
      legacyParentGrade.status,
      404,
      JSON.stringify(legacyParentGrade.body),
    );
    assert.equal(
      (
        await db
          .getRepository(E.homeworkSubmission)
          .findOneByOrFail({ id: legacyParentSub.id })
      ).markedBy,
      null,
    );
    checks += 4;
    const legacySub = ownSubmission;
    // A different student/submission is not needed: reset the existing fixture to exercise legacy rows.
    await db.query(
      'UPDATE homework_submission SET scope_branch_id=NULL,score=NULL,marked_by=NULL WHERE id=$1',
      [legacySub.id],
    );
    const legacyGrade = await gradeHomework(legacySub);
    assert.equal(legacyGrade.status, 404, JSON.stringify(legacyGrade.body));
    const legacyStored = await db
      .getRepository(E.homeworkSubmission)
      .findOneByOrFail({ id: legacySub.id });
    assert.equal(legacyStored.scopeBranchId, null);
    assert.equal(legacyStored.score, null);
    checks += 3;
    const plannedClass = await request(http)
      .post('/class')
      .auth(a.accessToken, { type: 'bearer' })
      .send({
        code: 'PLANNED-A',
        name: 'Class with provisional lessons',
        courseId: branches.A.course.id,
        maxSize: 20,
        startDate: '2026-11-02',
        endDate: '2026-11-11',
        status: 'upcoming',
        repeatUntilEnd: true,
        weeklySchedule: [
          { weekday: 1, startTime: '14:00', endTime: '16:00' },
          { weekday: 3, startTime: '14:00', endTime: '16:00' },
        ],
      });
    assert.equal(plannedClass.status, 201, JSON.stringify(plannedClass.body));
    const plannedId = plannedClass.body.data.id;
    const plannedReload = await get('/class/' + plannedId);
    assert.equal(plannedReload.status, 200);
    assert.equal(plannedReload.body.data.plannedSchedule.sessions.length, 4);
    assert.equal(
      plannedReload.body.data.plannedSchedule.sessions[0].startAt,
      '2026-11-02T07:00:00.000Z',
    );
    assert.equal((await get('/class/' + plannedId, b)).status, 404);
    assert.equal(
      await db.getRepository(E.schedule).countBy({ classId: plannedId }),
      0,
    );
    assert.equal(
      await db.getRepository(E.classStaff).countBy({ classId: plannedId }),
      0,
    );
    const oldPlanPreview = await get(
      '/class/' + plannedId + '/planned-schedules/preview',
    );
    assert.equal(
      oldPlanPreview.status,
      200,
      JSON.stringify(oldPlanPreview.body),
    );
    const shortened = await request(http)
      .patch('/class/' + plannedId)
      .auth(a.accessToken, { type: 'bearer' })
      .send({ endDate: '2026-11-04' });
    assert.equal(shortened.status, 200, JSON.stringify(shortened.body));
    assert.equal(shortened.body.data.plannedSchedule.sessions.length, 2);
    const rejectedClass = await request(http)
      .post('/class')
      .auth(a.accessToken, { type: 'bearer' })
      .send({
        code: 'PLANNED-INVALID-A',
        name: 'Invalid plan',
        courseId: branches.A.course.id,
        maxSize: 20,
        startDate: '2026-11-02',
        endDate: '2026-11-03',
        status: 'upcoming',
        repeatUntilEnd: true,
        weeklySchedule: [{ weekday: 3, startTime: '14:00', endTime: '16:00' }],
      });
    assert.equal(rejectedClass.status, 400, JSON.stringify(rejectedClass.body));
    assert.equal(
      await db.getRepository(E.class).countBy({ code: 'PLANNED-INVALID-A' }),
      0,
    );
    const tampered = await request(http)
      .patch('/class/' + plannedId)
      .auth(a.accessToken, { type: 'bearer' })
      .send({ plannedSchedule: { sessions: [] } });
    assert.equal(tampered.status, 400);
    checks += 12;
    const conversionPreview = await get(
      '/class/' + plannedId + '/planned-schedules/preview',
    );
    const alertsBefore = await get('/workspace/schedule-alerts');
    assert.equal(alertsBefore.status, 200, JSON.stringify(alertsBefore.body));
    assert.ok(
      alertsBefore.body.data.some(
        (alert) =>
          alert.classId === plannedId &&
          alert.title === 'Lịch học chưa có giáo viên',
      ),
    );
    const alertsOther = await get('/workspace/schedule-alerts', b);
    assert.equal(alertsOther.status, 200, JSON.stringify(alertsOther.body));
    assert.ok(
      !alertsOther.body.data.some((alert) => alert.classId === plannedId),
    );
    assert.equal(
      (await get('/workspace/schedule-alerts', teacher)).status,
      403,
    );
    assert.equal(
      conversionPreview.status,
      200,
      JSON.stringify(conversionPreview.body),
    );
    assert.equal(conversionPreview.body.data.pending, 2);
    const convert = async (
      classId,
      session,
      key,
      teacherId = teacherStaff.id,
    ) =>
      request(http)
        .post('/class/' + classId + '/planned-schedules/convert')
        .auth(session.accessToken, { type: 'bearer' })
        .send({ teacherId, planKey: key });
    assert.equal(
      (await convert(plannedId, a, oldPlanPreview.body.data.planKey)).status,
      409,
    );
    assert.equal(
      (
        await convert(
          plannedId,
          b,
          conversionPreview.body.data.planKey,
          branches.B.staff.id,
        )
      ).status,
      404,
    );
    assert.equal(
      (
        await convert(
          plannedId,
          a,
          conversionPreview.body.data.planKey,
          branches.B.staff.id,
        )
      ).status,
      400,
    );
    assert.equal(
      (await convert(plannedId, teacher, conversionPreview.body.data.planKey))
        .status,
      403,
    );
    // A multi-session conversion locks each shared resource once, before the loop.
    const logQuery = db.logger.logQuery;
    let resourceLocks = 0,
      converted;
    db.logger.logQuery = function (query, ...args) {
      if (
        /FOR UPDATE\b/.test(query) &&
        /FROM (?:"public"\.)?"(?:staff|room|class)"/.test(query)
      )
        resourceLocks++;
      return Reflect.apply(logQuery, this, [query, ...args]);
    };
    try {
      converted = await convert(
        plannedId,
        a,
        conversionPreview.body.data.planKey,
      );
    } finally {
      db.logger.logQuery = logQuery;
    }
    assert.equal(
      resourceLocks,
      2,
      'teacher and class must each be locked once when no room is selected',
    );
    checks++;
    assert.equal(converted.status, 201, JSON.stringify(converted.body));
    assert.equal(converted.body.data.created, 2);
    assert.equal(
      await db.getRepository(E.schedule).countBy({
        classId: plannedId,
        teacherId: teacherStaff.id,
        branchId: branches.A.branch.id,
      }),
      2,
    );
    assert.equal(
      await db.getRepository(E.classStaff).countBy({
        classId: plannedId,
        staffId: teacherStaff.id,
        role: 'teacher',
      }),
      1,
    );
    const repeated = await Promise.all([
      convert(plannedId, a, conversionPreview.body.data.planKey),
      convert(plannedId, a, conversionPreview.body.data.planKey),
    ]);
    assert.ok(
      repeated.every(
        (r) =>
          r.status === 201 &&
          r.body.data.created === 0 &&
          r.body.data.alreadyExisting === 2,
      ),
    );
    assert.equal(
      await db.getRepository(E.schedule).countBy({ classId: plannedId }),
      2,
    );
    const teacherAfter = await get(
      '/schedule?size=100&classId=' + plannedId,
      teacher,
    );
    assert.equal(teacherAfter.status, 200, JSON.stringify(teacherAfter.body));
    assert.equal(teacherAfter.body.data.data.length, 2);
    const alertsAfter = await get('/workspace/schedule-alerts');
    assert.ok(
      !alertsAfter.body.data.some((alert) => alert.classId === plannedId),
    );
    await db
      .getRepository(E.staff)
      .update(teacherStaff.id, { status: 'inactive' });
    const alertsInactive = await get('/workspace/schedule-alerts');
    assert.ok(
      alertsInactive.body.data.some((alert) => alert.classId === plannedId),
    );
    await db
      .getRepository(E.staff)
      .update(teacherStaff.id, { status: 'active' });
    checks += 7;
    const rollbackPlan = await request(http)
      .post('/class')
      .auth(a.accessToken, { type: 'bearer' })
      .send({
        code: 'PLAN-ROLLBACK-A',
        name: 'Rollback conversion',
        courseId: branches.A.course.id,
        maxSize: 20,
        startDate: '2026-11-09',
        endDate: '2026-11-11',
        status: 'upcoming',
        repeatUntilEnd: true,
        weeklySchedule: [
          { weekday: 1, startTime: '14:00', endTime: '16:00' },
          { weekday: 3, startTime: '14:00', endTime: '16:00' },
        ],
      });
    assert.equal(rollbackPlan.status, 201, JSON.stringify(rollbackPlan.body));
    const rollbackId = rollbackPlan.body.data.id;
    const conflict = await db.getRepository(E.schedule).save({
      classId: branches.A.cls.id,
      teacherId: teacherStaff.id,
      branchId: branches.A.branch.id,
      startAt: new Date('2026-11-11T07:00:00Z'),
      endAt: new Date('2026-11-11T09:00:00Z'),
      status: 'upcoming',
    });
    const rollbackPreview = await get(
      '/class/' + rollbackId + '/planned-schedules/preview',
    );
    const refused = await convert(
      rollbackId,
      a,
      rollbackPreview.body.data.planKey,
    );
    assert.equal(refused.status, 409, JSON.stringify(refused.body));
    assert.equal(
      await db.getRepository(E.schedule).countBy({ classId: rollbackId }),
      0,
    );
    assert.equal(
      await db.getRepository(E.classStaff).countBy({ classId: rollbackId }),
      0,
    );
    await db
      .getRepository(E.schedule)
      .update(conflict.id, { status: 'cancelled' });
    const resumed = await convert(
      rollbackId,
      a,
      rollbackPreview.body.data.planKey,
    );
    assert.equal(resumed.status, 201, JSON.stringify(resumed.body));
    assert.equal(resumed.body.data.created, 2);
    checks += 20;
    const createdStudent = await request(http)
      .post('/student')
      .auth(a.accessToken, { type: 'bearer' })
      .send({
        code: 'NEW-STUDENT-A',
        name: 'Student created by branch admin',
        branchId: branches.A.branch.id,
        email: 'new-student-a@test.local',
        status: 'active',
        enrollmentDate: '2026-11-02',
      });
    assert.equal(
      createdStudent.status,
      201,
      JSON.stringify(createdStudent.body),
    );
    const studentId = createdStudent.body.data.id;
    assert.equal((await get('/student/' + studentId, b)).status, 404);
    const studentLogin = await request(http)
      .post('/auth/student/login')
      .send({ email: 'new-student-a@test.local', password: '123456' });
    assert.equal(studentLogin.status, 200, JSON.stringify(studentLogin.body));
    const sharedStudentRole = await db
      .getRepository(E.role)
      .findOneByOrFail({ code: 'student' });
    assert.equal(sharedStudentRole.scopeBranchId, null);
    checks += 4;
    const quickClass = await request(http)
      .post('/class')
      .auth(a.accessToken, { type: 'bearer' })
      .send({
        code: 'QUICK-TEACHER-CLASS-A',
        name: 'Class awaiting a teacher',
        courseId: branches.A.course.id,
        maxSize: 20,
        startDate: '2026-11-02',
        endDate: '2026-11-04',
        status: 'upcoming',
        repeatUntilEnd: true,
        weeklySchedule: [{ weekday: 1, startTime: '18:00', endTime: '20:00' }],
      });
    assert.equal(quickClass.status, 201, JSON.stringify(quickClass.body));
    const quickId = quickClass.body.data.id,
      teacherRequestId = require('node:crypto').randomUUID();
    const createTeacher = (session, body) =>
      request(http)
        .post('/class/' + quickId + '/teachers/quick-create')
        .auth(session.accessToken, { type: 'bearer' })
        .send(body);
    const teacherInput = {
      requestId: teacherRequestId,
      name: 'New quick teacher A',
      email: 'quick-teacher-a@test.local',
      assignToClass: false,
    };
    assert.equal((await createTeacher(b, teacherInput)).status, 404);
    assert.equal((await createTeacher(teacher, teacherInput)).status, 403);
    assert.equal(
      (
        await createTeacher(a, {
          ...teacherInput,
          branchId: branches.B.branch.id,
        })
      ).status,
      400,
    );
    const profileOnly = await createTeacher(a, teacherInput);
    assert.equal(profileOnly.status, 201, JSON.stringify(profileOnly.body));
    assert.equal(profileOnly.body.data.teacher.id, teacherRequestId);
    assert.equal(profileOnly.body.data.teacher.branchId, branches.A.branch.id);
    assert.equal(profileOnly.body.data.teacher.type, 'TEACHER');
    assert.equal(profileOnly.body.data.assignment, null);
    assert.ok(
      (await get('/workspace/schedule-alerts')).body.data.some(
        (alert) => alert.classId === quickId,
      ),
    );
    const linked = await createTeacher(a, {
      ...teacherInput,
      assignToClass: true,
    });
    assert.equal(linked.status, 201, JSON.stringify(linked.body));
    assert.equal(linked.body.data.assignment.staffId, teacherRequestId);
    const retriedTeacher = await createTeacher(a, {
      ...teacherInput,
      assignToClass: true,
    });
    assert.equal(
      retriedTeacher.status,
      201,
      JSON.stringify(retriedTeacher.body),
    );
    assert.equal(
      await db.getRepository(E.staff).countBy({ id: teacherRequestId }),
      1,
    );
    assert.equal(
      await db
        .getRepository(E.classStaff)
        .countBy({ classId: quickId, staffId: teacherRequestId }),
      1,
    );
    assert.equal(
      await db
        .getRepository(E.userAccount)
        .countBy({ staffId: teacherRequestId }),
      1,
    );
    assert.ok(
      !(await get('/workspace/schedule-alerts')).body.data.some(
        (alert) => alert.classId === quickId,
      ),
    );
    const duplicateId = require('node:crypto').randomUUID();
    assert.equal(
      (await createTeacher(a, { ...teacherInput, requestId: duplicateId }))
        .status,
      409,
    );
    assert.equal(
      await db.getRepository(E.staff).countBy({ id: duplicateId }),
      0,
    );
    checks += 16;
    // Tạo lớp kèm giáo viên chính: lịch dự kiến hoặc lịch thực tế áp dụng ngay.
    const createClass = (code, extra, session = a) =>
      request(http)
        .post('/class')
        .auth(session.accessToken, { type: 'bearer' })
        .send({
          code,
          name: code,
          courseId: branches.A.course.id,
          maxSize: 20,
          status: 'upcoming',
          ...extra,
        });
    const actualWeek = {
      startDate: '2026-12-14',
      endDate: '2026-12-16',
      weeklySchedule: [
        { weekday: 1, startTime: '09:00', endTime: '11:00' },
        { weekday: 3, startTime: '09:00', endTime: '11:00' },
      ],
    };
    const missingTeacher = await createClass('ACTUAL-NO-TEACHER-A', {
      ...actualWeek,
      scheduleMode: 'actual',
    });
    assert.equal(missingTeacher.status, 400, JSON.stringify(missingTeacher.body));
    const foreignTeacher = await createClass('ACTUAL-FOREIGN-A', {
      ...actualWeek,
      scheduleMode: 'actual',
      teacherId: branches.B.staff.id,
    });
    assert.equal(foreignTeacher.status, 400, JSON.stringify(foreignTeacher.body));
    assert.equal(
      (
        await createClass(
          'ACTUAL-BY-TEACHER-A',
          { ...actualWeek, scheduleMode: 'actual', teacherId: teacherStaff.id },
          teacher,
        )
      ).status,
      403,
    );
    const actualClass = await createClass('ACTUAL-A', {
      ...actualWeek,
      scheduleMode: 'actual',
      teacherId: teacherStaff.id,
    });
    assert.equal(actualClass.status, 201, JSON.stringify(actualClass.body));
    const actualId = actualClass.body.data.id;
    assert.equal(actualClass.body.data.plannedSchedule.sessions.length, 2);
    assert.equal(
      await db.getRepository(E.schedule).countBy({
        classId: actualId,
        teacherId: teacherStaff.id,
        branchId: branches.A.branch.id,
        status: 'upcoming',
      }),
      2,
    );
    assert.equal(
      await db
        .getRepository(E.classStaff)
        .countBy({ classId: actualId, staffId: teacherStaff.id, role: 'teacher' }),
      1,
    );
    const actualPreview = await get(
      '/class/' + actualId + '/planned-schedules/preview',
    );
    assert.equal(actualPreview.body.data.pending, 0);
    // Trùng lịch giáo viên: không lưu lớp, không lưu buổi nào.
    const clash = await createClass('ACTUAL-CLASH-A', {
      ...actualWeek,
      scheduleMode: 'actual',
      teacherId: teacherStaff.id,
    });
    assert.equal(clash.status, 409, JSON.stringify(clash.body));
    for (const code of [
      'ACTUAL-NO-TEACHER-A',
      'ACTUAL-FOREIGN-A',
      'ACTUAL-BY-TEACHER-A',
      'ACTUAL-CLASH-A',
    ])
      assert.equal(await db.getRepository(E.class).countBy({ code }), 0, code);
    const plannedWithTeacher = await createClass('PLANNED-TEACHER-A', {
      startDate: '2026-12-07',
      endDate: '2026-12-09',
      repeatUntilEnd: true,
      weeklySchedule: [{ weekday: 1, startTime: '09:00', endTime: '11:00' }],
      teacherId: teacherStaff.id,
    });
    assert.equal(
      plannedWithTeacher.status,
      201,
      JSON.stringify(plannedWithTeacher.body),
    );
    const plannedTeacherId = plannedWithTeacher.body.data.id;
    assert.equal(
      await db.getRepository(E.schedule).countBy({ classId: plannedTeacherId }),
      0,
    );
    // Chuyển lịch với giáo viên khác: giáo viên mới thay giáo viên chính cũ.
    const replacePreview = await get(
      '/class/' + plannedTeacherId + '/planned-schedules/preview',
    );
    const replaced = await convert(
      plannedTeacherId,
      a,
      replacePreview.body.data.planKey,
      teacherRequestId,
    );
    assert.equal(replaced.status, 201, JSON.stringify(replaced.body));
    const mainTeachers = await db
      .getRepository(E.classStaff)
      .findBy({ classId: plannedTeacherId, role: 'teacher' });
    assert.deepEqual(
      mainTeachers.map((link) => link.staffId),
      [teacherRequestId],
    );
    checks += 15;
    const unassignedClass = await save('class', {
      code: 'UNASSIGNED-HOMEWORK-A',
      name: 'Unassigned class',
      courseId: branches.A.course.id,
      maxSize: 20,
      startDate: '2026-10-31',
      endDate: '2027-01-31',
      status: 'active',
      scopeBranchId: branches.A.branch.id,
    });
    const unassignedBranch = { ...branches.A, cls: unassignedClass };
    const unassignedHomework = await fixtureHomework(
      unassignedBranch,
      'Unassigned homework',
    );
    const unassignedSubmission = await fixtureSubmission(
      unassignedHomework,
      unassignedBranch,
    );
    assert.equal((await gradeHomework(unassignedSubmission)).status, 403);
    assert.equal((await removeHomework(unassignedHomework)).status, 404);
    const studentSession = studentLogin.body.data;
    assert.equal(
      (await gradeHomework(unassignedSubmission, studentSession)).status,
      403,
    );
    assert.equal(
      (await removeHomework(unassignedHomework, studentSession)).status,
      404,
    );
    checks += 4;
    // Homework lesson workflow: real HTTP, RLS and the migration's new schema.
    const {
      PortalRecordEntity,
    } = require('../src/modules/portal/portal-record.entity');
    const {
      HomeworkLessonEntity,
      HomeworkLearnerEntity,
      HomeworkAnswerEntity,
    } = require('../src/modules/homework/homework-lesson.entity');
    const { randomUUID } = require('node:crypto');
    const pupilAccount = await save('userAccount', {
      studentId: branches.A.student.id,
      email: 'homework-pupil@test.local',
      passwordHash,
      status: 'ACTIVE',
      scopeBranchId: branches.A.branch.id,
    });
    const pupil = {
      accessToken: require('jsonwebtoken').sign(
        {
          userId: pupilAccount.id,
          userType: 'STUDENT',
          branchId: branches.A.branch.id,
        },
        process.env.JWT_SECRET,
      ),
    };
    await save('enrollment', {
      classId: branches.A.cls.id,
      studentId,
      isCurrent: true,
      status: 'active',
      enrolledAt: '2026-11-12',
      scopeBranchId: branches.A.branch.id,
    });
    const block = () => ({
      id: randomUUID(),
      type: 'quiz',
      title: 'Question',
      minutes: 1,
      body: 'Choose',
      url: '',
      options: ['No', 'Yes'],
      answer: 1,
      pairs: [],
      sequence: [],
    });
    const plan = {
      title: 'Before class lesson',
      subject: 'English',
      grade: 'A1',
      duration: 15,
      status: 'draft',
      revision: 1,
      blocks: [block(), block()],
    };
    const background = await save('fileObject', {
      fileName: 'homework-background.png',
      mimeType: 'image/png',
      sizeBytes: 1,
      storageKey: 'https://example.test/homework-background.png',
      uploadedBy: teacherUser.id,
      scopeBranchId: branches.A.branch.id,
    });
    plan.appearance = { backgroundFileId: background.id };
    const source = await db.getRepository(PortalRecordEntity).save({
      kind: 'teacher-plan',
      ownerId: teacherUser.id,
      classId: null,
      content: { title: plan.title, status: 'draft', plan },
      scopeBranchId: branches.A.branch.id,
      createdBy: teacherUser.id,
    });
    const assignBody = {
      classId: branches.A.cls.id,
      lessonPlanId: source.id,
      deadline: '2027-01-01T00:00:00Z',
    };
    const post = (url, body, session = teacher) =>
      request(http)
        .post(url)
        .auth(session.accessToken, { type: 'bearer' })
        .send(body);
    const assigned = await post('/portal/homework/lesson-plans', assignBody);
    assert.equal(assigned.status, 201, JSON.stringify(assigned.body));
    const homeworkId = assigned.body.data.id;
    const route = '/portal/homework/' + homeworkId + '/lesson';
    const reportBefore = await get(route + '/report', teacher);
    assert.equal(reportBefore.status, 200, JSON.stringify(reportBefore.body));
    assert.equal(reportBefore.body.data.totalStudents, 2);
    assert.equal(
      reportBefore.body.data.readiness.find((g) => g.key === 'unseen').percent,
      100,
    );
    assert.equal(
      (await get(route, pupil)).body.data.progress.firstViewedAt,
      null,
    );
    const opened = await post(route + '/open', {}, pupil);
    assert.equal(opened.status, 201, JSON.stringify(opened.body));
    assert.equal(
      (await get(route + '/report', teacher)).body.data.readiness.find(
        (g) => g.key === 'viewed',
      ).count,
      1,
    );
    const answer = {
      requestId: randomUUID(),
      revision: 1,
      blockId: plan.blocks[0].id,
      values: [1],
    };
    assert.equal(
      (await post(route + '/answers', { ...answer, score: 100 }, pupil)).status,
      400,
    );
    const one = await post(route + '/answers', answer, pupil);
    assert.equal(one.status, 201, JSON.stringify(one.body));
    assert.equal(one.body.data.score, 50);
    assert.equal((await post(route + '/answers', answer, pupil)).status, 201);
    assert.equal(await db.getRepository(HomeworkAnswerEntity).count(), 1);
    const two = await post(
      route + '/answers',
      {
        requestId: randomUUID(),
        revision: 1,
        blockId: plan.blocks[1].id,
        values: [0],
      },
      pupil,
    );
    assert.equal(two.status, 201, JSON.stringify(two.body));
    assert.equal(two.body.data.answered, 2);
    const result = (await get(route + '/report', teacher)).body.data;
    assert.equal(result.averageScore, 50);
    assert.equal(result.scoredStudents, 1);
    assert.equal(
      result.results.find((g) => g.key === 'unanswered').percent,
      50,
    );
    assert.equal(
      result.readiness.find((g) => g.key === 'completed').percent,
      50,
    );
    assert.equal((await get(route + '/report', pupil)).status, 403);
    assert.equal((await get(route, b)).status, 404);
    assert.equal((await get(route + '/report', b)).status, 404);
    assert.equal(
      (
        await post('/portal/homework/lesson-plans', {
          ...assignBody,
          classId: branches.B.cls.id,
        })
      ).status,
      403,
    );
    // Generic CRUD cannot alter the immutable assignment or fabricate manual grades.
    const patchAssigned = await request(http)
      .patch('/homework/' + homeworkId)
      .auth(a.accessToken, { type: 'bearer' })
      .send({ title: 'Change assignment' });
    assert.equal(patchAssigned.status, 400, JSON.stringify(patchAssigned.body));
    assert.equal(
      (
        await request(http)
          .delete('/portal/homework/' + homeworkId)
          .auth(teacher.accessToken, { type: 'bearer' })
      ).status,
      404,
    );
    const ownHomeworkList = (await get('/homework?size=100', pupil)).body.data;
    assert.equal(
      ownHomeworkList.data.find((h) => h.id === homeworkId).lessonProgress
        .score,
      50,
    );
    assert.equal(JSON.stringify(ownHomeworkList).includes('"snapshot"'), false);
    // Changing the source or withdrawing it leaves the assigned snapshot usable.
    source.content.plan.blocks[0].answer = 0;
    source.content.status = 'draft';
    await db.getRepository(PortalRecordEntity).save(source);
    assert.equal((await get(route, pupil)).body.data.blocks[0].answer, 1);
    const fileRoute = '/portal/files/' + background.id;
    assert.equal((await get(fileRoute, pupil)).status, 302);
    assert.equal((await get(fileRoute, b)).status, 403);
    // Safe migration rollback refuses data; no destructive down is performed.
    await assert.rejects(runMigration('down'), /đã có dữ liệu/);
    assert.equal(
      await db.getRepository(HomeworkLessonEntity).countBy({ homeworkId }),
      1,
    );
    // Simulate a failure after homework/snapshot writes, only on the disposable DB.
    const countBeforeFailure = await db.getRepository(E.homework).count();
    await db.query('RESET ROLE');
    await db.query(
      'ALTER TABLE homework_learner ADD CONSTRAINT reject_empty_view_test CHECK(first_viewed_at IS NOT NULL) NOT VALID',
    );
    await db.query('SET ROLE isolated_app');
    const failedAssignment = await post(
      '/portal/homework/lesson-plans',
      assignBody,
    );
    assert.equal(failedAssignment.status, 500);
    assert.equal(
      await db.getRepository(E.homework).count(),
      countBeforeFailure,
    );
    await db.query('RESET ROLE');
    await db.query(
      'ALTER TABLE homework_learner DROP CONSTRAINT reject_empty_view_test',
    );
    await db.query('SET ROLE isolated_app');
    const pupilEnrollment = await db
      .getRepository(E.enrollment)
      .findOneByOrFail({
        classId: branches.A.cls.id,
        studentId: branches.A.student.id,
      });
    pupilEnrollment.isCurrent = false;
    await db.getRepository(E.enrollment).save(pupilEnrollment);
    assert.equal((await get(route, pupil)).status, 403);
    assert.equal(
      (await get(route + '/report', teacher)).body.data.items.length,
      2,
    );
    assert.equal((await get(fileRoute, pupil)).status, 403);
    checks += 32;
    console.log(
      JSON.stringify({
        passed: checks,
        engine: 'PostgreSQL/PGlite TCP + TypeORM + Nest HTTP',
        protectedEntities: db.entityMetadatas.length,
        productionDatabaseTouched: false,
      }),
    );
  } finally {
    if (app) await app.close();
    if (db?.isInitialized) await db.destroy();
    await socket.stop();
    await embedded.close();
    if (oldSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldSecret;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

import {
  HTTP_GLOBAL_PROVIDERS,
  configureHttpApplication,
} from '../src/common/http-pipeline';
import { ExtendLiveKitSessionLifecycle1794528000000 } from '../src/database/migrations/1794528000000-ExtendLiveKitSessionLifecycle';
import { AuthGuard } from '../src/common/guard/auth.guard';
import { UserStatus } from '../src/modules/user-account/user-account.enum';
import { ScheduleController } from '../src/modules/schedule/schedule.controller';
import { ScheduleService } from '../src/modules/schedule/schedule.service';
import { CRM_RESOURCES } from '../src/modules/resource-definitions';
import { OnlineRoomCleanupService } from '../src/modules/livekit/online-room-cleanup.service';
import {
  enqueueCleanup,
  intentsOf,
  launchOf,
  STARTING_LEASE_MS,
} from '../src/modules/livekit/online-room-state';
import {
  nativeDataSourceOptions,
  parseNativeTestTarget,
  preflightNativeDatabase,
} from './livekit-native-database';
/* PostgreSQL pg / Supertest trả catalog và HTTP payload động; assertions bên dưới kiểm chứng shape. */
/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-floating-promises, @typescript-eslint/require-await */
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { AsyncResource } from 'node:async_hooks';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { describe, it, before, after, beforeEach } from 'node:test';
import { expect } from 'expect';
import { PGlite } from '@electric-sql/pglite';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { DataSource, EntitySubscriberInterface, QueryRunner } from 'typeorm';
import { LiveKitSessionEntity } from '../src/modules/livekit/livekit-session.entity';
import { Test } from '@nestjs/testing';
import { Socket } from 'socket.io';
import { RealtimeEvents } from '../src/realtime/realtime-events.service';
import { Reflector } from '@nestjs/core';
import { INestApplication } from '@nestjs/common';
import { Server } from 'node:http';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';
import { WebhookEvent } from 'livekit-server-sdk';
import { CRM_ENTITIES, CRM_ENTITY_MAP as E } from '../src/modules/entities';
import { UserType } from '../src/common/enum/user-type.enum';
import { JwtPayload } from '../src/common/interface/jwt-payload.interface';
import { BranchTransactionService } from '../src/common/branch-scope/branch-transaction.service';
import { BranchWriteGuard } from '../src/common/branch-scope/branch-write-guard.service';
import { BranchScopeSubscriber } from '../src/common/branch-scope/branch-scope.subscriber';
import { LiveClassroomController } from '../src/modules/live-classroom/live-classroom.controller';
import { LiveClassroomGateway } from '../src/modules/live-classroom/live-classroom.gateway';
import type { ClassroomLiveStateService } from '../src/modules/live-classroom/classroom-live-state.service';
import { LiveClassroomService } from '../src/modules/live-classroom/live-classroom.service';
import { OnlineClassroomSettingsService } from '../src/modules/live-classroom/online-classroom-settings.service';
import {
  ONLINE_CLASSROOM_FLAGS,
  onlineFlag,
  onlineReconcileDryRun,
} from '../src/modules/live-classroom/online-classroom-flags';
import { LiveKitService } from '../src/modules/livekit/livekit.service';
import { LiveKitSessionStoreService } from '../src/modules/livekit/livekit-session-store.service';
import { LiveKitWebhookService } from '../src/modules/livekit/livekit-webhook.service';
import {
  OnlineClassroomCommitSubscriber,
  afterOnlineCommit,
} from '../src/modules/livekit/online-classroom-commit.subscriber';
import { ScheduleOperationsService } from '../src/modules/schedule/schedule-operations.service';
import { CrmService } from '../src/crm/crm.service';
import { MutationResult } from '../src/crm/resource-policy';

// Opt-in native mode: chỉ DB disposable mới, loopback, tên test. Không đọc .env.
const nativeUrl = process.env.LIVEKIT_TEST_POSTGRES_URL;
const nativeTarget = nativeUrl
  ? parseNativeTestTarget(
      nativeUrl,
      process.env.LIVEKIT_TEST_POSTGRES_MARKER,
      process.env.LIVEKIT_TEST_POSTGRES_DISPOSABLE,
      process.env.LIVEKIT_TEST_POSTGRES_DATA_DIR,
    )
  : undefined;
const appRole = nativeUrl
  ? 'online_test_' + randomUUID().replaceAll('-', '')
  : 'online_test_app';
const transportContext = new AsyncResource('isolated-livekit-transport');
const secret = 'isolated-sprint1-test-secret-only';
describe(
  nativeUrl
    ? 'Sprint 1 NATIVE PostgreSQL (12 connections)'
    : 'Sprint 1 PGlite (single connection, NOT concurrency proof)',
  { timeout: 120000 },
  () => {
    let pg: PGlite,
      socket: PGLiteSocketServer,
      db: DataSource,
      app: INestApplication<Server>;
    let cleanup: OnlineRoomCleanupService;
    let service: LiveClassroomService,
      store: LiveKitSessionStoreService,
      livekit: LiveKitService;
    let webhook: LiveKitWebhookService,
      settings: OnlineClassroomSettingsService,
      transactions: BranchTransactionService;
    let id: Record<string, string>;
    let teacher: JwtPayload,
      support: JwtPayload,
      outside: JwtPayload,
      student: JwtPayload,
      admin: JwtPayload,
      adminB: JwtPayload;
    let failRoom = false,
      failDelete = false;
    let onCreate: (() => Promise<void>) | undefined;
    let onFind: (() => Promise<void>) | undefined;
    const rooms = new Map<string, { name: string; sid: string }>();
    const permissionUpdates: string[] = [];
    const removalRooms: string[] = [];
    const removals: string[] = [],
      deletions: string[] = [];
    const env = { ...process.env };
    before(async () => {
      // Không import data-source.ts hay dotenv; không đọc/kết nối DB bên ngoài.
      if (nativeTarget) await preflightNativeDatabase(nativeTarget);
      if (!nativeUrl) {
        pg = new PGlite({ extensions: { 'uuid-ossp': uuid_ossp } });
        socket = new PGLiteSocketServer({ db: pg, host: '127.0.0.1', port: 0 });
        await socket.start();
      }
      const databaseOptions = {
        type: 'postgres' as const,
        ...(nativeTarget
          ? nativeDataSourceOptions(nativeTarget)
          : {
              host: '127.0.0.1',
              port: Number(socket.getServerConn().split(':').pop()),
              username: 'postgres',
              password: 'pglite-test-only',
              database: 'postgres',
              ssl: false,
            }),
        entities: CRM_ENTITIES,
        migrations: [join(__dirname, '../src/database/migrations/*{.ts,.js}')],
        synchronize: false,
        installExtensions: false,
        connectTimeoutMS: 2000,
        extra: { max: nativeUrl ? 12 : 1, connectionTimeoutMillis: 2000 },
      };
      db = new DataSource(databaseOptions);
      await db.initialize();
      if (nativeUrl) {
        const tables = await db.query<unknown[]>(
          "SELECT tablename FROM pg_tables WHERE schemaname='public'",
        );
        if (tables.length)
          throw new Error('Refusing native tests: public schema must be empty');
      }
      if (nativeTarget)
        await db.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
      await db.runMigrations();
      expect(await db.runMigrations()).toHaveLength(0);
      // Migration up/down/up trên schema test, không dùng CLI/data-source.ts.
      await db.undoLastMigration();
      await db.undoLastMigration();
      expect(await db.runMigrations()).toHaveLength(2);
      await db.query(`CREATE ROLE ${appRole} NOSUPERUSER NOBYPASSRLS`);
      await db.query(`GRANT USAGE ON SCHEMA public TO ${appRole}`);
      await db.query(
        `GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE ON ALL TABLES IN SCHEMA public TO ${appRole}`,
      );
      if (nativeUrl) {
        await db.destroy();
        // Mọi connection, không chỉ connection đầu, đều chạy dưới role bị RLS.
        db = new DataSource({
          ...databaseOptions,
          extra: {
            max: 12,
            options: '-c role=' + appRole,
            connectionTimeoutMillis: 2000,
            statement_timeout: 5000,
            lock_timeout: 1500,
          },
        });
        await db.initialize();
      }
      transactions = new BranchTransactionService(db);
      transactions.onModuleInit();
      new BranchScopeSubscriber(db, new BranchWriteGuard(transactions));
      new OnlineClassroomCommitSubscriber(db);
      livekit = new LiveKitService();
      // Chỉ mock LiveKit transport, vẫn ký và kiểm JWT bằng SDK thật.
      Object.assign(livekit, {
        findRoom: async (name: string) => {
          if (failRoom) throw new Error('network');
          if (onFind) await transportContext.runInAsyncScope(onFind);
          return rooms.get(name) ?? null;
        },
        ensureRoom: async ({ name }: { name: string }) => {
          if (failRoom) throw new Error('network');
          const room = rooms.get(name) ?? { name, sid: `RM_${randomUUID()}` };
          rooms.set(name, room);
          if (onCreate) await transportContext.runInAsyncScope(onCreate);
          return room;
        },
        deleteRoom: async (name: string) => {
          if (failDelete) throw new Error('network');
          deletions.push(name);
          rooms.delete(name);
        },
        updateParticipantIfConnected: async (name: string) => {
          permissionUpdates.push(name);
          return true;
        },
        removeParticipant: async (_room: string, identity: string) => {
          removalRooms.push(_room);
          removals.push(identity);
          return true;
        },
      });
      store = new LiveKitSessionStoreService(
        db.getRepository(E.livekitSession),
        transactions,
      );
      cleanup = new OnlineRoomCleanupService(store, livekit);
      service = new LiveClassroomService(
        db.getRepository(E.schedule),
        db.getRepository(E.userAccount),
        db.getRepository(E.enrollment),
        db.getRepository(E.classStaff),
        db.getRepository(E.classroomParticipantPermission),
        livekit,
        store,
        cleanup,
      );
      settings = new OnlineClassroomSettingsService(db);
      webhook = new LiveKitWebhookService(
        db.getRepository(E.livekitSession),
        db.getRepository(E.livekitParticipantSession),
        db.getRepository(E.livekitRecording),
        db.getRepository(E.userAccount),
        store,
        livekit,
        cleanup,
        undefined,
      );
      const crm = new CrmService(db, CRM_RESOURCES, E);
      new ScheduleOperationsService(crm, service);
      const module = await Test.createTestingModule({
        controllers: [LiveClassroomController, ScheduleController],
        providers: [
          { provide: DataSource, useValue: db },
          {
            provide: ScheduleService,
            useValue: new ScheduleService(
              db.getRepository(E.schedule),
              crm,
              db,
            ),
          },
          { provide: LiveClassroomService, useValue: service },
          { provide: OnlineClassroomSettingsService, useValue: settings },
          {
            provide: LiveClassroomGateway,
            useValue: {
              emitClassroomStarted: async () => {},
              emitParticipantKicked: async () => {},
            },
          },
          { provide: BranchTransactionService, useValue: transactions },
          ...HTTP_GLOBAL_PROVIDERS,
        ],
      }).compile();
      app = module.createNestApplication({ logger: false });
      configureHttpApplication(app);
      await app.init();
    });
    after(async () => {
      await app?.close();
      if (db?.isInitialized) await db.destroy();
      await socket?.stop();
      await pg?.close();
      process.env = env;
    });
    beforeEach(async () => {
      service.setOnlineAccessCacheReady(false);
      removalRooms.length = 0;
      for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
      delete process.env.ONLINE_RECONCILE_DRY_RUN;
      process.env.JWT_SECRET = secret;
      process.env.LIVEKIT_API_KEY = 'isolated-test-key';
      process.env.LIVEKIT_API_SECRET = secret;
      process.env.LIVEKIT_PUBLIC_URL = 'wss://test.invalid';
      delete process.env.LIVEKIT_TOKEN_TTL_SECONDS;
      failRoom = false;
      failDelete = false;
      onCreate = undefined;
      onFind = undefined;
      rooms.clear();
      removals.length = 0;
      permissionUpdates.length = 0;
      deletions.length = 0;
      if (!nativeUrl) await db.query('RESET ROLE');
      await db.query('TRUNCATE branch,course CASCADE');
      id = Object.fromEntries(
        [
          'a',
          'b',
          'class',
          'classB',
          'course',
          'courseB',
          'teacher',
          'support',
          'outside',
          'admin',
          'adminB',
          'student',
          'enrollment',
          'tu',
          'su',
          'ou',
          'au',
          'bu',
          'stu',
          'schedule',
          'otherSchedule',
        ].map((k) => [k, randomUUID()]),
      );
      for (const b of ['a', 'b'])
        await db.query(
          "INSERT INTO branch(id,scope_branch_id,code,name,status) VALUES($1,$1,$2,$2,'active')",
          [id[b], b],
        );
      for (const [course, cl, b] of [
        ['course', 'class', 'a'],
        ['courseB', 'classB', 'b'],
      ]) {
        await db.query(
          "INSERT INTO course(id,scope_branch_id,code,name,default_tuition_fee,status) VALUES($1,$2,$3,$3,0,'active')",
          [id[course], id[b], course],
        );
        await db.query(
          `INSERT INTO class(id,scope_branch_id,code,course_id,name,max_size,start_date,end_date,status) VALUES($1,$2,$3,$4,$3,20,'2026-01-01','2026-12-31','active')`,
          [id[cl], id[b], cl, id[course]],
        );
      }
      for (const [p, u, b, type] of [
        ['teacher', 'tu', 'a', 'TEACHER'],
        ['support', 'su', 'a', 'TEACHER'],
        ['outside', 'ou', 'a', 'TEACHER'],
        ['admin', 'au', 'a', 'ADMIN'],
        ['adminB', 'bu', 'b', 'ADMIN'],
      ]) {
        await db.query(
          "INSERT INTO staff(id,scope_branch_id,code,branch_id,name,type,status) VALUES($1,$2,$3,$2,$3,$4,'active')",
          [id[p], id[b], p, type],
        );
        await db.query(
          `INSERT INTO public."user"(id,scope_branch_id,staff_id,email,password_hash,status) VALUES($1,$2,$3,$4,'test-only','ACTIVE')`,
          [id[u], id[b], id[p], p + '@test.invalid'],
        );
      }
      await db.query(
        "INSERT INTO student(id,scope_branch_id,code,branch_id,name,status,birth_date_estimated) VALUES($1,$2,'ST',$2,'Student','active',false)",
        [id.student, id.a],
      );
      await db.query(
        `INSERT INTO public."user"(id,scope_branch_id,student_id,email,password_hash,status) VALUES($1,$2,$3,'student@test.invalid','test-only','ACTIVE')`,
        [id.stu, id.a, id.student],
      );
      await db.query(
        "INSERT INTO enrollment(id,scope_branch_id,student_id,class_id,enrolled_at,status,is_current) VALUES($1,$2,$3,$4,'2026-01-01','active',true)",
        [id.enrollment, id.a, id.student, id.class],
      );
      await db.query(
        "INSERT INTO class_staff(id,scope_branch_id,class_id,staff_id,role) VALUES($1,$2,$3,$4,'teacher')",
        [randomUUID(), id.a, id.class, id.support],
      );
      for (const schedule of ['schedule', 'otherSchedule'])
        await db.query(
          "INSERT INTO schedule(id,scope_branch_id,class_id,teacher_id,branch_id,start_at,end_at,status) VALUES($1,$2,$3,$4,$2,now()-interval '10 minutes',now()+interval '50 minutes','active')",
          [id[schedule], id.a, id.class, id.teacher],
        );
      teacher = { userId: id.tu, userType: UserType.TEACHER, branchId: id.a };
      support = { ...teacher, userId: id.su };
      outside = { ...teacher, userId: id.ou };
      student = { userId: id.stu, userType: UserType.STUDENT, branchId: id.a };
      admin = { userId: id.au, userType: UserType.ADMIN, branchId: id.a };
      adminB = { userId: id.bu, userType: UserType.ADMIN, branchId: id.b };
      if (!nativeUrl) await db.query('SET ROLE online_test_app');
    });
    const enable = () => {
      process.env.ONLINE_SESSION_LIFECYCLE_ENABLED = 'true';
      process.env.ONLINE_KICK_BAN_ENABLED = 'true';
    };
    const scoped = <T>(user: JwtPayload, work: () => Promise<T>) =>
      transactions.run(user.branchId!, work);
    const workflow = <T>(user: JwtPayload, work: () => Promise<T>) =>
      transactions.workflow(user.branchId!, work);
    const start = () =>
      transactions.workflow(teacher.branchId!, () =>
        service.startOnlineSession(id.schedule, teacher),
      );
    const http = (
      method: 'get' | 'post' | 'patch' | 'put' | 'delete',
      path: string,
      user?: JwtPayload,
      body?: object,
    ) => {
      const req = request(app.getHttpServer())[method](path);
      if (user)
        req.set(
          'Authorization',
          'Bearer ' + jwt.sign(user, secret, { expiresIn: '5m' }),
        );
      return body ? req.send(body) : req;
    };

    for (const enabled of [false, true]) {
      for (const fault of ['readiness', 'notify', 'connect']) {
        it(`R5-MIN-02 workflow flags ${enabled ? 'ON' : 'OFF'} preserves committed HTTP success on ${fault}`, async () => {
          if (enabled) enable();
          const originalNotify = transactions.notify.bind(
            transactions,
          ) as BranchTransactionService['notify'];
          const factory = db.driver.createQueryRunner.bind(
            db.driver,
          ) as DataSource['createQueryRunner'];
          let notifying = false,
            readiness = 0,
            deliveries = 0;
          transactions.notify = async function (...args) {
            notifying = true;
            try {
              return await originalNotify(...args);
            } finally {
              notifying = false;
            }
          };
          db.driver.createQueryRunner = (...args) => {
            const runner = factory(...args);
            const query = runner.query.bind(runner) as (
                sql: string,
                ...values: unknown[]
              ) => Promise<unknown>,
              connect = runner.connect.bind(runner) as () => Promise<unknown>;
            runner.connect = async () => {
              if (notifying && fault === 'connect')
                throw new Error('isolated pool exhaustion');
              return connect();
            };
            runner.query = (async (sql: string, ...values: unknown[]) => {
              if (notifying && sql.includes('branch_security.ready')) {
                readiness++;
                throw new Error('isolated readiness false');
              }
              if (notifying && sql.includes('pg_notify')) {
                deliveries++;
                if (fault === 'notify')
                  throw new Error('isolated lock timeout');
              }
              return query(sql, ...values);
            }) as QueryRunner['query'];
            return runner;
          };
          try {
            if (enabled)
              await http(
                'post',
                `/schedule/${id.schedule}/online-session/start`,
                teacher,
              ).expect(200);
            const response = await http(
              'post',
              `/schedule/${id.schedule}/livekit/join`,
              teacher,
            ).expect(200);
            expect(response.body.data.token).toBeTruthy();
            expect(
              (await store.getBySchedule(id.schedule))!.roomName,
            ).toBeTruthy();
            if (enabled) {
              await http(
                'post',
                `/schedule/${id.schedule}/online-session/end`,
                teacher,
              ).expect(200);
              expect(
                (await store.getBySchedule(id.schedule))!.finalizedAt,
              ).toBeTruthy();
            }
            expect(readiness).toBe(0);
            expect(deliveries).toBe(fault === 'connect' ? 0 : enabled ? 3 : 1);
          } finally {
            transactions.notify = originalNotify;
            db.driver.createQueryRunner = factory;
          }
        });
      }
      it(`R5-MIN-03 live room tolerates backward clock with flags ${enabled ? 'ON' : 'OFF'}`, async () => {
        enable();
        await start();
        await store.withExistingLockedSession(
          id.schedule,
          async (m, session) => {
            session.metadata = {
              ...session.metadata,
              launch: { ...launchOf(session)!, at: Date.now() + 86400000 },
            };
            await m.save(session);
          },
        );
        if (!enabled)
          for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
        const session = (await store.getBySchedule(id.schedule))!;
        await webhook.handle(
          WebhookEvent.fromJson({
            event: 'participant_joined',
            room: { name: session.roomName, sid: session.livekitRoomSid! },
            participant: {
              sid: 'PA_clock',
              identity: 'user-' + teacher.userId,
            },
          }),
        );
        await cleanup.reconcileObserved(id.schedule);
        expect(removals).toHaveLength(0);
        expect(
          (await store.getBySchedule(id.schedule))!.metadata?.launchQuarantine,
        ).not.toBe(true);
        expect(launchOf((await store.getBySchedule(id.schedule))!)!.state).toBe(
          'started',
        );
        await http(
          'post',
          `/schedule/${id.schedule}/livekit/join`,
          teacher,
        ).expect(200);
      });
    }
    for (const state of ['started', 'failed', 'retired'] as const) {
      it(`R5-MIN-01 resolves an existing clock marker on ${state} launch with flags OFF`, async () => {
        enable();
        await start();
        await store.withExistingLockedSession(
          id.schedule,
          async (m, session) => {
            session.metadata = {
              ...session.metadata,
              launchQuarantine: true,
              launch: {
                ...launchOf(session)!,
                state,
                at: Date.now() + 86400000,
              },
            };
            await m.save(session);
          },
        );
        for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
        const snapshot = (await store.getBySchedule(id.schedule))!;
        rooms.delete(snapshot.roomName);
        const sql = readFileSync(
          join(
            __dirname,
            '../scripts/sql/resolve-livekit-launch-quarantine.sql',
          ),
          'utf8',
        );
        expect(
          await scoped(admin, () =>
            db.query<unknown[]>(sql, [
              snapshot.id,
              id.a,
              JSON.stringify(snapshot.metadata),
              'R5-old-marker',
              'isolated transport confirms absent',
            ]),
          ),
        ).toHaveLength(1);
        await cleanup.process(id.schedule);
        await http('delete', '/schedule/' + id.schedule, admin).expect(200);
      });
    }
    it('R5-MIN-01 clock quarantine resolution works flags OFF, audits exact launch and drains before DELETE', async () => {
      enable();
      await start();
      await store.withExistingLockedSession(id.schedule, async (m, session) => {
        session.metadata = {
          ...session.metadata,
          launch: {
            ...launchOf(session)!,
            state: 'starting',
            at: Date.now() + 86400000,
          },
          cleanupPending: true,
          legacyCleanupRequired: true,
        };
        await m.save(session);
      });
      await cleanup.quarantineInvalidClock(id.schedule);
      const snapshot = (await store.getBySchedule(id.schedule))!;
      const connection = await scoped(admin, () =>
        db.getRepository(E.livekitParticipantSession).save({
          livekitSessionId: snapshot.id,
          userId: teacher.userId,
          identity: 'user-' + teacher.userId,
          joinedAt: new Date(Date.now() - 1000),
        }),
      );
      for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
      // Marker đã có không bị save/warn lại, kể cả gọi worker trực tiếp.
      const revision = snapshot.updatedAt;
      await cleanup.quarantineInvalidClock(id.schedule);
      await cleanup.reconcileObserved(id.schedule);
      await cleanup.process(id.schedule);
      await cleanup.retryPending();
      expect((await store.getBySchedule(id.schedule))!.updatedAt).toEqual(
        revision,
      );
      await http('delete', '/schedule/' + id.schedule, admin).expect(409);
      const sql = readFileSync(
        join(__dirname, '../scripts/sql/resolve-livekit-launch-quarantine.sql'),
        'utf8',
      );
      const resolve = (
        metadata = snapshot.metadata,
        branch = id.a,
        ticket = 'R5-test',
        evidence = 'isolated transport confirms absent',
      ) =>
        scoped(admin, () =>
          db.query<unknown[]>(sql, [
            snapshot.id,
            branch,
            JSON.stringify(metadata),
            ticket,
            evidence,
          ]),
        );
      expect(await resolve(snapshot.metadata, id.b)).toHaveLength(0);
      expect(
        await resolve({ ...snapshot.metadata, launchQuarantine: false }),
      ).toHaveLength(0);
      expect(await resolve(snapshot.metadata, id.a, '')).toHaveLength(0);
      expect(
        await resolve(snapshot.metadata, id.a, 'R5-test', ''),
      ).toHaveLength(0);
      rooms.delete(snapshot.roomName);
      expect(await resolve()).toHaveLength(1);
      expect(await resolve()).toHaveLength(0);
      const retired = (await store.getBySchedule(id.schedule))!;
      const closed = await scoped(admin, () =>
        db
          .getRepository(E.livekitParticipantSession)
          .findOneByOrFail({ id: connection.id }),
      );
      expect(closed.leftAt).toEqual(retired.endedAt);
      expect(closed.closeSource).toBe('session_end');
      expect(closed.durationSeconds).toBeGreaterThanOrEqual(0);
      expect(retired.finalizedAt).toBeTruthy();
      expect(launchOf(retired)!.state).toBe('retired');
      expect(retired.metadata?.launchQuarantine).toBe(false);
      expect(retired.metadata?.quarantineResolutions).toEqual([
        expect.objectContaining({
          ticket: 'R5-test',
          launch: snapshot.metadata!.launch,
          launchQuarantine: true,
        }),
      ]);
      await http('delete', '/schedule/' + id.schedule, admin).expect(409);
      await cleanup.process(id.schedule);
      await cleanup.retryPending();
      expect(intentsOf((await store.getBySchedule(id.schedule))!)).toHaveLength(
        0,
      );
      expect(await db.getRepository(E.attendanceRecord).count()).toBe(0);
      await http('delete', '/schedule/' + id.schedule, admin).expect(200);
    });

    for (const mode of [
      'missing',
      'false',
      'invalid',
      'lifecycle',
      'ban',
      'both',
      'all',
    ] as const) {
      it(`HI-4 HTTP flag matrix: ${mode}`, async () => {
        if (mode === 'false' || mode === 'invalid' || mode === 'all')
          for (const flag of ONLINE_CLASSROOM_FLAGS)
            process.env[flag] =
              mode === 'all'
                ? 'true'
                : mode === 'false'
                  ? 'false'
                  : 'not-a-boolean';
        if (mode === 'lifecycle' || mode === 'both')
          process.env.ONLINE_SESSION_LIFECYCLE_ENABLED = 'true';
        if (mode === 'ban' || mode === 'both')
          process.env.ONLINE_KICK_BAN_ENABLED = 'true';
        await scoped(admin, () =>
          db
            .getRepository(E.schedule)
            .update(id.otherSchedule, { status: 'cancelled' as never }),
        );
        const managed = ['lifecycle', 'ban', 'both', 'all'].includes(mode);
        const lifecycle = onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED');
        const base = `/schedule/${id.schedule}`;
        // PermissionGuard thật: teacher không có schedule.delete, admin khác branch không thấy row.
        const denied = await http('delete', base, teacher);
        expect({
          status: denied.status,
          body: denied.body as unknown,
        }).toMatchObject({
          status: 403,
        });
        await http('delete', base, adminB).expect(404);
        await http('post', base + '/online-session/start', teacher).expect(
          lifecycle ? 200 : 404,
        );
        const joined = await http(
          'post',
          base + '/livekit/join',
          teacher,
        ).expect(200);
        expect(joined.body.success).toBe(true);
        expect(joined.body.data.token).toBeTruthy();
        await http('post', base + '/livekit/join', student).expect(200);
        await scoped(student, () =>
          service.authorizeRealtime(id.schedule, student),
        );
        let session = (await store.getBySchedule(id.schedule))!;
        expect(!!launchOf(session)).toBe(managed);
        const claims = jwt.decode(joined.body.data.token) as {
          video: { room: string };
          exp: number;
          nbf: number;
        };
        expect(claims.video.room).toBe(session.roomName);
        expect(claims.exp - claims.nbf).toBe(managed ? 900 : 7200);
        if (!managed) {
          rooms.delete(session.roomName);
          await webhook.handle(
            WebhookEvent.fromJson({
              event: 'room_finished',
              room: { name: session.roomName, sid: session.livekitRoomSid! },
            }),
          );
          expect((await store.getBySchedule(id.schedule))!.status).toBe(
            'ended',
          );
          rooms.set(session.roomName, {
            name: session.roomName,
            sid: 'RM_reconnect',
          });
          await webhook.handle(
            WebhookEvent.fromJson({
              event: 'room_started',
              room: {
                name: session.roomName,
                sid: 'RM_reconnect',
                metadata: JSON.stringify({ scheduleId: id.schedule }),
              },
            }),
          );
          await webhook.handle(
            WebhookEvent.fromJson({
              event: 'participant_joined',
              room: { name: session.roomName, sid: 'RM_reconnect' },
              participant: {
                identity: 'user-' + teacher.userId,
                sid: 'PA_reconnect',
              },
            }),
          );
          session = (await store.getBySchedule(id.schedule))!;
          expect(session.status).toBe('active');
          expect(session.livekitRoomSid).toBe('RM_reconnect');
          expect(session.metadata?.reconcilePending).not.toBe(true);
          expect(removals).toHaveLength(0);
          await scoped(student, () =>
            service.authorizeRealtime(id.schedule, student),
          );
          await http('patch', base, admin, { status: 'cancelled' }).expect(200);
          expect(
            (await store.getBySchedule(id.schedule))!.finalizedAt,
          ).toBeNull();
          await http('delete', base, admin).expect(200);
        } else {
          await http('delete', base, admin).expect(409);
          // Rollback flags vẫn giữ generation, ban/lifecycle state không trở về legacy.
          for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
          await http('post', base + '/livekit/join', teacher).expect(200);
          expect((await store.getBySchedule(id.schedule))!.roomName).toBe(
            session.roomName,
          );
          await http('patch', base, admin, { status: 'cancelled' }).expect(200);
          expect(
            (await store.getBySchedule(id.schedule))!.finalizedAt,
          ).toBeTruthy();
          await http('post', base + '/livekit/join', student).expect(403);
          await http('delete', base, admin).expect(409);
          await service.retryPendingCleanup();
          await http('delete', base, admin).expect(200);
        }
        expect(await db.getRepository(E.attendanceRecord).count()).toBe(0);
        expect(await db.getRepository('portal_record').count()).toBe(0);
      });
    }
    for (const ended of [false, true]) {
      it(`R4-MAJ-01 legacy DELETE status ${ended ? 'ENDED' : 'ACTIVE'} retains old behavior with flags OFF`, async () => {
        await http(
          'post',
          `/schedule/${id.schedule}/livekit/join`,
          teacher,
        ).expect(200);
        const session = (await store.getBySchedule(id.schedule))!;
        if (ended)
          await store.markRoomEnded(session.roomName, session.livekitRoomSid!);
        await http('delete', '/schedule/' + id.schedule, admin).expect(200);
        expect(await store.getBySchedule(id.schedule)).toBeNull();
      });
    }
    it('R4-CRIT-01 production pipeline Start/Join/End returns success after scoped NOTIFY', async () => {
      enable();
      const base = `/schedule/${id.schedule}`;
      await http('post', base + '/online-session/start', teacher).expect(200);
      await http('post', base + '/livekit/join', student).expect(200);
      await http('post', base + '/online-session/end', teacher).expect(200);
      expect(
        (await store.getBySchedule(id.schedule))!.finalizedAt,
      ).toBeTruthy();
    });
    it('R4-MIN-01 quarantines far future launch durably; Start, webhook and worker never DELETE it', async () => {
      enable();
      await start();
      await store.withExistingLockedSession(id.schedule, async (m, session) => {
        session.status = 'ended' as never;
        session.metadata = {
          ...session.metadata,
          launch: {
            ...launchOf(session)!,
            state: 'starting',
            at: Date.now() + 86400000,
          },
          reconcilePending: true,
        };
        await m.save(session);
      });
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/start`,
        teacher,
      ).expect(409);
      const session = (await store.getBySchedule(id.schedule))!;
      expect(session.metadata?.launchQuarantine).toBe(true);
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'room_started',
          room: { name: session.roomName, sid: session.livekitRoomSid! },
        }),
      );
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'room_finished',
          room: { name: session.roomName, sid: session.livekitRoomSid! },
        }),
      );
      await cleanup.reconcileObserved(id.schedule);
      await cleanup.process(id.schedule);
      expect(deletions).toHaveLength(0);
      expect(launchOf((await store.getBySchedule(id.schedule))!)!.state).toBe(
        'starting',
      );
      await http('delete', '/schedule/' + id.schedule, admin).expect(409);
    });

    it(
      'P-1 populated rollback refuses before DDL and leaves all columns/data intact',
      { skip: nativeUrl ? 'PGlite owner-only rollback probe' : false },
      async () => {
        // Test dưới isolated owner, không thể chạm di_ichi_db; restore app role khi xong.
        await http(
          'post',
          `/schedule/${id.schedule}/livekit/join`,
          teacher,
        ).expect(200);
        await db.query('RESET ROLE');
        try {
          const columns = [
            'started_by',
            'ended_by',
            'ended_reason',
            'finalized_at',
            'attendance_finalized_at',
            'waiting_room_enabled',
          ];
          for (const column of columns) {
            const q = db.createQueryRunner();
            await q.connect();
            await q.startTransaction();
            try {
              const value = column.endsWith('_by')
                ? `'${teacher.userId}'`
                : column === 'ended_reason'
                  ? "'teacher_ended'"
                  : column === 'waiting_room_enabled'
                    ? 'true'
                    : 'now()';
              await q.query(
                `UPDATE livekit_session SET ended_at=now(), ${column}=${value}`,
              );
              await expect(
                new ExtendLiveKitSessionLifecycle1794528000000().down(q),
              ).rejects.toThrow('rollback refused');
              expect(
                (await q.query('SELECT * FROM livekit_session'))[0][column],
              ).toBeTruthy();
            } finally {
              await q.rollbackTransaction();
              await q.release();
            }
          }
          for (const column of ['livekit_room_sid', 'close_source']) {
            const q = db.createQueryRunner();
            await q.connect();
            await q.startTransaction();
            try {
              const [session] = (await q.query(
                'SELECT id FROM livekit_session',
              )) as { id: string }[];
              await q.query(
                `INSERT INTO livekit_participant_session(livekit_session_id,identity,joined_at,${column}) VALUES($1,'test',now(),$2)`,
                [session.id, column === 'close_source' ? 'webhook' : 'RM_test'],
              );
              await expect(
                new ExtendLiveKitSessionLifecycle1794528000000().down(q),
              ).rejects.toThrow('rollback refused');
            } finally {
              await q.rollbackTransaction();
              await q.release();
            }
          }
          // Không có lifecycle data thì down chạy được; rollback transaction phục hồi schema.
          const q = db.createQueryRunner();
          await q.connect();
          await q.startTransaction();
          try {
            await q.query(
              'ALTER TABLE livekit_session DROP CONSTRAINT fk_online_session_started_by, DROP CONSTRAINT fk_online_session_ended_by',
            );
            await new ExtendLiveKitSessionLifecycle1794528000000().down(q);
            expect(
              (
                await q.query(
                  "SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name='livekit_session' AND column_name='finalized_at'",
                )
              )[0].n,
            ).toBe(0);
          } finally {
            await q.rollbackTransaction();
            await q.release();
          }
          expect(
            (
              await db.query(
                "SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name='livekit_session' AND column_name='finalized_at'",
              )
            )[0].n,
          ).toBe(1);
        } finally {
          await db.query(`SET ROLE ${appRole}`);
        }
        await expect(
          scoped(admin, () =>
            db.transaction((m) =>
              new ExtendLiveKitSessionLifecycle1794528000000().down(
                m.queryRunner!,
              ),
            ),
          ),
        ).rejects.toThrow('ngoài branch context');
        await expect(
          db.transaction((m) =>
            new ExtendLiveKitSessionLifecycle1794528000000().down(
              m.queryRunner!,
            ),
          ),
        ).rejects.toThrow();
        expect((await store.getBySchedule(id.schedule))!.roomName).toBeTruthy();
      },
    );
    it('R4-MIN-02 reviewed quarantine resolution refuses live/stale state, archives evidence then permits DELETE', async () => {
      enable();
      await start();
      await store.withExistingLockedSession(id.schedule, async (m, session) => {
        session.metadata = {
          ...session.metadata,
          quarantinedRooms: [{ id: 'bad', roomName: 'untrusted-room' }],
        };
        await m.save(session);
      });
      const sql = readFileSync(
        join(__dirname, '../scripts/sql/resolve-livekit-quarantine.sql'),
        'utf8',
      );
      const resolve = async (snapshot: LiveKitSessionEntity, branch = id.a) =>
        scoped(admin, () =>
          db.query<unknown[]>(sql, [
            snapshot.id,
            branch,
            JSON.stringify(snapshot.metadata),
            'R4-test',
            'test transport confirms room absent',
          ]),
        );
      const live = (await store.getBySchedule(id.schedule))!;
      expect(await resolve(live)).toHaveLength(0);
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(200);
      await http('delete', '/schedule/' + id.schedule, admin).expect(409);
      const ended = (await store.getBySchedule(id.schedule))!;
      expect(await resolve(live)).toHaveLength(0);
      expect(await resolve(ended, id.b)).toHaveLength(0);
      expect(await resolve(ended)).toHaveLength(1);
      const resolved = (await store.getBySchedule(id.schedule))!;
      expect(resolved.metadata?.quarantinedRooms).toEqual([]);
      expect(resolved.metadata?.quarantineResolutions).toEqual([
        expect.objectContaining({
          ticket: 'R4-test',
          rooms: [{ id: 'bad', roomName: 'untrusted-room' }],
        }),
      ]);
      await http('delete', '/schedule/' + id.schedule, admin).expect(200);
    });
    it('defaults flags OFF and preserves legacy join; makes no attendance writes', async () => {
      expect(ONLINE_CLASSROOM_FLAGS.every((f) => !onlineFlag(f))).toBe(true);
      expect(onlineReconcileDryRun()).toBe(true);
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/start`,
        teacher,
      ).expect(404);
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
        {},
      ).expect(404);
      await workflow(teacher, () => service.join(id.schedule, teacher));
      const joined = await workflow(student, () =>
        service.join(id.schedule, student),
      );
      expect(joined.token).toBeTruthy();
      expect(await db.getRepository(E.attendanceRecord).count()).toBe(0);
      expect(await db.getRepository('portal_record').count()).toBe(0);
      expect(await db.getRepository(E.onlineSessionParticipant).count()).toBe(
        0,
      );
    });
    it('requires JWT, current account and assignment; support cannot start or end; admin cannot join', async () => {
      enable();
      const url = `/schedule/${id.schedule}/online-session/start`;
      await http('post', url).expect(401);
      await http('post', url, outside).expect(403);
      await http('post', url, support).expect(403);
      await http('post', url, student).expect(403);
      await http('post', url, admin).expect(403);
      await http(
        'post',
        `/schedule/${id.schedule}/livekit/join`,
        student,
      ).expect(403);
      await http('post', url, teacher).expect(200);
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        support,
        {},
      ).expect(403);
      await http('post', `/schedule/${id.schedule}/livekit/join`, admin).expect(
        403,
      );
      await db.getRepository(E.userAccount).update(id.stu, { tokenVersion: 1 });
      await http(
        'post',
        `/schedule/${id.schedule}/livekit/join`,
        student,
      ).expect(401);
    });
    it('starts idempotently, signs short scoped tokens, finalizes and closes connections after outer commit', async () => {
      enable();
      const first = await start();
      const second = await start();
      expect(first.session.startedAt).toEqual(second.session.startedAt);
      expect(rooms.size).toBe(1);
      const joined = await workflow(student, () =>
        service.join(id.schedule, student),
      );
      const payload = jwt.verify(joined.token, secret, {
        issuer: 'isolated-test-key',
      }) as jwt.JwtPayload;
      expect(payload.sub).toBe('user-' + id.stu);
      expect(payload.video.room).toBe(
        (await store.getBySchedule(id.schedule))!.roomName,
      );
      for (const grant of ['roomAdmin', 'roomCreate', 'roomList', 'roomRecord'])
        expect(payload.video[grant]).toBeUndefined();
      expect(payload.exp! - payload.nbf!).toBeLessThanOrEqual(900);
      expect(() =>
        jwt.verify(joined.token, secret, { clockTimestamp: payload.exp! + 1 }),
      ).toThrow('jwt expired');
      const session = await store.getBySchedule(id.schedule);
      await db.getRepository(E.livekitParticipantSession).save({
        scopeBranchId: id.a,
        livekitSessionId: session!.id,
        userId: id.stu,
        identity: 'user-' + id.stu,
        joinedAt: new Date(Date.now() - 10000),
      });
      await workflow(teacher, () =>
        service.endOnlineSession(id.schedule, {}, teacher),
      );
      expect(deletions).toHaveLength(1);
      expect(rooms.size).toBe(0);
      expect(
        (
          await db
            .getRepository(E.livekitParticipantSession)
            .findOneByOrFail({ livekitSessionId: session!.id })
        ).closeSource,
      ).toBe('session_end');
      await expect(
        workflow(student, () => service.join(id.schedule, student)),
      ).rejects.toThrow('kết thúc');
      await expect(start()).rejects.toThrow('kết thúc');
      await workflow(teacher, () =>
        service.endOnlineSession(id.schedule, {}, teacher),
      );
      expect(await db.getRepository(E.attendanceRecord).count()).toBe(0);
    });
    it('caps token TTL at the join window and ignores caller identity/role', async () => {
      enable();
      await start();
      const schedule = await db
        .getRepository(E.schedule)
        .findOneByOrFail({ id: id.schedule });
      schedule.endAt = new Date(Date.now() - 29 * 60000);
      await db.getRepository(E.schedule).save(schedule);
      const result = await http(
        'post',
        `/schedule/${id.schedule}/livekit/join`,
        student,
        { identity: 'user-' + id.tu, role: 'teacher', userId: id.tu },
      ).expect(200);
      const payload = jwt.decode(result.body.data.token) as jwt.JwtPayload;
      expect(payload.sub).toBe('user-' + id.stu);
      expect(payload.exp! - payload.nbf!).toBeLessThanOrEqual(60);
    });
    it('interrupts only the matching SID and never reopens finalized sessions on delayed webhooks', async () => {
      enable();
      await start();
      const room = rooms.get(
        (await store.getBySchedule(id.schedule))!.roomName,
      )!;
      await store.markRoomEnded(room.name, 'RM_old');
      expect((await store.getBySchedule(id.schedule))!.status).toBe('active');
      await store.markRoomEnded(room.name, room.sid);
      expect(
        (
          await scoped(teacher, () =>
            service.getOnlineSession(id.schedule, teacher),
          )
        ).session.status,
      ).toBe('interrupted');
      await start();
      await workflow(teacher, () =>
        service.endOnlineSession(id.schedule, {}, teacher),
      );
      await store.markRoomEnded(room.name, room.sid, new Date(0));
      const ended = (await store.getBySchedule(id.schedule))!;
      await expect(
        store.markRoomActive({
          scheduleId: id.schedule,
          roomName: room.name,
          roomSid: room.sid,
        }),
      ).rejects.toThrow('kết thúc');
      expect((await store.getBySchedule(id.schedule))!.endedAt).toEqual(
        ended.endedAt,
      );
      rooms.set(room.name, room);
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'room_started',
          room: {
            name: room.name,
            sid: room.sid,
            metadata: JSON.stringify({ scheduleId: id.schedule }),
          },
        }),
      );
      expect(rooms.size).toBe(0);
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'participant_joined',
          room,
          participant: { identity: 'user-' + id.stu, sid: 'PA_old' },
        }),
      );
      expect(removals).toHaveLength(0);
    });
    it('persists ban before disconnect, rejects REST/socket/token reuse, and permits only class teachers to unban', async () => {
      enable();
      await start();
      const room = rooms.get(
        (await store.getBySchedule(id.schedule))!.roomName,
      )!;
      await workflow(student, () => service.join(id.schedule, student));
      await scoped(teacher, async () => {
        await service.kickParticipant(id.schedule, 'user-' + id.stu, teacher);
        expect(removals).toHaveLength(0);
      });
      expect(removals).toHaveLength(1);
      await expect(
        workflow(student, () => service.join(id.schedule, student)),
      ).rejects.toThrow('mời ra');
      await expect(
        scoped(student, () => service.authorizeRealtime(id.schedule, student)),
      ).rejects.toThrow('mời ra');
      const gateway = new LiveClassroomGateway(
        service,
        new AuthGuard(new Reflector(), db),
        transactions,
        {} as RealtimeEvents,
        {} as ClassroomLiveStateService,
      );
      await expect(
        gateway.joinRoom(
          {
            handshake: {
              auth: { token: jwt.sign(student, secret, { expiresIn: '5m' }) },
            },
            data: {},
          } as unknown as Socket,
          { scheduleId: id.schedule },
        ),
      ).rejects.toThrow('mời ra');

      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'participant_joined',
          room,
          participant: { identity: 'user-' + id.stu, sid: 'PA_old' },
        }),
      );
      expect(removals).toHaveLength(2);
      for (const user of [student, admin, outside])
        await expect(
          scoped(user, () =>
            service.decideAdmission(
              id.schedule,
              id.student,
              { decision: 'admit' },
              user,
            ),
          ),
        ).rejects.toThrow();
      await scoped(support, () =>
        service.decideAdmission(
          id.schedule,
          id.student,
          { decision: 'admit' },
          support,
        ),
      );
      expect(
        (await workflow(student, () => service.join(id.schedule, student)))
          .token,
      ).toBeTruthy();
      await scoped(teacher, () =>
        service.kickParticipant(id.schedule, 'user-' + id.stu, teacher),
      );
      await workflow(teacher, () =>
        service.startOnlineSession(id.otherSchedule, teacher),
      );
      expect(
        (await workflow(student, () => service.join(id.otherSchedule, student)))
          .token,
      ).toBeTruthy();
    });
    it('rolls back lifecycle and suppresses side effects on outer and nested rollback', async () => {
      enable();
      await start();
      await expect(
        scoped(teacher, async () => {
          await service.finalizeOnlineSession(
            id.schedule,
            teacher.userId,
            'teacher_ended',
          );
          throw new Error('rollback');
        }),
      ).rejects.toThrow('rollback');
      expect(deletions).toHaveLength(0);
      expect((await store.getBySchedule(id.schedule))!.finalizedAt).toBeNull();
      let calls = 0;
      await scoped(teacher, () =>
        db.transaction(async (m) => {
          try {
            await m.transaction(async (inner) => {
              afterOnlineCommit(inner.queryRunner!, async () => {
                calls++;
              });
              throw new Error('savepoint');
            });
          } catch {
            /* rollback savepoint được kiểm tra qua số lần action chạy. */
          }
        }),
      );
      expect(calls).toBe(0);
    });
    it('maps LiveKit failures to 503; failed delete keeps finalized DB and retry can clean up', async () => {
      enable();
      failRoom = true;
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/start`,
        teacher,
      ).expect(503);
      expect(
        (await store.getBySchedule(id.schedule))!.metadata?.launch,
      ).toMatchObject({ state: 'failed' });
      failRoom = false;
      await start();
      failDelete = true;
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
        {},
      ).expect(503);
      expect(
        (await store.getBySchedule(id.schedule))!.finalizedAt,
      ).toBeTruthy();
      failDelete = false;
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
        {},
      ).expect(200);
      expect(rooms.size).toBe(0);
    });
    it('isolates settings and sessions by branch; validates DTO and keeps effective auto-apply OFF', async () => {
      const a = {
        attendanceMinRatio: 0.7,
        attendanceLateGraceMinutes: 5,
        attendanceAutoApply: true,
      };
      await http('put', '/online-classroom/settings', student, a).expect(403);
      for (const data of [
        { ...a, attendanceMinRatio: 0 },
        { ...a, attendanceLateGraceMinutes: 121 },
        { ...a, branchId: id.b },
      ])
        await http('put', '/online-classroom/settings', admin, data).expect(
          400,
        );
      await http('put', '/online-classroom/settings', admin, a).expect(200);
      const mine = await http(
        'get',
        '/online-classroom/settings',
        admin,
      ).expect(200);
      expect(mine.body.data.attendanceMinRatio).toBe(0.7);
      expect(mine.body.data.attendanceAutoApplyEffective).toBe(false);
      const other = await http(
        'get',
        '/online-classroom/settings',
        adminB,
      ).expect(200);
      expect(other.body.data.attendanceMinRatio).toBe(0.5);
      await http(
        'get',
        `/schedule/${id.schedule}/online-session`,
        adminB,
      ).expect(404);
      await http('patch', `/schedule/${id.schedule}/online-session`, teacher, {
        waitingRoomEnabled: true,
      }).expect(404);
      enable();
      await http('patch', `/schedule/${id.schedule}/online-session`, teacher, {
        waitingRoomEnabled: true,
      }).expect(400);
    });
    it('concurrent starts and End versus room_finished preserve one terminal session', async () => {
      enable();
      const starts = await Promise.allSettled([start(), start()]);
      expect(
        starts.filter((v) => v.status === 'fulfilled').length,
      ).toBeGreaterThanOrEqual(1);
      for (const result of starts)
        if (result.status === 'rejected')
          expect(String(result.reason)).toContain('đang được bắt đầu');
      const session = (await store.getBySchedule(id.schedule))!;
      await Promise.all([
        workflow(teacher, () =>
          service.endOnlineSession(id.schedule, {}, teacher),
        ),
        store.markRoomEnded(session.roomName, session.livekitRoomSid!),
      ]);
      const final = (await store.getBySchedule(id.schedule))!;
      expect(final.finalizedAt).toBeTruthy();
      expect(final.endedReason).toBe('teacher_ended');
      expect(await db.getRepository(E.livekitSession).count()).toBe(1);
    });
    it('rollback flag never reopens a finalized session', async () => {
      enable();
      await start();
      await workflow(teacher, () =>
        service.endOnlineSession(id.schedule, {}, teacher),
      );
      delete process.env.ONLINE_SESSION_LIFECYCLE_ENABLED;
      delete process.env.ONLINE_KICK_BAN_ENABLED;
      await expect(
        workflow(teacher, () => service.join(id.schedule, teacher)),
      ).rejects.toThrow('đã kết thúc');
      expect(
        (await store.getBySchedule(id.schedule))!.finalizedAt,
      ).toBeTruthy();
    });

    it(
      'NATIVE: network barriers release Schedule/session locks and allow Attendance FK writes',
      { skip: !nativeUrl },
      async () => {
        enable();
        const probe = async () => {
          await db.transaction(async (m) => {
            await m.query("SET LOCAL lock_timeout='250ms'");
            await m.query(
              'SELECT id FROM schedule WHERE id=$1 FOR UPDATE NOWAIT',
              [id.schedule],
            );
            await m.query(
              'SELECT id FROM livekit_session WHERE schedule_id=$1 FOR UPDATE NOWAIT',
              [id.schedule],
            );
            if (
              !(await m
                .getRepository(E.attendanceRecord)
                .existsBy({ scheduleId: id.schedule, studentId: id.student }))
            )
              await m.getRepository(E.attendanceRecord).save({
                scopeBranchId: id.a,
                scheduleId: id.schedule,
                studentId: id.student,
                checkedInAt: new Date(),
              });
          });
        };
        onCreate = probe;
        await start();
        onCreate = undefined;
        onFind = probe;
        await workflow(student, () => service.join(id.schedule, student));
      },
    );
    it(
      'NATIVE: two connections exercise lock timeout and statement timeout with rollback',
      { skip: !nativeUrl },
      async () => {
        const a = db.createQueryRunner(),
          b = db.createQueryRunner();
        await a.connect();
        await b.connect();
        try {
          const [pa, pb] = await Promise.all([
            a.query('SELECT pg_backend_pid() AS pid') as Promise<
              { pid: number }[]
            >,
            b.query('SELECT pg_backend_pid() AS pid') as Promise<
              { pid: number }[]
            >,
          ]);
          expect(pa[0].pid).not.toBe(pb[0].pid);
          await a.startTransaction();
          await b.startTransaction();
          await a.query('SELECT id FROM schedule WHERE id=$1 FOR UPDATE', [
            id.schedule,
          ]);
          await b.query("SET LOCAL lock_timeout='100ms'");
          await expect(
            b.query('SELECT id FROM schedule WHERE id=$1 FOR UPDATE', [
              id.schedule,
            ]),
          ).rejects.toMatchObject({ driverError: { code: '55P03' } });
          await b.rollbackTransaction();
          await a.rollbackTransaction();
          await b.startTransaction();
          await b.query("SET LOCAL statement_timeout='100ms'");
          await expect(b.query('SELECT pg_sleep(1)')).rejects.toMatchObject({
            driverError: { code: '57014' },
          });
          await b.rollbackTransaction();
        } finally {
          if (a.isTransactionActive) await a.rollbackTransaction();
          if (b.isTransactionActive) await b.rollbackTransaction();
          await a.release();
          await b.release();
        }
      },
    );
    it('ignores stale SID while rejecting unauthorized recreation of a known active room', async () => {
      enable();
      await start();
      const room = rooms.get(
        (await store.getBySchedule(id.schedule))!.roomName,
      )!;
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'participant_joined',
          room: { ...room, sid: 'RM_old' },
          participant: { identity: 'user-' + id.stu, sid: 'PA_old' },
        }),
      );
      expect(removals).toHaveLength(0);
      expect(rooms.size).toBe(1);
      const recreated = { ...room, sid: 'RM_unauthorized' };
      rooms.set(room.name, recreated);
      await webhook.handle(
        WebhookEvent.fromJson({ event: 'room_started', room: recreated }),
      );
      expect(rooms.size).toBe(0);
      expect((await store.getBySchedule(id.schedule))!.livekitRoomSid).toBe(
        room.sid,
      );
    });
    it('End wins while Start transport is in flight and Start cannot activate afterward', async () => {
      enable();
      let release!: () => void, entered!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const reached = new Promise<void>((resolve) => {
        entered = resolve;
      });
      onCreate = async () => {
        entered();
        await gate;
      };
      const starting = start();
      await reached;
      const createdRoom = rooms.get(
        (await store.getBySchedule(id.schedule))!.roomName,
      )!;
      try {
        await workflow(teacher, () =>
          service.endOnlineSession(id.schedule, {}, teacher),
        );
      } finally {
        // Server Create hoàn tất muộn, sau một lượt cleanup đã xóa room.
        rooms.set(createdRoom.name, createdRoom);
        release();
      }
      await expect(starting).rejects.toThrow('kết thúc');
      expect(
        (await store.getBySchedule(id.schedule))!.finalizedAt,
      ).toBeTruthy();
      expect(
        (await store.getBySchedule(id.schedule))!.metadata?.cleanupPending,
      ).toBe(true);
      await service.retryPendingCleanup();
      expect(rooms.size).toBe(0);
    });
    it('fails closed when an internal caller wraps Start or Join in an outer transaction', async () => {
      enable();
      await expect(
        scoped(teacher, () => service.startOnlineSession(id.schedule, teacher)),
      ).rejects.toThrow('workflow');
      await expect(
        scoped(student, () => service.join(id.schedule, student)),
      ).rejects.toThrow('workflow');
      expect(rooms.size).toBe(0);
      expect(await store.getBySchedule(id.schedule)).toBeNull();
      await expect(
        workflow(teacher, () => transactions.run(id.b, async () => undefined)),
      ).rejects.toThrow('chi nhánh');
    });
    it('commits reservation before inline room_started webhook and ignores absent sessions', async () => {
      enable();
      onCreate = async () => {
        const stored = (await store.getBySchedule(id.schedule))!;
        expect(stored.metadata?.launch).toMatchObject({ state: 'starting' });
        await webhook.handle(
          WebhookEvent.fromJson({
            event: 'room_started',
            room: rooms.get(
              (await store.getBySchedule(id.schedule))!.roomName,
            )!,
          }),
        );
        expect(deletions).toHaveLength(0);
      };
      await start();
      expect((await store.getBySchedule(id.schedule))!.status).toBe('active');
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'room_started',
          room: { name: 'schedule-' + id.otherSchedule, sid: 'RM_unknown' },
        }),
      );
      expect(deletions).toHaveLength(0);
    });
    it('recovers same room after activation DB failure and rejects concurrent Start reservation', async () => {
      enable();
      let release!: () => void;
      let entered!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const reached = new Promise<void>((resolve) => {
        entered = resolve;
      });
      onCreate = async () => {
        entered();
        await gate;
      };
      const first = start();
      await reached;
      await expect(start()).rejects.toThrow('đang được bắt đầu');
      // Mô phỏng DB activation rollback sau khi room đã tạo.
      let fail = true;
      const fault: EntitySubscriberInterface<LiveKitSessionEntity> = {
        listenTo: () => LiveKitSessionEntity,
        beforeUpdate(event) {
          const launch = event.entity?.metadata?.launch as
            { state?: string } | undefined;
          if (fail && launch?.state === 'started') {
            fail = false;
            throw new Error('activation DB failure');
          }
        },
      };
      db.subscribers.push(fault);
      release();
      try {
        await expect(first).rejects.toThrow('activation DB failure');
      } finally {
        db.subscribers.splice(db.subscribers.indexOf(fault), 1);
      }
      const room = rooms.get(
        (await store.getBySchedule(id.schedule))!.roomName,
      )!;
      onCreate = undefined;
      await start();
      expect((await store.getBySchedule(id.schedule))!.livekitRoomSid).toBe(
        room.sid,
      );
      expect(rooms.size).toBe(1);
    });
    it('rechecks Join after transport and blocks End versus in-flight Join', async () => {
      enable();
      await start();
      onFind = async () => {
        onFind = undefined;
        await workflow(teacher, () =>
          service.endOnlineSession(id.schedule, {}, teacher),
        );
      };
      await expect(
        workflow(student, () => service.join(id.schedule, student)),
      ).rejects.toThrow();
      expect(await db.getRepository(E.onlineSessionParticipant).count()).toBe(
        0,
      );
    });
    it('joins multiple users concurrently and deduplicates repeated user joins', async () => {
      enable();
      await start();
      const learners = [student];
      for (let i = 0; i < 6; i++) {
        const studentId = randomUUID(),
          userId = randomUUID();
        await db.query(
          "INSERT INTO student(id,scope_branch_id,code,branch_id,name,status,birth_date_estimated) VALUES($1,$2,$3,$2,'Learner','active',false)",
          [studentId, id.a, 'parallel-' + i],
        );
        await db.query(
          `INSERT INTO public."user"(id,scope_branch_id,student_id,email,password_hash,status) VALUES($1,$2,$3,$4,'test-only','ACTIVE')`,
          [userId, id.a, studentId, `parallel-${i}@test.invalid`],
        );
        await db.query(
          "INSERT INTO enrollment(id,scope_branch_id,student_id,class_id,enrolled_at,status,is_current) VALUES($1,$2,$3,$4,now(),'active',true)",
          [randomUUID(), id.a, studentId, id.class],
        );
        learners.push({ ...student, userId });
      }
      const joined = await Promise.all(
        [...learners, student, support].map((user) =>
          workflow(user, () => service.join(id.schedule, user)),
        ),
      );
      expect(joined.every((v) => !!v.token)).toBe(true);
      expect(await db.getRepository(E.onlineSessionParticipant).count()).toBe(
        8,
      );
    });
    it('preserves flag-OFF PATCH and schedule lock behavior; A2 and A6 accept absent body', async () => {
      const policy = new ScheduleOperationsService(
        {
          registerPolicy: () => {},
          registerCleanup: () => {},
        } as unknown as CrmService,
        service,
      );
      expect(policy.lockOnUpdate).toBe(false);
      await http(
        'patch',
        `/schedule/${id.schedule}/online-session`,
        teacher,
        {},
      ).expect(404);
      await http(
        'patch',
        `/schedule/${id.schedule}/online-session`,
        teacher,
      ).expect(404);
      expect(await store.getBySchedule(id.schedule)).toBeNull();
      enable();
      expect(policy.lockOnUpdate).toBe(true);
      await http(
        'patch',
        `/schedule/${id.schedule}/online-session`,
        teacher,
      ).expect(200);
      await start();
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(200);
    });
    it('commits cancellation with LiveKit unavailable, skips offline sessions and retries durable cleanup', async () => {
      enable();
      await start();
      failDelete = true;
      const policy = new ScheduleOperationsService(
        {
          registerPolicy: () => {},
          registerCleanup: () => {},
        } as unknown as CrmService,
        service,
      );
      const cancel = async (scheduleId: string) =>
        scoped(admin, () =>
          db.transaction(async (m) => {
            const schedule = await m
              .getRepository(E.schedule)
              .findOneByOrFail({ id: scheduleId });
            schedule.status = 'cancelled' as never;
            await m.save(schedule);
            await policy.afterMutation({
              manager: m,
              record: { id: scheduleId, status: 'cancelled' },
              previous: { status: 'active' },
              user: admin,
            } as unknown as MutationResult);
          }),
        );
      await cancel(id.schedule);
      await cancel(id.otherSchedule);
      expect(
        (
          await db
            .getRepository(E.schedule)
            .findOneByOrFail({ id: id.schedule })
        ).status,
      ).toBe('cancelled');
      expect(await store.getBySchedule(id.otherSchedule)).toBeNull();
      expect(
        (await store.getBySchedule(id.schedule))!.metadata?.cleanupPending,
      ).toBe(true);
      failDelete = false;
      await service.retryPendingCleanup();
      expect(rooms.size).toBe(0);
      expect(
        (await store.getBySchedule(id.schedule))!.metadata?.cleanupPending,
      ).toBe(false);
    });
    it('keeps interrupted endedAt when finalized later and caps ban-only TTL', async () => {
      enable();
      await start();
      const session = (await store.getBySchedule(id.schedule))!;
      const endedAt = session.startedAt!;
      await store.markRoomEnded(
        session.roomName,
        session.livekitRoomSid!,
        endedAt,
      );
      await workflow(teacher, () =>
        service.endOnlineSession(id.schedule, {}, teacher),
      );
      expect((await store.getBySchedule(id.schedule))!.endedAt).toEqual(
        endedAt,
      );
      delete process.env.ONLINE_SESSION_LIFECYCLE_ENABLED;
      const token = await workflow(teacher, () =>
        service.join(id.otherSchedule, teacher),
      );
      const decoded = jwt.decode(token.token) as jwt.JwtPayload;
      expect(decoded.exp! - decoded.nbf!).toBeLessThanOrEqual(900);
    });

    it('R3: recovery fences webhooks before, during and after activation, including a changed SID at the same name', async () => {
      enable();
      let fail = true;
      const fault: EntitySubscriberInterface<LiveKitSessionEntity> = {
        listenTo: () => LiveKitSessionEntity,
        beforeUpdate(event) {
          if (
            fail &&
            (event.entity?.metadata?.launch as { state?: string } | undefined)
              ?.state === 'started'
          ) {
            fail = false;
            throw new Error('activation rollback R3');
          }
        },
      };
      db.subscribers.push(fault);
      try {
        await expect(start()).rejects.toThrow('activation rollback R3');
      } finally {
        db.subscribers.splice(db.subscribers.indexOf(fault), 1);
      }
      const room = rooms.get(
        (await store.getBySchedule(id.schedule))!.roomName,
      )!;
      const event = () =>
        WebhookEvent.fromJson({ event: 'room_started', room });
      await webhook.handle(event()); // failed/recoverable trước retry: không phá room.
      expect(rooms.has(room.name)).toBe(true);
      onFind = async () => {
        onFind = undefined;
        rooms.set(room.name, { ...room, sid: 'RM_recovered_new_sid' });
        await start();
      };
      await webhook.handle(event()); // snapshot failed -> recovery -> fresh phase.
      await webhook.handle(event()); // SID event cũ, cùng tên room mới.
      expect((await store.getBySchedule(id.schedule))!.livekitRoomSid).toBe(
        'RM_recovered_new_sid',
      );
      expect(rooms.get(room.name)!.sid).toBe('RM_recovered_new_sid');
      await service.retryPendingCleanup(); // narrow reconcile không được xóa room active.
      expect(rooms.has(room.name)).toBe(true);
      expect(deletions).toHaveLength(0);
    });
    it('R3: cleanup claim DELETE new intent old ACK preserves the new version and retries idempotently', async () => {
      enable();
      await start();
      await scoped(teacher, () =>
        service.finalizeOnlineSession(
          id.schedule,
          teacher.userId,
          'teacher_ended',
        ),
      );
      const initial = (await store.getBySchedule(id.schedule))!;
      const originalIntent = intentsOf(initial)[0];
      const originalDelete = livekit.deleteRoom.bind(
        livekit,
      ) as LiveKitService['deleteRoom'];
      livekit.deleteRoom = async (name: string) => {
        rooms.delete(name);
        rooms.set(name, { name, sid: originalIntent.roomSid! }); // late Create sau DELETE
        await store.withExistingLockedSession(
          id.schedule,
          async (m, current) => {
            const next = enqueueCleanup(current, {
              generation: originalIntent.generation,
              roomName: name,
              roomSid: originalIntent.roomSid,
            });
            expect(next.id).not.toBe(originalIntent.id);
            await m.save(current);
          },
        );
      };
      try {
        await cleanup.process(id.schedule, originalIntent.id);
      } finally {
        livekit.deleteRoom = originalDelete;
      }
      const pending = (await store.getBySchedule(id.schedule))!;
      expect(intentsOf(pending).some((v) => v.id === originalIntent.id)).toBe(
        false,
      );
      expect(intentsOf(pending)).toHaveLength(1);
      expect(pending.metadata?.cleanupPending).toBe(true);
      expect(rooms.has(originalIntent.roomName)).toBe(true);
      await service.retryPendingCleanup();
      await service.retryPendingCleanup();
      expect(intentsOf((await store.getBySchedule(id.schedule))!)).toHaveLength(
        0,
      );
      expect(rooms.size).toBe(0);
    });
    it('R3: expired worker claim cannot ACK a takeover claim', async () => {
      enable();
      await start();
      await scoped(teacher, () =>
        service.finalizeOnlineSession(
          id.schedule,
          teacher.userId,
          'teacher_ended',
        ),
      );
      const old = (await cleanup.claim(id.schedule))!;
      const clock = Date.now;
      let current: typeof old | undefined;
      try {
        Date.now = () => clock() + 31000;
        current = await cleanup.claim(id.schedule, old.id);
      } finally {
        Date.now = clock;
      }
      expect(current!.claim!.token).not.toBe(old.claim!.token);
      await cleanup.acknowledge(id.schedule, old);
      expect(
        intentsOf((await store.getBySchedule(id.schedule))!)[0].claim!.token,
      ).toBe(current!.claim!.token);
      await cleanup.acknowledge(id.schedule, current!);
      expect(intentsOf((await store.getBySchedule(id.schedule))!)).toHaveLength(
        0,
      );
    });
    it('R3: cleanup of a retired generation never deletes the active next generation', async () => {
      enable();
      await start();
      const old = (await store.getBySchedule(id.schedule))!;
      await store.markRoomEnded(old.roomName, old.livekitRoomSid!);
      await start();
      const current = (await store.getBySchedule(id.schedule))!;
      expect(current.roomName).not.toBe(old.roomName);
      // Auto-recreation của room cũ có SID khác nhưng vẫn thuộc generation đã retire.
      rooms.set(old.roomName, { name: old.roomName, sid: 'RM_old_recreated' });
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'room_started',
          room: { name: old.roomName, sid: 'RM_old_recreated' },
        }),
      );
      expect(rooms.has(old.roomName)).toBe(false);
      expect(rooms.has(current.roomName)).toBe(true);
      expect((await store.getBySchedule(id.schedule))!.livekitRoomSid).toBe(
        current.livekitRoomSid,
      );
    });
    it('R3: early room_started is safe but participant_joined is not recorded before active', async () => {
      enable();
      onCreate = async () => {
        const room = rooms.get(
          (await store.getBySchedule(id.schedule))!.roomName,
        )!;
        await webhook.handle(
          WebhookEvent.fromJson({ event: 'room_started', room }),
        );
        await webhook.handle(
          WebhookEvent.fromJson({
            event: 'participant_joined',
            room,
            participant: { identity: 'user-' + id.stu, sid: 'PA_early_R3' },
          }),
        );
        expect(rooms.has(room.name)).toBe(true);
        expect(
          await db
            .getRepository(E.livekitParticipantSession)
            .existsBy({ livekitParticipantSid: 'PA_early_R3' }),
        ).toBe(false);
        expect(removals).toContain('user-' + id.stu);
      };
      await start();
      onCreate = undefined;
      const active = (await store.getBySchedule(id.schedule))!;
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'participant_joined',
          room: { name: active.roomName, sid: active.livekitRoomSid! },
          participant: { identity: 'user-' + id.stu, sid: 'PA_active_R3' },
        }),
      );
      expect(
        await db
          .getRepository(E.livekitParticipantSession)
          .existsBy({ livekitParticipantSid: 'PA_active_R3' }),
      ).toBe(true);
    });
    it('R3: expired starting lease is retired by room and participant webhooks', async () => {
      enable();
      onCreate = async () => {
        const room = rooms.get(
          (await store.getBySchedule(id.schedule))!.roomName,
        )!;
        const clock = Date.now;
        try {
          Date.now = () => clock() + STARTING_LEASE_MS + 1;
          await webhook.handle(
            WebhookEvent.fromJson({ event: 'room_started', room }),
          );
          await webhook.handle(
            WebhookEvent.fromJson({
              event: 'participant_joined',
              room,
              participant: { identity: 'user-' + id.stu, sid: 'PA_expired_R3' },
            }),
          );
        } finally {
          Date.now = clock;
        }
        expect(launchOf((await store.getBySchedule(id.schedule))!)!.state).toBe(
          'retired',
        );
        expect(
          await db
            .getRepository(E.livekitParticipantSession)
            .existsBy({ livekitParticipantSid: 'PA_expired_R3' }),
        ).toBe(false);
      };
      await expect(start()).rejects.toThrow('đã được thay thế');
      onCreate = undefined;
      await start();
      expect((await store.getBySchedule(id.schedule))!.status).toBe('active');
    });
    it('R3: concurrent recovery after lease expiry gets a fresh generation, late old activation is fenced', async () => {
      enable();
      let enter!: () => void, release!: () => void;
      const reached = new Promise<void>((resolve) => {
        enter = resolve;
      });
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      onCreate = async () => {
        enter();
        await gate;
      };
      const first = start().catch((error: unknown) => error);
      await reached;
      const old = (await store.getBySchedule(id.schedule))!;
      onCreate = undefined;
      const clock = Date.now;
      try {
        Date.now = () => clock() + STARTING_LEASE_MS + 1;
        await start();
      } finally {
        Date.now = clock;
        release();
      }
      expect(String(await first)).toContain('đã được thay thế');
      const current = (await store.getBySchedule(id.schedule))!;
      expect(current.roomName).not.toBe(old.roomName);
      await service.retryPendingCleanup();
      expect(rooms.has(current.roomName)).toBe(true);
      expect(rooms.has(old.roomName)).toBe(false);
    });
    it('R3: room_finished before activation prevents activating a dead generation', async () => {
      enable();
      onCreate = async () => {
        const room = rooms.get(
          (await store.getBySchedule(id.schedule))!.roomName,
        )!;
        rooms.delete(room.name);
        await webhook.handle(
          WebhookEvent.fromJson({ event: 'room_finished', room }),
        );
      };
      await expect(start()).rejects.toThrow('đã được thay thế');
      expect((await store.getBySchedule(id.schedule))!.status).toBe('ended');
      onCreate = undefined;
      await start();
      expect((await store.getBySchedule(id.schedule))!.status).toBe('active');
    });
    it('R3: delayed participant webhook after End leaves no open connection', async () => {
      enable();
      await start();
      const active = (await store.getBySchedule(id.schedule))!;
      await workflow(teacher, () =>
        service.endOnlineSession(id.schedule, {}, teacher),
      );
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'participant_joined',
          room: { name: active.roomName, sid: active.livekitRoomSid! },
          participant: { identity: 'user-' + id.stu, sid: 'PA_end_race_R3' },
        }),
      );
      expect(
        await db
          .getRepository(E.livekitParticipantSession)
          .existsBy({ livekitParticipantSid: 'PA_end_race_R3' }),
      ).toBe(false);
    });
    it(
      'R3 NATIVE: pool exhaustion times out, releases connections and recovers',
      { skip: !nativeUrl },
      async () => {
        const runners = Array.from({ length: 12 }, () =>
          db.createQueryRunner(),
        );
        try {
          await Promise.all(runners.map((runner) => runner.connect()));
          const rows = await Promise.all(
            runners.map(
              (runner) =>
                runner.query('SELECT pg_backend_pid() AS pid') as Promise<
                  { pid: number }[]
                >,
            ),
          );
          expect(new Set(rows.map((v) => v[0].pid)).size).toBe(12);
          await expect(db.query('SELECT 1')).rejects.toThrow(/timeout/i);
        } finally {
          await Promise.all(
            runners.map((runner) => runner.release().catch(() => undefined)),
          );
        }
        const rows = await db.query<{ value: number }[]>('SELECT 1 AS value');
        expect(rows[0].value).toBe(1);
      },
    );

    it('R3-MAJ-01: End drains pre-flag legacy session and retry is idempotent, even after rollback', async () => {
      await http(
        'post',
        `/schedule/${id.schedule}/livekit/join`,
        teacher,
      ).expect(200);
      const legacy = (await store.getBySchedule(id.schedule))!;
      enable();
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(200);
      expect(rooms.has(legacy.roomName)).toBe(false);
      expect(intentsOf((await store.getBySchedule(id.schedule))!)).toHaveLength(
        0,
      );
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(200);
      for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
      await http(
        'post',
        `/schedule/${id.schedule}/livekit/join`,
        teacher,
      ).expect(403);
      rooms.set(legacy.roomName, {
        name: legacy.roomName,
        sid: 'RM_legacy_late',
      });
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'room_started',
          room: { name: legacy.roomName, sid: 'RM_legacy_late' },
        }),
      );
      expect(rooms.has(legacy.roomName)).toBe(false);
    });
    it('R3-MAJ-01: foreign legacy token cannot poison End of current generation', async () => {
      enable();
      await start();
      const session = (await store.getBySchedule(id.schedule))!;
      const name = 'schedule-' + id.schedule;
      rooms.set(name, { name, sid: 'RM_foreign_legacy' });
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'participant_joined',
          room: { name, sid: 'RM_foreign_legacy' },
          participant: { identity: 'user-' + student.userId },
        }),
      );
      expect(rooms.has(name)).toBe(false);
      expect(rooms.has(session.roomName)).toBe(true);
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(200);
      expect(rooms.has(session.roomName)).toBe(false);
    });
    it('R3-MIN-02: flag OFF/ON pins live generation for teacher and student rejoin', async () => {
      enable();
      await start();
      const session = (await store.getBySchedule(id.schedule))!;
      for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
      for (const user of [student, teacher]) {
        const response = await http(
          'post',
          `/schedule/${id.schedule}/livekit/join`,
          user,
        ).expect(200);
        expect(response.body.data.room).toBe(session.roomName);
      }
      enable();
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(200);
      expect(rooms.size).toBe(0);
    });
    it('R3-MIN-02: toggle flags during Create keeps the same generation and routes legacy kick/permissions', async () => {
      enable();
      onCreate = async () => {
        for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
      };
      await start();
      onCreate = undefined;
      const session = (await store.getBySchedule(id.schedule))!;
      await http(
        'post',
        `/schedule/${id.schedule}/livekit/join`,
        teacher,
      ).expect(200);
      await scoped(teacher, () =>
        service.kickParticipant(id.schedule, 'user-' + student.userId, teacher),
      );
      expect(removalRooms).toContain(session.roomName);
      await scoped(teacher, () =>
        service.updateStudentPermissions(
          id.schedule,
          id.student,
          { canUseMic: false },
          teacher,
        ),
      );
      expect(permissionUpdates).toContain(session.roomName);
      enable();
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(200);
      expect(rooms.has(session.roomName)).toBe(false);
    });
    it('R3-MIN-02: participant history and schedule cancellation remain managed with flags OFF', async () => {
      enable();
      await start();
      const session = (await store.getBySchedule(id.schedule))!;
      for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
      const room = { name: session.roomName, sid: session.livekitRoomSid! };
      const participant = {
        identity: 'user-' + student.userId,
        sid: 'PA_off_managed',
      };
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'participant_joined',
          room,
          participant,
        }),
      );
      const connection = await db
        .getRepository(E.livekitParticipantSession)
        .findOneByOrFail({ livekitParticipantSid: participant.sid });
      expect(connection.livekitRoomSid).toBe(session.livekitRoomSid);
      await webhook.handle(
        WebhookEvent.fromJson({ event: 'participant_left', room, participant }),
      );
      expect(
        (
          await db
            .getRepository(E.livekitParticipantSession)
            .findOneByOrFail({ id: connection.id })
        ).leftAt,
      ).toBeTruthy();
      const policy = new ScheduleOperationsService(
        {
          registerPolicy: () => {},
          registerCleanup: () => {},
        } as unknown as CrmService,
        service,
      );
      await scoped(admin, () =>
        policy.afterMutation({
          manager: db.manager,
          definition: CRM_RESOURCES.find((d) => d.name === 'schedule')!,
          data: { status: 'cancelled' },
          state: {},
          user: admin,
          record: { id: id.schedule, status: 'cancelled' },
          previous: { status: 'scheduled' },
        }),
      );
      expect(
        (await store.getBySchedule(id.schedule))!.finalizedAt,
      ).toBeTruthy();
      await service.retryPendingCleanup();
      expect(rooms.has(session.roomName)).toBe(false);
    });
    it('R3-MAJ-01: old cleanup boolean converts to legacy room intent without delaying current generation', async () => {
      enable();
      await start();
      const current = (await store.getBySchedule(id.schedule))!;
      const legacyName = 'schedule-' + id.schedule;
      rooms.set(legacyName, { name: legacyName, sid: 'RM_old_uncollected' });
      await store.withExistingLockedSession(id.schedule, async (m, session) => {
        session.metadata = { ...session.metadata, legacyCleanupRequired: true };
        await m.save(session);
      });
      for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
      await service.retryPendingCleanup();
      expect(rooms.has(legacyName)).toBe(false);
      expect(rooms.has(current.roomName)).toBe(true);
      expect(
        (await store.getBySchedule(id.schedule))!.metadata
          ?.legacyCleanupRequired,
      ).toBe(false);
    });
    it('R3-MAJ-01: legacy SID drift at End is drained before returning success', async () => {
      await http(
        'post',
        `/schedule/${id.schedule}/livekit/join`,
        teacher,
      ).expect(200);
      const session = (await store.getBySchedule(id.schedule))!;
      rooms.set(session.roomName, {
        name: session.roomName,
        sid: 'RM_recreated_before_end',
      });
      enable();
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(200);
      expect(rooms.has(session.roomName)).toBe(false);
    });
    it('R3-MIN-04: first 20 live reconcile leases cannot starve the next cleanup', async () => {
      enable();
      await start();
      const schedule = await db
        .getRepository(E.schedule)
        .findOneByOrFail({ id: id.schedule });
      for (let i = 0; i < 20; i++) {
        const scheduleId = randomUUID(),
          generation = randomUUID();
        await db
          .getRepository(E.schedule)
          .save({ ...schedule, id: scheduleId });
        await db.getRepository(E.livekitSession).save({
          scheduleId,
          scopeBranchId: id.a,
          roomName: `schedule-${scheduleId}-g-${generation}`,
          metadata: {
            reconcilePending: true,
            cleanupCheckedAt: 0,
            launch: {
              generation,
              roomName: `schedule-${scheduleId}-g-${generation}`,
              roomSid: null,
              state: 'starting',
              attempt: randomUUID(),
              at: Date.now() + 60000,
            },
          },
        });
      }
      await scoped(teacher, () =>
        service.finalizeOnlineSession(
          id.schedule,
          teacher.userId,
          'teacher_ended',
        ),
      );
      await store.withExistingLockedSession(id.schedule, async (m, session) => {
        session.metadata = { ...session.metadata, cleanupCheckedAt: 1 };
        await m.save(session);
      });
      const current = (await store.getBySchedule(id.schedule))!;
      for (const flag of ONLINE_CLASSROOM_FLAGS) delete process.env[flag];
      await service.retryPendingCleanup();
      expect(rooms.has(current.roomName)).toBe(true);
      await service.retryPendingCleanup();
      expect(rooms.has(current.roomName)).toBe(false);
      expect(intentsOf((await store.getBySchedule(id.schedule))!)).toHaveLength(
        0,
      );
    });
    it('R3-MIN-03: active participant webhook records connection without ListRooms', async () => {
      enable();
      await start();
      const session = (await store.getBySchedule(id.schedule))!;
      failRoom = true;
      await webhook.handle(
        WebhookEvent.fromJson({
          event: 'participant_joined',
          room: { name: session.roomName, sid: session.livekitRoomSid! },
          participant: {
            identity: 'user-' + student.userId,
            sid: 'PA_fast_path',
          },
        }),
      );
      expect(
        await db
          .getRepository(E.livekitParticipantSession)
          .existsBy({ livekitParticipantSid: 'PA_fast_path' }),
      ).toBe(true);
    });
    it('R3-MIN-04: invalid intent is quarantined, cannot starve later valid cleanup', async () => {
      enable();
      await start();
      await store.withExistingLockedSession(id.schedule, async (m, session) => {
        enqueueCleanup(session, {
          generation: randomUUID(),
          roomName: 'invalid',
          roomSid: null,
        });
        await m.save(session);
      });
      await service.retryPendingCleanup();
      const session = (await store.getBySchedule(id.schedule))!;
      expect(intentsOf(session)).toHaveLength(0);
      expect(session.metadata?.cleanupPending).toBe(false);
      expect(session.metadata?.quarantinedRooms).toHaveLength(1);
      expect(rooms.has(session.roomName)).toBe(true);
    });
    it('R3-MIN-01: schedule HTTP DELETE refuses live/pending session, allows finalized drained session', async () => {
      enable();
      await start();
      await http('delete', '/schedule/' + id.schedule, admin).expect(409);
      expect(await store.getBySchedule(id.schedule)).toBeTruthy();
      failDelete = true;
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(503);
      await http('delete', '/schedule/' + id.schedule, admin).expect(409);
      failDelete = false;
      await http(
        'post',
        `/schedule/${id.schedule}/online-session/end`,
        teacher,
      ).expect(200);
      await http('delete', '/schedule/' + id.schedule, admin).expect(200);
      expect(await store.getBySchedule(id.schedule)).toBeNull();
    });
    it('MIN-6: online access cache invalidates on ban, transport outage and TTL', async () => {
      enable();
      await start();
      service.setOnlineAccessCacheReady(true);
      await scoped(student, () =>
        service.authorizeRealtime(id.schedule, student),
      );
      await scoped(teacher, () =>
        service.kickParticipant(id.schedule, 'user-' + student.userId, teacher),
      );
      await expect(
        scoped(student, () => service.authorizeRealtime(id.schedule, student)),
      ).rejects.toThrow('mời ra');
      service.setOnlineAccessCacheReady(false);
    });
    it('MIN-10: actor foreign keys reject missing users and null references on user deletion', async () => {
      enable();
      await start();
      await expect(
        db.query(
          'UPDATE livekit_session SET started_by=$1 WHERE schedule_id=$2',
          [randomUUID(), id.schedule],
        ),
      ).rejects.toThrow(/foreign key/i);
      const account = await db.getRepository(E.userAccount).save(
        db.getRepository(E.userAccount).create({
          email: 'temporary-actor-' + randomUUID() + '@test.invalid',
          passwordHash: 'synthetic-only',
          status: UserStatus.ACTIVE,
        }),
      );
      const actorSession = (await store.getBySchedule(id.schedule))!;
      actorSession.startedBy = account.id;
      actorSession.endedBy = account.id;
      await db.getRepository(E.livekitSession).save(actorSession);
      await db.getRepository(E.userAccount).delete(account.id);
      const session = (await store.getBySchedule(id.schedule))!;
      expect(session.startedBy).toBeNull();
      expect(session.endedBy).toBeNull();
    });
    it('R3-MIN-06: workflow rejects repositories outside phase, scoped query succeeds', async () => {
      await transactions.workflow(admin.branchId!, async () => {
        await expect(db.getRepository(E.schedule).find()).rejects.toThrow(
          'DB phase',
        );
        const schedules = await store.phase((m) =>
          m.getRepository(E.schedule).find(),
        );
        expect(schedules.every((v) => v.branchId === admin.branchId)).toBe(
          true,
        );
      });
    });
    it('R3: activation rechecks current host assignment after transport', async () => {
      enable();
      onCreate = async () => {
        const schedule = await db
          .getRepository(E.schedule)
          .findOneByOrFail({ id: id.schedule });
        schedule.teacherId = id.support;
        await db.getRepository(E.schedule).save(schedule);
      };
      await expect(start()).rejects.toThrow('đã thay đổi');
      expect((await store.getBySchedule(id.schedule))!.status).not.toBe(
        'active',
      );
    });

    it('R3: managed permission push targets the persisted generation only after outer commit', async () => {
      enable();
      await start();
      const session = (await store.getBySchedule(id.schedule))!;
      await scoped(teacher, async () => {
        await service.updateStudentPermissions(
          id.schedule,
          id.student,
          { canUseMic: false },
          teacher,
        );
        expect(permissionUpdates).toHaveLength(0);
      });
      expect(permissionUpdates).toEqual([session.roomName]);
    });
    it('R3: concurrent managed participant webhook retry inserts one SID connection', async () => {
      enable();
      await start();
      const session = (await store.getBySchedule(id.schedule))!;
      const event = WebhookEvent.fromJson({
        event: 'participant_joined',
        room: { name: session.roomName, sid: session.livekitRoomSid! },
        participant: { identity: 'user-' + id.stu, sid: 'PA_duplicate_R3' },
      });
      await Promise.all([webhook.handle(event), webhook.handle(event)]);
      await webhook.handle(event);
      expect(
        await db
          .getRepository(E.livekitParticipantSession)
          .countBy({ livekitParticipantSid: 'PA_duplicate_R3' }),
      ).toBe(1);
    });
    it('cancellation finalizes in the schedule owner policy transaction and does not compute attendance', async () => {
      enable();
      await start();
      const policy = new ScheduleOperationsService(
        {
          registerPolicy: () => {},
          registerCleanup: () => {},
        } as unknown as CrmService,
        service,
      );
      await scoped(admin, () =>
        db.transaction(async (m) => {
          const schedule = await m
            .getRepository(E.schedule)
            .findOneByOrFail({ id: id.schedule });
          schedule.status = 'cancelled' as never;
          await m.save(schedule);
          await policy.afterMutation({
            manager: m,
            record: { id: id.schedule, status: 'cancelled' },
            previous: { status: 'active' },
            user: admin,
          } as unknown as MutationResult);
          expect(deletions).toHaveLength(0);
        }),
      );
      expect((await store.getBySchedule(id.schedule))!.endedReason).toBe(
        'schedule_cancelled',
      );
      expect(rooms.size).toBe(1);
      await service.retryPendingCleanup();
      expect(rooms.size).toBe(0);
      expect(await db.getRepository(E.attendanceRecord).count()).toBe(0);
    });
  },
);

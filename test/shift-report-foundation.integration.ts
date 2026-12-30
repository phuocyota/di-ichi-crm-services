/* PostgreSQL pg / Supertest trả catalog và HTTP payload động; assertions bên dưới kiểm chứng shape. */
/* eslint-disable @typescript-eslint/no-unsafe-call, @typescript-eslint/unbound-method, @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-floating-promises */
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { describe, it, before, after, beforeEach } from 'node:test';
import { expect } from 'expect';
import { PGlite } from '@electric-sql/pglite';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import {
  DataSource,
  EntityManager,
  QueryRunner,
  getMetadataArgsStorage,
} from 'typeorm';
import { CRM_ENTITIES } from '../src/modules/entities';
import { BaseEntity } from '../src/common/sql/base.entity';
import { BranchTransactionService } from '../src/common/branch-scope/branch-transaction.service';
import { BranchWriteGuard } from '../src/common/branch-scope/branch-write-guard.service';
import { BranchScopeSubscriber } from '../src/common/branch-scope/branch-scope.subscriber';
import { ShiftReportIntegritySubscriber } from '../src/modules/shift-report/shift-report-integrity.subscriber';
import { PortalReferenceSubscriber } from '../src/modules/portal/portal-reference.subscriber';
import { PermissionSeedService } from '../src/modules/permission/permission-seed.service';
import { AccountProvisioningService } from '../src/modules/user-account/account-provisioning.service';
import { WORK_SHIFT_EMPLOYEE_ROLE } from '../src/modules/work-shifts/work-shift.permissions';
import { hasRolePermission } from '../src/modules/permission/role-permission.query';
import { ValidationPipe } from '@nestjs/common';
import { UserType } from '../src/common/enum/user-type.enum';
import { ShiftReportService } from '../src/modules/shift-report/shift-report.service';
import {
  ShiftReportInputDto,
  UpdateShiftReportDto,
} from '../src/modules/shift-report/shift-report.dto';
import { SHIFT_REPORT_PERMISSIONS } from '../src/modules/shift-report/shift-report.permissions';
import { ReplaceApplicationTriggers1793923200000 } from '../src/database/migrations/1793923200000-ReplaceApplicationTriggers';
import { AddShiftReportFoundation1793836800000 } from '../src/database/migrations/1793836800000-AddShiftReportFoundation';
import { resolveBranchSecurityBootstrapTables } from '../src/database/branch-security-bootstrap';

type Row = Record<string, unknown>;
const tables = [
  'shift_report_template',
  'shift_report',
  'shift_report_revision',
];
describe(
  'Trigger-free persistence — migrations, application integrity and PostgreSQL RLS',
  { timeout: 120000 },
  () => {
    let embedded: PGlite, socket: PGLiteSocketServer, db: DataSource;
    let fixture: {
      a: string;
      b: string;
      departmentA: string;
      departmentB: string;
      staffA: string;
      staffB: string;
      userA: string;
      userB: string;
      reviewer: string;
      reviewerStaff: string;
    };
    before(async () => {
      embedded = new PGlite({ extensions: { 'uuid-ossp': uuid_ossp } });
      socket = new PGLiteSocketServer({
        db: embedded,
        host: '127.0.0.1',
        port: 0,
      });
      await socket.start();
      db = new DataSource({
        type: 'postgres',
        host: '127.0.0.1',
        port: Number(socket.getServerConn().split(':').pop()),
        username: 'postgres',
        database: 'postgres',
        entities: CRM_ENTITIES,
        migrations: [join(__dirname, '../src/database/migrations/*{.ts,.js}')],
        synchronize: false,
        installExtensions: false,
        migrationsTransactionMode: 'all',
        extra: { max: 1 },
      });
      await db.initialize();
      const applied = await db.runMigrations();
      expect(
        applied.findIndex((m) =>
          m.name.startsWith('EnsureClassroomParticipantPermission'),
        ),
      ).toBeLessThan(
        applied.findIndex((m) => m.name.startsWith('EnforceAdminBranchScope')),
      );
      await db.query('CREATE ROLE report_test_app NOSUPERUSER NOBYPASSRLS');
      await db.query('GRANT USAGE ON SCHEMA public TO report_test_app');
      await db.query(
        'GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO report_test_app',
      );
      new BranchScopeSubscriber(
        db,
        new BranchWriteGuard(new BranchTransactionService(db)),
      );
      new PortalReferenceSubscriber(db);
      new ShiftReportIntegritySubscriber(db);
    });
    after(async () => {
      if (db?.isInitialized) await db.destroy();
      await socket?.stop();
      await embedded?.close();
    });
    beforeEach(async () => {
      await db.query(
        'TRUNCATE shift_report_revision,shift_report,shift_report_template,department,branch CASCADE',
      );
      fixture = {
        a: randomUUID(),
        b: randomUUID(),
        departmentA: randomUUID(),
        departmentB: randomUUID(),
        staffA: randomUUID(),
        staffB: randomUUID(),
        userA: randomUUID(),
        userB: randomUUID(),
        reviewer: randomUUID(),
        reviewerStaff: randomUUID(),
      };
      for (const [id, code] of [
        [fixture.a, 'A'],
        [fixture.b, 'B'],
      ])
        await db.query(
          "INSERT INTO branch(id,scope_branch_id,code,name,status) VALUES($1,$1,$2,$2,'active')",
          [id, code],
        );
      // Phòng ban dùng chung mọi chi nhánh (`scope_branch_id` luôn NULL).
      for (const [id, code] of [
        [fixture.departmentA, 'DEPT-A'],
        [fixture.departmentB, 'DEPT-B'],
      ])
        await db.query(
          "INSERT INTO department(id,code,name,status) VALUES($1,$2,$2,'active')",
          [id, code],
        );
      for (const [staff, user, branch, department, code] of [
        [
          fixture.staffA,
          fixture.userA,
          fixture.a,
          fixture.departmentA,
          'STAFF-A',
        ],
        [
          fixture.staffB,
          fixture.userB,
          fixture.b,
          fixture.departmentB,
          'STAFF-B',
        ],
        [
          fixture.reviewerStaff,
          fixture.reviewer,
          fixture.a,
          fixture.departmentA,
          'REVIEWER-A',
        ],
      ]) {
        await db.query(
          "INSERT INTO staff(id,scope_branch_id,code,branch_id,department_id,name,type,status) VALUES($1,$2,$3,$2,$4,$3,'KINH_DOANH','active')",
          [staff, branch, code, department],
        );
        await db.query(
          "INSERT INTO public.\"user\"(id,scope_branch_id,staff_id,email,password_hash,status) VALUES($1,$2,$3,$4,'test-only','ACTIVE')",
          [user, branch, staff, code + '@example.test'],
        );
      }
    });
    function save(manager: EntityManager, table: string, row: Row) {
      const repo = manager.getRepository<Row>(table);
      return repo.save(repo.create(row));
    }
    async function patch(
      manager: EntityManager,
      table: string,
      id: string,
      row: Row,
    ) {
      const repo = manager.getRepository<Row>(table);
      const old = await repo.findOneOrFail({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      return repo.save(Object.assign(old, row));
    }
    function tx<T>(work: (m: EntityManager) => Promise<T>) {
      return db.transaction(work);
    }
    function branch<T>(id: string, work: (m: EntityManager) => Promise<T>) {
      return tx(async (m) => {
        await m.query('SET LOCAL ROLE report_test_app');
        await m.query("SELECT set_config('crm.branch_id',$1,true)", [id]);
        return work(m);
      });
    }
    async function template(
      branchId = fixture.a,
      department = fixture.departmentA,
      version = 1,
    ) {
      return tx(async (m) => {
        const row = await save(m, 'shift_report_template', {
          scopeBranchId: branchId,
          departmentId: department,
          code: 'END_SHIFT',
          version,
          name: 'Template',
          definition: { schemaVersion: 1 },
        });
        await patch(m, 'shift_report_template', String(row.id), {
          status: 'published',
          lockVersion: 2,
          publishedAt: new Date(),
          definitionHash: 'a'.repeat(64),
        });
        return String(row.id);
      });
    }
    function reportData(templateId: string, extra: Row = {}): Row {
      return {
        scopeBranchId: fixture.a,
        ownerStaffId: fixture.staffA,
        ownerUserId: fixture.userA,
        departmentId: fixture.departmentA,
        templateId,
        workDate: '2026-11-04',
        shiftCode: 'AM',
        timezone: 'Asia/Ho_Chi_Minh',
        periodStartAt: new Date('2026-11-04T01:00:00Z'),
        periodEndAt: new Date('2026-11-04T05:00:00Z'),
        contextSnapshot: { schemaVersion: 1 },
        draftPayload: { schemaVersion: 1 },
        ...extra,
      };
    }
    async function report(templateId: string, extra: Row = {}) {
      return String(
        (
          await tx((m) =>
            save(m, 'shift_report', reportData(templateId, extra)),
          )
        ).id,
      );
    }
    async function submit(m: EntityManager, id: string) {
      const parent = await m
        .getRepository<Row>('shift_report')
        .findOneOrFail({ where: { id }, lock: { mode: 'pessimistic_write' } });
      const time = new Date();
      const no = Number(parent.submissionNo) + 1;
      const revision = await save(m, 'shift_report_revision', {
        scopeBranchId: parent.scopeBranchId,
        reportId: id,
        revisionNo: no,
        submittedFromVersion: parent.version,
        submitRequestId: randomUUID(),
        submittedByUserId: parent.ownerUserId,
        submittedAt: time,
        snapshot: { schemaVersion: 1, notes: 'Frozen' },
        snapshotHash: 'b'.repeat(64),
      });
      await patch(m, 'shift_report', id, {
        status: 'submitted',
        version: Number(parent.version) + 1,
        submissionNo: no,
        lastSubmittedAt: time,
      });
      return String(revision.id);
    }
    async function decide(
      m: EntityManager,
      id: string,
      revisionId: string,
      status = 'changes_requested',
      actor = fixture.reviewer,
    ) {
      const parent = await m
        .getRepository<Row>('shift_report')
        .findOneOrFail({ where: { id }, lock: { mode: 'pessimistic_write' } });
      await patch(m, 'shift_report_revision', revisionId, {
        reviewStatus: status,
        reviewRequestId: randomUUID(),
        reviewerUserId: actor,
        reviewedAt: new Date(),
        reviewComment: 'Bổ sung',
        reviewerSnapshot: {},
        reviewedFromVersion: parent.version,
        reviewFingerprint: 'c'.repeat(64),
      });
      await patch(m, 'shift_report', id, {
        status,
        version: Number(parent.version) + 1,
      });
    }
    it('runs an older pending migration after a newer ledger entry, preserves existing schema including drift, and reverts without dropping legacy data', async () => {
      const name = 'EnsureClassroomParticipantPermission1793480000000';
      const snapshot = () =>
        db.query(`SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity,
        (SELECT jsonb_agg(row(a.attname,a.atttypid,a.attnotnull) ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped) cols,
        (SELECT jsonb_agg(pg_get_constraintdef(k.oid) ORDER BY k.conname) FROM pg_constraint k WHERE k.conrelid=c.oid) constraints,
        (SELECT jsonb_agg(indexdef ORDER BY indexname) FROM pg_indexes WHERE tablename=c.relname) indexes
        FROM pg_class c WHERE c.oid='public.classroom_participant_permission'::regclass`);
      // A deliberate, visible drift must remain unchanged: this repair never owns an existing table.
      await db.query(
        'ALTER TABLE classroom_participant_permission ADD COLUMN legacy_extra text',
      );
      const before = await snapshot();
      await db.query('CREATE TABLE online_test_ddl_log(tag text)');
      await db.query(
        `CREATE FUNCTION online_test_ddl_capture() RETURNS event_trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO online_test_ddl_log VALUES(tg_tag); END $$`,
      );
      await db.query(
        'CREATE EVENT TRIGGER online_test_ddl ON ddl_command_end EXECUTE FUNCTION online_test_ddl_capture()',
      );
      await db.query('TRUNCATE online_test_ddl_log');
      await db.query('DELETE FROM migrations WHERE name=$1', [name]);
      const [newer] = await db.query(
        'SELECT max(timestamp)::bigint AS timestamp FROM migrations',
      );
      expect(Number(newer.timestamp)).toBeGreaterThan(1793480000000);
      expect((await db.runMigrations()).map((m) => m.name)).toEqual([name]);
      expect(await snapshot()).toEqual(before);
      // TypeORM reverts by execution id, not by timestamp: the older migration is last now.
      await db.undoLastMigration();
      expect(await snapshot()).toEqual(before);
      expect((await db.runMigrations()).map((m) => m.name)).toEqual([name]);
      await db.query(
        'ALTER TABLE classroom_participant_permission DROP COLUMN legacy_extra',
      );
      const constraints = await db.query(
        `SELECT contype,pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid='classroom_participant_permission'::regclass`,
      );
      expect(
        constraints.filter((r: { contype: string }) => r.contype === 'f'),
      ).toHaveLength(2);
      expect(
        constraints.some((r: { def: string }) =>
          r.def.includes('UNIQUE (schedule_id, student_id)'),
        ),
      ).toBe(true);
      expect(
        (
          await db.query(
            `SELECT count(*)::int n FROM pg_policies WHERE tablename='classroom_participant_permission'`,
          )
        )[0].n,
      ).toBe(4);
    });
    it('round trips additive online migrations, preserves legacy tables, and verifies columns, indexes, foreign keys and forced RLS', async () => {
      // S1-00 was last executed by the previous test; TypeORM rollback uses execution id.
      // Hoàn tác cả các migration bổ sung sau nhóm online.
      for (let i = 0; i < 10; i++) await db.undoLastMigration();
      // Dữ liệu cũ: phòng ban trùng tên ở chi nhánh khác, được nhân sự và hồ sơ chờ HRM tham chiếu.
      const duplicate = randomUUID();
      await db.query(
        "INSERT INTO department(id,scope_branch_id,code,name,status) VALUES($1,$2,'DEPT-A-B','  dept-a ','inactive')",
        [duplicate, fixture.b],
      );
      await db.query('UPDATE staff SET department_id=$1 WHERE id=$2', [
        duplicate,
        fixture.staffB,
      ]);
      // Bản trùng đang được mẫu báo cáo cuối ca tham chiếu: báo cáo cuối ca không bị sửa.
      const reported = randomUUID();
      await db.query(
        "INSERT INTO department(id,scope_branch_id,code,name,status) VALUES($1,$2,'DEPT-B-A','DEPT-B','active')",
        [reported, fixture.a],
      );
      const reportedTemplate = await template(fixture.a, reported);
      const [draft] = await db.query(
        "INSERT INTO crm_workspace_record(kind,name,scope_branch_id,content) VALUES('hrm-employee-draft','Hồ sơ chờ',$1,jsonb_build_object('departmentId',$2::text)) RETURNING id",
        [fixture.b, duplicate],
      );
      expect(
        (
          await db.query(
            "SELECT to_regclass('public.online_session_participant') tbl",
          )
        )[0].tbl,
      ).toBeNull();
      expect(
        (
          await db.query(
            "SELECT to_regclass('public.classroom_participant_permission') tbl",
          )
        )[0].tbl,
      ).toBeTruthy();
      expect((await db.runMigrations()).map((m) => m.name)).toEqual([
        'EnsureClassroomParticipantPermission1793480000000',
        'ExtendLiveKitSessionLifecycle1794528000000',
        'AddOnlineSessionParticipantAndWebhookEvent1794528000001',
        'AddOnlineActorForeignKeys1794528000002',
        'AddLibraryLessonAiDescription1794614400000',
        'AllowHrSchedulerGlobalRole1794700800000',
        'MakeDepartmentGlobal1794787200000',
        'AllowWorkShiftEmployeeGlobalRole1794873600000',
        'CreateWorkAttendanceCheck1794960000000',
        'AddClassroomRecordingControl1795046400000',
      ]);
      // Ghi hình lớp học: cột/độ rỗng khớp entity (created_at legacy là timestamptz nên không so kiểu).
      const recordingColumns = await db.query(
        "SELECT column_name,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='livekit_recording'",
      );
      const recordingMetadata = db.getMetadata('livekit_recording');
      expect(
        recordingColumns
          .map((r: { column_name: string }) => r.column_name)
          .sort(),
      ).toEqual(recordingMetadata.columns.map((c) => c.databaseName).sort());
      for (const column of recordingMetadata.columns)
        expect(
          recordingColumns.find(
            (r: { column_name: string }) =>
              r.column_name === column.databaseName,
          ).is_nullable,
        ).toBe(column.isNullable ? 'YES' : 'NO');
      expect(
        (
          await db.query(
            "SELECT indexdef FROM pg_indexes WHERE indexname='uq_livekit_recording_live_session'",
          )
        )[0].indexdef,
      ).toContain('UNIQUE');
      expect(
        await db.query(
          'SELECT id,scope_branch_id FROM department WHERE id=ANY($1::uuid[]) ORDER BY code',
          [[fixture.departmentA, duplicate]],
        ),
      ).toEqual([{ id: fixture.departmentA, scope_branch_id: null }]);
      expect(
        await db.query(
          'SELECT department_id FROM shift_report_template WHERE id=$1',
          [reportedTemplate],
        ),
      ).toEqual([{ department_id: reported }]);
      expect(
        await db.query(
          'SELECT scope_branch_id,status FROM department WHERE id=$1',
          [reported],
        ),
      ).toEqual([{ scope_branch_id: null, status: 'inactive' }]);
      expect(
        (
          await db.query('SELECT department_id FROM staff WHERE id=$1', [
            fixture.staffB,
          ])
        )[0].department_id,
      ).toBe(fixture.departmentA);
      expect(
        (
          await db.query(
            "SELECT content->>'departmentId' AS department FROM crm_workspace_record WHERE id=$1",
            [draft.id],
          )
        )[0].department,
      ).toBe(fixture.departmentA);
      for (const name of [
        'classroom_participant_permission',
        'online_session_participant',
        'livekit_webhook_event',
      ]) {
        const [flags] = await db.query(
          "SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid=to_regclass('public.'||$1)",
          [name],
        );
        expect(flags).toEqual({
          relrowsecurity: true,
          relforcerowsecurity: true,
        });
        expect(
          (
            await db.query(
              'SELECT count(*)::int n FROM pg_policies WHERE tablename=$1',
              [name],
            )
          )[0].n,
        ).toBe(4);
        const actual = await db.query(
          "SELECT column_name,data_type,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name=$1",
          [name],
        );
        const metadata = db.getMetadata(name);
        expect(
          actual.map((r: { column_name: string }) => r.column_name).sort(),
        ).toEqual(metadata.columns.map((c) => c.databaseName).sort());
        for (const column of metadata.columns) {
          const row = actual.find(
            (r: { column_name: string }) =>
              r.column_name === column.databaseName,
          );
          expect(row.is_nullable).toBe(column.isNullable ? 'YES' : 'NO');
          expect(row.data_type).toBe(db.driver.normalizeType(column));
        }
      }
      expect(
        (
          await db.query(
            "SELECT count(*)::int n FROM pg_constraint WHERE conrelid='online_session_participant'::regclass AND contype='f'",
          )
        )[0].n,
      ).toBe(5);
      const indices = await db.query(
        "SELECT indexdef FROM pg_indexes WHERE tablename IN ('online_session_participant','livekit_webhook_event','livekit_participant_session')",
      );
      expect(
        indices.some((r: { indexdef: string }) =>
          r.indexdef.includes('WHERE (left_at IS NULL)'),
        ),
      ).toBe(true);
      expect(
        indices.some((r: { indexdef: string }) =>
          r.indexdef.includes('computed_at DESC'),
        ),
      ).toBe(true);
      expect(
        (
          await db.query(
            "SELECT count(*)::int n FROM pg_constraint WHERE conrelid='online_session_participant'::regclass AND contype='c'",
          )
        )[0].n,
      ).toBe(6);
      await branch(fixture.a, async (m) => {
        for (const name of [
          'online_session_participant',
          'livekit_webhook_event',
        ]) {
          expect(await m.getRepository(name).count()).toBe(0);
        }
      });
    });
    it('replays trigger-free migrations and removes legacy custom triggers without touching FK triggers', async () => {
      expect(await db.runMigrations()).toEqual([]);
      const { needsTriggerCutover } =
        require('../scripts/pending-trigger-cutover.cjs') as {
          needsTriggerCutover(db: DataSource): Promise<boolean>;
        };
      expect(await needsTriggerCutover(db)).toBe(false);
      const [ledger] = await db.query(
        "SELECT id,timestamp,name FROM migrations WHERE name='ReplaceApplicationTriggers1793923200000'",
      );
      await db.query(
        "DELETE FROM migrations WHERE name='ReplaceApplicationTriggers1793923200000'",
      );
      expect(await needsTriggerCutover(db)).toBe(true);
      await db.query(
        'INSERT INTO migrations(id,timestamp,name) VALUES($1,$2,$3)',
        [ledger.id, ledger.timestamp, ledger.name],
      );

      const rows = await db.query(
        "SELECT t.tgname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal",
      );
      expect(rows).toHaveLength(0);
      const [internal] = await db.query(
        'SELECT count(*)::int n FROM pg_trigger WHERE tgisinternal',
      );
      expect(internal.n).toBeGreaterThan(0);
      await db.query(
        'CREATE FUNCTION public.shift_report_template_guard() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$',
      );
      await db.query(
        'CREATE TRIGGER shift_report_template_immutable BEFORE UPDATE ON shift_report_template FOR EACH ROW EXECUTE FUNCTION public.shift_report_template_guard()',
      );
      await tx((m) =>
        new ReplaceApplicationTriggers1793923200000().up(m.queryRunner!),
      );
      expect(
        await db.query('SELECT 1 FROM pg_trigger WHERE NOT tgisinternal'),
      ).toHaveLength(0);
    });
    it('keeps strict metadata and four RLS policies per table without domain triggers', async () => {
      expect(
        getMetadataArgsStorage()
          .columns.filter((c) => c.target === BaseEntity)
          .map((c) => c.options.name ?? c.propertyName)
          .sort(),
      ).toEqual(
        ['id', 'created_at', 'updated_at', 'created_by', 'updated_by'].sort(),
      );
      for (const table of tables) {
        expect(
          db.getMetadata(table).findColumnWithPropertyName('scopeBranchId')
            ?.isNullable,
        ).toBe(false);
        expect(
          (
            await db.query(
              "SELECT count(*)::int n FROM pg_policies WHERE schemaname='public' AND tablename=$1",
              [table],
            )
          )[0].n,
        ).toBe(4);
      }
      await branch(fixture.a, async (m) => {
        expect(
          (await m.query('SELECT branch_security.ready() ready'))[0].ready,
        ).toBe(true);
      });
    });
    it('seeds feature permissions idempotently through application guards', async () => {
      await new PermissionSeedService(db).onApplicationBootstrap();
      await new PermissionSeedService(db).onApplicationBootstrap();
      expect(
        await db.query(
          'SELECT code FROM permission WHERE code=ANY($1::text[])',
          [SHIFT_REPORT_PERMISSIONS.map((p) => p.code)],
        ),
      ).toHaveLength(SHIFT_REPORT_PERMISSIONS.length);
    });
    it('provisions the shared check-in role under the employee branch RLS scope', async () => {
      await new PermissionSeedService(db).onApplicationBootstrap();
      const accountId = await branch(fixture.a, async (m) => {
        const staff = await save(m, 'staff', {
          branchId: fixture.a,
          code: 'RLS-CHECK-IN',
          name: 'Check-in',
          type: 'CSKH',
          status: 'active',
        });
        const account =
          await new AccountProvisioningService().createLinkedAccount(
            m,
            { staffId: String(staff.id) },
            {
              email: 'rls-check-in@example.test',
              passwordHash: 'unused-by-this-test',
            },
            { userId: fixture.userB, branchId: fixture.a },
            fixture.a,
            WORK_SHIFT_EMPLOYEE_ROLE,
          );
        expect(
          await hasRolePermission(m, account.id, 'workShift.checkIn'),
        ).toBe(true);
        expect(await hasRolePermission(m, account.id, 'workShift.assign')).toBe(
          false,
        );
        return account.id;
      });
      await branch(fixture.b, async (m) => {
        expect(await hasRolePermission(m, accountId, 'workShift.checkIn')).toBe(
          false,
        );
      });
    });
    describe('báo cáo cuối ca: nhân viên nhập, admin xem', () => {
      const pipe = new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      const body = (extra: Row = {}, content: Row = {}) => ({
        workDate: '2026-12-30',
        shiftCode: 'MORNING',
        start: '07:30',
        end: '14:30',
        content: {
          kpiGroup: 'cskh',
          tasks: [
            { content: ' Trực văn phòng ', status: 'done' },
            { content: 'Nhập liệu CRM', status: 'doing' },
          ],
          kpis: { calls: 0, messages: 5 },
          ...content,
        },
        ...extra,
      });
      const input = (value: Row): Promise<ShiftReportInputDto> =>
        pipe.transform(value, { type: 'body', metatype: ShiftReportInputDto });
      const change = (value: Row): Promise<UpdateShiftReportDto> =>
        pipe.transform(value, { type: 'body', metatype: UpdateShiftReportDto });
      const actor = (userId: string, branchId: string, admin = false) => ({
        userId,
        branchId,
        userType: admin ? UserType.ADMIN : UserType.CSKH,
      });
      let requests: BranchTransactionService;
      before(async () => {
        await db.query(
          'GRANT USAGE ON SCHEMA branch_security TO report_test_app',
        );
        await db.query(
          'GRANT SELECT ON ALL TABLES IN SCHEMA branch_security TO report_test_app',
        );
        requests = new BranchTransactionService(db);
        requests.onModuleInit();
      });
      /** Chạy service như một request: transaction chi nhánh, vai trò DB chịu RLS. */
      const as = async <T>(
        branchId: string,
        work: (s: ShiftReportService) => Promise<T>,
      ) => {
        // Pool một kết nối: đổi vai trò ở mức phiên để `run` kiểm tra RLS như production.
        await db.query('SET ROLE report_test_app');
        try {
          return await requests.run(branchId, () =>
            work(new ShiftReportService(db)),
          );
        } finally {
          await db.query('RESET ROLE');
        }
      };

      it('tạo, sửa rồi gửi; admin chỉ thấy sau khi gửi và báo cáo bị khóa', async () => {
        const me = actor(fixture.userA, fixture.a);
        const admin = actor(fixture.reviewer, fixture.a, true);
        const dto = await input(body());
        const draft = await as(fixture.a, (s) => s.createMine(me, dto));
        expect(draft).toMatchObject({
          status: 'draft',
          version: 1,
          submittedAt: null,
          taskCount: 2,
          doneCount: 1,
          staff: { name: 'STAFF-A', phone: '', position: '' },
          content: { kpis: { calls: 0, messages: 5 }, nextPlan: '' },
        });
        expect(draft.content.tasks[0].content).toBe('Trực văn phòng');
        expect(
          (await as(fixture.a, (s) => s.listBranch(admin, {}))).total,
        ).toBe(0);
        await expect(
          as(fixture.a, (s) => s.findBranch(admin, draft.id)),
        ).rejects.toMatchObject({ status: 404 });

        // Nội dung server trả về phải gửi lại được nguyên vẹn (form sửa nháp).
        const edited = await change(
          body({
            shiftCode: 'AFTERNOON',
            start: '13:30',
            end: '19:30',
            version: draft.version,
            content: { ...draft.content, nextPlan: 'Gọi lại phụ huynh' },
          }),
        );
        const saved = await as(fixture.a, (s) =>
          s.updateMine(me, draft.id, edited),
        );
        expect(saved).toMatchObject({ version: 2, shiftName: 'Ca chiều' });
        await expect(
          as(fixture.a, (s) => s.updateMine(me, draft.id, edited)),
        ).rejects.toMatchObject({ status: 409 });

        const sent = await as(fixture.a, (s) =>
          s.submitMine(me, draft.id, { version: 2 }),
        );
        expect(sent.status).toBe('submitted');
        expect(sent.submittedAt).toEqual(expect.any(String));
        const page = await as(fixture.a, (s) =>
          s.listBranch(admin, {
            from: '2026-12-30',
            to: '2026-12-30',
            search: 'staff-a',
          }),
        );
        expect(page.items.map((item) => item.id)).toEqual([draft.id]);
        expect(
          (await as(fixture.a, (s) => s.findBranch(admin, draft.id))).content
            .nextPlan,
        ).toBe('Gọi lại phụ huynh');
        for (const work of [
          (s: ShiftReportService) =>
            s.updateMine(me, draft.id, { ...edited, version: 3 }),
          (s: ShiftReportService) => s.submitMine(me, draft.id, { version: 3 }),
        ])
          await expect(as<unknown>(fixture.a, work)).rejects.toMatchObject({
            status: 409,
          });
      });

      it('chặn trùng ca, người khác, chi nhánh khác, giáo viên và dữ liệu sai', async () => {
        const me = actor(fixture.userA, fixture.a);
        const dto = await input(body());
        const draft = await as(fixture.a, (s) => s.createMine(me, dto));
        await expect(
          as(fixture.a, (s) => s.createMine(me, dto)),
        ).rejects.toMatchObject({ status: 409 });
        // Đồng nghiệp cùng chi nhánh có báo cáo riêng, dùng chung mẫu, không đọc được của nhau.
        const mate = actor(fixture.reviewer, fixture.a);
        await as(fixture.a, (s) => s.createMine(mate, dto));
        await expect(
          as(fixture.a, (s) => s.findMine(mate, draft.id)),
        ).rejects.toMatchObject({ status: 404 });
        expect((await as(fixture.a, (s) => s.listMine(me, {}))).total).toBe(1);

        await as(fixture.a, (s) => s.submitMine(me, draft.id, { version: 1 }));
        const other = actor(fixture.userB, fixture.b, true);
        expect(
          (await as(fixture.b, (s) => s.listBranch(other, {}))).total,
        ).toBe(0);
        await expect(
          as(fixture.b, (s) => s.findBranch(other, draft.id)),
        ).rejects.toMatchObject({ status: 404 });
        const root = { userId: fixture.userB, userType: UserType.SUPER_ADMIN };
        expect(
          (await new ShiftReportService(db).listBranch(root, {})).total,
        ).toBe(1);

        const wrongKpi = await input(
          body({ shiftCode: 'OFFICE' }, { kpis: { revenue: 1 } }),
        );
        await expect(
          as(fixture.a, (s) => s.createMine(me, wrongKpi)),
        ).rejects.toMatchObject({ status: 400 });
        await expect(input(body({ ownerStaffId: 'x' }))).rejects.toMatchObject({
          status: 400,
        });
        const empty = await input(body({ shiftCode: 'OFFICE' }, { tasks: [] }));
        const blank = await as(fixture.a, (s) => s.createMine(me, empty));
        await expect(
          as(fixture.a, (s) => s.submitMine(me, blank.id, { version: 1 })),
        ).rejects.toMatchObject({ status: 400 });

        await db.query("UPDATE staff SET type='TEACHER' WHERE id=$1", [
          fixture.staffA,
        ]);
        await expect(as(fixture.a, (s) => s.options(me))).rejects.toMatchObject(
          { status: 403 },
        );
      });

      it('nhân viên chưa có phòng ban phải chọn phòng ban', async () => {
        await db.query('UPDATE staff SET department_id=NULL WHERE id=$1', [
          fixture.staffA,
        ]);
        const me = actor(fixture.userA, fixture.a);
        const options = await as(fixture.a, (s) => s.options(me));
        expect(options.department).toBeNull();
        expect(options.departments).toHaveLength(2);
        const missing = await input(body());
        await expect(
          as(fixture.a, (s) => s.createMine(me, missing)),
        ).rejects.toMatchObject({ status: 400 });
        const chosen = await input(body({ departmentId: fixture.departmentB }));
        const draft = await as(fixture.a, (s) => s.createMine(me, chosen));
        expect(draft.department.id).toBe(fixture.departmentB);
      });
    });
    it('isolates branch records and rejects cross-branch references in ORM writes', async () => {
      const a = await template(),
        b = await template(fixture.b, fixture.departmentB);
      await report(a);
      await branch(fixture.a, async (m) => {
        expect(await m.getRepository('shift_report_template').count()).toBe(1);
        expect(
          await m.getRepository('shift_report_template').findOneBy({ id: b }),
        ).toBeNull();
      });
      await expect(
        branch(fixture.a, (m) => save(m, 'shift_report', reportData(b))),
      ).rejects.toThrow();
      await expect(
        branch(fixture.a, (m) =>
          save(m, 'staff', {
            branchId: fixture.b,
            code: 'CROSS',
            name: 'Cross',
            type: 'TEACHER',
            status: 'active',
          }),
        ),
      ).rejects.toThrow();
    });
    it('derives root ownership from references and blocks shared-catalog takeover', async () => {
      const derivedStaff = await tx((m) =>
        save(m, 'staff', {
          branchId: fixture.a,
          code: 'DERIVED',
          name: 'Derived',
          type: 'KINH_DOANH',
          status: 'active',
        }),
      );
      const account = await tx((m) =>
        save(m, 'user', {
          staffId: derivedStaff.id,
          email: 'derived@example.test',
          passwordHash: 'test-only',
          status: 'ACTIVE',
        }),
      );
      expect(account.scopeBranchId).toBe(fixture.a);
      const role = await db
        .getRepository<Row>('role')
        .findOneByOrFail({ code: 'teacher' });
      const result = await branch(fixture.a, (m) =>
        m.getRepository('role').update(String(role.id), {
          scopeBranchId: fixture.a,
          name: 'Take over',
        }),
      );
      expect(result.affected).toBe(0);
      await expect(
        branch(fixture.a, (m) =>
          save(m, 'staff', {
            branchId: fixture.a,
            code: 'ESCALATE',
            name: 'Escalate',
            type: 'SUPER_ADMIN',
            status: 'active',
          }),
        ),
      ).rejects.toThrow();
    });
    it('keeps departments as a global catalog shared by every branch', async () => {
      // Chi nhánh không được ghi danh mục dùng chung (chỉ super_hrm chạy ngoài phạm vi chi nhánh).
      await expect(
        branch(fixture.a, (m) =>
          save(m, 'department', {
            code: 'DEPT-BRANCH',
            name: 'Của chi nhánh',
            status: 'active',
          }),
        ),
      ).rejects.toThrow();
      const created = await tx((m) =>
        save(m, 'department', {
          code: 'DEPT-GLOBAL',
          name: 'Dùng chung',
          status: 'active',
        }),
      );
      const [owner] = await db.query(
        'SELECT scope_branch_id FROM department WHERE id=$1',
        [created.id],
      );
      expect(owner.scope_branch_id).toBeNull();
      expect(
        await branch(fixture.b, (m) =>
          m.getRepository('department').countBy({ id: String(created.id) }),
        ),
      ).toBe(1);
      const renamed = await branch(fixture.b, (m) =>
        m
          .getRepository('department')
          .update(String(created.id), { name: 'Đổi tên' }),
      );
      expect(renamed.affected).toBe(0);
      // Nhân sự của chi nhánh B vẫn tham chiếu phòng ban dùng chung.
      const staff = await branch(fixture.b, (m) =>
        save(m, 'staff', {
          branchId: fixture.b,
          departmentId: created.id,
          code: 'GLOBAL-DEPT-B',
          name: 'Nhân sự B',
          type: 'KINH_DOANH',
          status: 'active',
        }),
      );
      expect(staff.scopeBranchId).toBe(fixture.b);
      await expect(
        db.query('UPDATE department SET scope_branch_id=$1 WHERE id=$2', [
          fixture.a,
          created.id,
        ]),
      ).rejects.toThrow(/ck_department_global/);
    });
    it('keeps published template content immutable and checks lockVersion', async () => {
      const id = await template();
      await expect(
        tx((m) =>
          patch(m, 'shift_report_template', id, {
            name: 'Changed',
            lockVersion: 3,
          }),
        ),
      ).rejects.toThrow();
      await expect(
        tx(async (m) => {
          const row = await m
            .getRepository<Row>('shift_report_template')
            .findOneByOrFail({ id });
          await m.getRepository('shift_report_template').remove(row);
        }),
      ).rejects.toThrow();
      await tx((m) =>
        patch(m, 'shift_report_template', id, {
          status: 'retired',
          lockVersion: 3,
        }),
      );
      await expect(
        tx((m) => patch(m, 'shift_report_template', id, { lockVersion: 4 })),
      ).rejects.toThrow();
    });
    it('requires a draft, a published template and the matching report owner', async () => {
      const id = await template();
      await expect(
        report(id, {
          status: 'submitted',
          submissionNo: 1,
          lastSubmittedAt: new Date(),
        }),
      ).rejects.toThrow();
      await expect(
        report(id, { ownerUserId: fixture.reviewer }),
      ).rejects.toThrow();
      await tx((m) =>
        patch(m, 'shift_report_template', id, {
          status: 'retired',
          lockVersion: 3,
        }),
      );
      await expect(report(id)).rejects.toThrow();
    });
    it('preserves frozen report dimensions, snapshots and submission history', async () => {
      const id = await report(await template());
      const revision = await tx((m) => submit(m, id));
      await expect(
        tx((m) =>
          patch(m, 'shift_report', id, { version: 3, shiftCode: 'PM' }),
        ),
      ).rejects.toThrow();
      await expect(
        tx((m) =>
          patch(m, 'shift_report', id, {
            version: 3,
            draftPayload: { schemaVersion: 1, changed: true },
          }),
        ),
      ).rejects.toThrow();
      await expect(
        tx((m) =>
          patch(m, 'shift_report_revision', revision, {
            snapshot: { schemaVersion: 1, tampered: true },
          }),
        ),
      ).rejects.toThrow();
      await expect(
        tx(async (m) => {
          const r = await m
            .getRepository<Row>('shift_report_revision')
            .findOneByOrFail({ id: revision });
          await m.getRepository('shift_report_revision').remove(r);
        }),
      ).rejects.toThrow();
    });
    it('supports corrections and one review decision while preventing self-review', async () => {
      const id = await report(await template());
      const revision = await tx((m) => submit(m, id));
      await expect(
        tx((m) => decide(m, id, revision, 'approved', fixture.userA)),
      ).rejects.toThrow();
      await tx((m) => decide(m, id, revision));
      await tx((m) =>
        patch(m, 'shift_report', id, {
          version: 4,
          draftPayload: { schemaVersion: 1, notes: 'Fixed' },
        }),
      );
      const second = await tx((m) => submit(m, id));
      await tx((m) => decide(m, id, second, 'approved'));
      await expect(
        tx((m) => patch(m, 'shift_report', id, { version: 7 })),
      ).rejects.toThrow();
      await expect(
        tx((m) =>
          patch(m, 'shift_report_revision', second, {
            reviewComment: 'Changed after decision',
          }),
        ),
      ).rejects.toThrow();
    });
    it('rolls back a standalone revision or header before outer commit', async () => {
      const id = await report(await template());
      await expect(
        tx((m) =>
          save(m, 'shift_report_revision', {
            scopeBranchId: fixture.a,
            reportId: id,
            revisionNo: 1,
            submittedFromVersion: 1,
            submitRequestId: randomUUID(),
            submittedByUserId: fixture.userA,
            submittedAt: new Date(),
            snapshot: { schemaVersion: 1 },
            snapshotHash: 'b'.repeat(64),
          }),
        ),
      ).rejects.toThrow('commit');
      expect(await db.getRepository('shift_report_revision').count()).toBe(0);
      await expect(
        tx((m) =>
          patch(m, 'shift_report', id, {
            status: 'submitted',
            version: 2,
            submissionNo: 1,
            lastSubmittedAt: new Date(),
          }),
        ),
      ).rejects.toThrow('commit');
      expect(
        (await db.getRepository<Row>('shift_report').findOneByOrFail({ id }))
          .status,
      ).toBe('draft');
    });
    it('defers consistency across savepoints but rejects incomplete outer commits and partial bypasses', async () => {
      const id = await report(await template());
      await tx(async (m) => {
        await m.transaction((inner) => submit(inner, id));
      });
      await expect(
        tx((m) => m.getRepository('shift_report').update(id, { version: 3 })),
      ).rejects.toThrow('Load and save');
      await expect(
        tx((m) =>
          m.getRepository('shift_report_revision').delete({ reportId: id }),
        ),
      ).rejects.toThrow('Load and remove');
      await expect(
        tx(async (m) => {
          await m.transaction((inner) =>
            patch(inner, 'shift_report', id, {
              status: 'approved',
              version: 3,
            }),
          );
        }),
      ).rejects.toThrow('commit');
    });
    it('retains unique and check constraints without application triggers', async () => {
      const t = await template();
      await report(t);
      await expect(report(t)).rejects.toMatchObject({
        driverError: { code: '23505' },
      });
      await expect(
        template(fixture.a, fixture.departmentA, 2),
      ).rejects.toMatchObject({ driverError: { code: '23505' } });
      await expect(
        report(t, { shiftCode: 'PM', draftPayload: { schemaVersion: '1' } }),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
    });
    it('keeps bootstrap validation and refuses destructive rollback with feature data', async () => {
      const q = {
        query: (sql: string, p?: unknown[]) => db.query(sql, p),
      } as QueryRunner;
      await expect(
        resolveBranchSecurityBootstrapTables(q, ['branch', 'missing_legacy']),
      ).rejects.toThrow('Missing legacy tables');
      await template();
      await expect(
        new AddShiftReportFoundation1793836800000().down(q),
      ).rejects.toThrow('rollback refused');
      await expect(
        new ReplaceApplicationTriggers1793923200000().down(),
      ).rejects.toThrow('roll back code and database together');
    });
  },
);

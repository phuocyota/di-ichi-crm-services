// Real PostgreSQL in WASM. Never connects to the deployment database.
require('ts-node/register');
const { PGlite } = require('@electric-sql/pglite');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const { installBranchSecurity } = require('../src/database/branch-security');
(async () => {
  const db = new PGlite();
  let checks = 0;
  try {
    const names = [
      'branch',
      'staff',
      'user',
      'role',
      'user_role',
      'permission',
      'role_permission',
      'course',
      'class',
      'room',
      'class_room',
      'class_staff',
      'student',
      'enrollment',
      'schedule',
      'file_object',
      'portal_record',
      'crm_workspace_record',
      'payment',
    ];
    await db.exec(`
  CREATE TABLE branch(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),code text,name text,status text);
  CREATE TABLE staff(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),branch_id uuid REFERENCES branch(id),name text,type text,status text,created_by uuid);
  CREATE TABLE "user"(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),staff_id uuid REFERENCES staff(id),email text,status text);
  CREATE TABLE role(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),code text UNIQUE,name text);
  CREATE TABLE user_role(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES "user"(id),role_id uuid REFERENCES role(id));
  CREATE TABLE permission(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),code text);
  CREATE TABLE role_permission(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),role_id uuid REFERENCES role(id),permission_id uuid REFERENCES permission(id));
  CREATE TABLE course(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text);
  CREATE TABLE "class"(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),course_id uuid REFERENCES course(id),name text);
  CREATE TABLE room(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),branch_id uuid REFERENCES branch(id),name text);
  CREATE TABLE class_room(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),class_id uuid REFERENCES "class"(id),room_id uuid REFERENCES room(id));
  CREATE TABLE class_staff(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),class_id uuid REFERENCES "class"(id),staff_id uuid REFERENCES staff(id));
  CREATE TABLE student(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),branch_id uuid REFERENCES branch(id),name text);
  CREATE TABLE enrollment(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),class_id uuid REFERENCES "class"(id),student_id uuid REFERENCES student(id));
  CREATE TABLE schedule(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),branch_id uuid REFERENCES branch(id),class_id uuid REFERENCES "class"(id),teacher_id uuid REFERENCES staff(id));
  CREATE TABLE file_object(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),uploaded_by uuid,created_by uuid);
  CREATE TABLE portal_record(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),class_id uuid REFERENCES "class"(id),kind text,owner_id uuid,parent_id uuid,content jsonb DEFAULT '{}');
  CREATE TABLE crm_workspace_record(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),kind text,content jsonb DEFAULT '{}');
  CREATE TABLE payment(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),student_id uuid REFERENCES student(id),amount numeric);
 `);
    const id = {
      a: randomUUID(),
      b: randomUUID(),
      staffA: randomUUID(),
      staffB: randomUUID(),
      userA: randomUUID(),
      userB: randomUUID(),
      courseA: randomUUID(),
      courseB: randomUUID(),
      classA: randomUUID(),
      classB: randomUUID(),
      roomA: randomUUID(),
      roomB: randomUUID(),
      studentA: randomUUID(),
      studentB: randomUUID(),
      superRole: randomUUID(),
      teacherRole: randomUUID(),
      fileB: randomUUID(),
    };
    for (const branch of ['a', 'b']) {
      const suffix = branch.toUpperCase();
      await db.query("INSERT INTO branch VALUES($1,$2,$3,'active')", [
        id[branch],
        suffix,
        suffix,
      ]);
      await db.query(
        "INSERT INTO staff(id,branch_id,name,type,status) VALUES($1,$2,$3,'ADMIN','active')",
        [id['staff' + suffix], id[branch], suffix],
      );
      await db.query('INSERT INTO "user" VALUES($1,$2,$3,\'ACTIVE\')', [
        id['user' + suffix],
        id['staff' + suffix],
        suffix + '@test.local',
      ]);
      await db.query('INSERT INTO course VALUES($1,$2)', [
        id['course' + suffix],
        suffix,
      ]);
      await db.query('INSERT INTO "class" VALUES($1,$2,$3)', [
        id['class' + suffix],
        id['course' + suffix],
        suffix,
      ]);
      await db.query('INSERT INTO room VALUES($1,$2,$3)', [
        id['room' + suffix],
        id[branch],
        suffix,
      ]);
      await db.query('INSERT INTO class_room(class_id,room_id) VALUES($1,$2)', [
        id['class' + suffix],
        id['room' + suffix],
      ]);
      await db.query('INSERT INTO student VALUES($1,$2,$3)', [
        id['student' + suffix],
        id[branch],
        suffix,
      ]);
      await db.query('INSERT INTO payment(student_id,amount) VALUES($1,$2)', [
        id['student' + suffix],
        branch === 'a' ? 10 : 999,
      ]);
    }
    await db.query(
      "INSERT INTO role VALUES($1,'super_admin','System'),($2,'teacher','Teacher')",
      [id.superRole, id.teacherRole],
    );
    await db.query('INSERT INTO user_role(user_id,role_id) VALUES($1,$2)', [
      id.userA,
      id.superRole,
    ]);
    await db.query(
      'INSERT INTO file_object(id,uploaded_by,created_by) VALUES($1,$2,$2)',
      [id.fileB, id.userB],
    );
    await installBranchSecurity(
      { query: async (sql, params) => (await db.query(sql, params)).rows },
      names,
    );
    assert.equal(
      (
        await db.query(
          'SELECT count(*)::int n FROM user_role WHERE role_id=$1',
          [id.superRole],
        )
      ).rows[0].n,
      0,
    );
    checks++;
    await db.exec(
      `CREATE ROLE branch_test_app NOLOGIN NOSUPERUSER NOBYPASSRLS; GRANT USAGE ON SCHEMA public TO branch_test_app; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO branch_test_app; SET ROLE branch_test_app;`,
    );
    assert.equal(
      (await db.query('SELECT branch_security.ready() AS ready')).rows[0].ready,
      true,
    );
    checks++;
    const scoped = async (branch, fn) => {
      await db.exec('BEGIN');
      try {
        await db.query("SELECT set_config('crm.branch_id',$1,true)", [branch]);
        await fn();
      } finally {
        await db.exec('ROLLBACK');
      }
    };
    await scoped(id.a, async () => {
      for (const t of [
        'branch',
        'staff',
        'user',
        'student',
        'room',
        'class',
        'course',
        'payment',
      ]) {
        const rows = (await db.query('SELECT * FROM public."' + t + '"')).rows;
        assert.equal(rows.length, 1, 'Read leaked ' + t);
        assert.equal(rows[0].scope_branch_id, id.a);
        checks++;
      }
      assert.equal(
        (await db.query('SELECT sum(amount)::int total FROM payment')).rows[0]
          .total,
        10,
      );
      checks++;
      assert.equal(
        (await db.query('SELECT id FROM student WHERE id=$1', [id.studentB]))
          .rows.length,
        0,
      );
      checks++;
      assert.equal(
        (
          await db.query(
            "UPDATE student SET name='leak' WHERE id=$1 RETURNING id",
            [id.studentB],
          )
        ).rows.length,
        0,
      );
      checks++;
      assert.equal(
        (
          await db.query('DELETE FROM student WHERE id=$1 RETURNING id', [
            id.studentB,
          ])
        ).rows.length,
        0,
      );
      checks++;
      await db.query("UPDATE student SET name='Own branch edit' WHERE id=$1", [
        id.studentA,
      ]);
      checks++;
      const row = (
        await db.query(
          "INSERT INTO course(name) VALUES('New own course') RETURNING scope_branch_id",
        )
      ).rows[0];
      assert.equal(row.scope_branch_id, id.a);
      checks++;
      assert.equal(
        (await db.query('SELECT code FROM role ORDER BY code')).rows.some(
          (r) => r.code === 'super_admin',
        ),
        false,
      );
      checks++;
    });
    const denied = async (sql, params) => {
      await scoped(id.a, async () => {
        await assert.rejects(
          () => db.query(sql, params),
          (e) => e.code === '42501',
        );
        checks++;
      });
    };
    await denied("INSERT INTO student(branch_id,name) VALUES($1,'foreign')", [
      id.b,
    ]);
    await denied('INSERT INTO enrollment(class_id,student_id) VALUES($1,$2)', [
      id.classA,
      id.studentB,
    ]);
    await denied('INSERT INTO class_room(class_id,room_id) VALUES($1,$2)', [
      id.classA,
      id.roomB,
    ]);
    await denied('UPDATE student SET branch_id=$1 WHERE id=$2', [
      id.b,
      id.studentA,
    ]);
    await denied('UPDATE student SET scope_branch_id=$1 WHERE id=$2', [
      id.b,
      id.studentA,
    ]);
    for (const type of [
      'SUPER_ADMIN',
      'super_admin',
      'SUPER ADMIN',
      'super-admin',
    ])
      await denied('UPDATE staff SET type=$1 WHERE id=$2', [type, id.staffA]);
    await denied('INSERT INTO user_role(user_id,role_id) VALUES($1,$2)', [
      id.userA,
      id.superRole,
    ]);
    await denied("INSERT INTO branch(name) VALUES('Another branch')");
    await denied("INSERT INTO permission(code) VALUES('system.escape')");
    await denied("UPDATE role SET name='take over global role' WHERE id=$1", [
      id.teacherRole,
    ]);
    await denied('DELETE FROM role WHERE id=$1', [id.teacherRole]);
    await denied(
      "INSERT INTO crm_workspace_record(kind,content) VALUES('care',$1)",
      [JSON.stringify({ studentId: id.studentB })],
    );
    await denied(
      "INSERT INTO portal_record(class_id,kind,owner_id) VALUES($1,'feedback',$2)",
      [id.classA, id.studentB],
    );
    await denied(
      "INSERT INTO portal_record(class_id,kind,content) VALUES($1,'material',$2)",
      [id.classA, JSON.stringify({ fileIds: [id.fileB] })],
    );
    await scoped(id.b, async () => {
      assert.equal(
        (await db.query('SELECT id FROM student')).rows[0].id,
        id.studentB,
      );
      checks++;
    });
    assert.equal(
      (await db.query('SELECT count(*)::int n FROM student')).rows[0].n,
      2,
    );
    checks++;
    assert.equal(
      (
        await db.query(
          "SELECT NULLIF(current_setting('crm.branch_id',true),'') AS scope",
        )
      ).rows[0].scope,
      null,
    );
    checks++;
    await db.exec('RESET ROLE');
    assert.equal(
      (await db.query('SELECT branch_security.ready() AS ready')).rows[0].ready,
      false,
    );
    checks++;
    console.log(
      JSON.stringify({
        engine: 'PostgreSQL/PGlite',
        passed: checks,
        productionDatabaseTouched: false,
        coverage: [
          'branch reads and raw aggregates',
          'own CRUD',
          'cross-branch IDs and links',
          'ownership changes',
          'system privilege escalation',
          'JSON owner/file links',
          'transaction scope reset',
          'unsafe DB role rejection',
        ],
      }),
    );
  } finally {
    await db.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

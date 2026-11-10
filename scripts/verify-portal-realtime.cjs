/* Isolated transport verification: real Nest/Socket.IO, fixture authentication and
 * event bus. No production API, PostgreSQL connection, or persistent mutations. */
const assert = require('node:assert/strict');
const { Test } = require('@nestjs/testing');
const { Subject } = require('rxjs');
const { io: teacherIo } = require('../../Di-Ichi-Teacher/node_modules/socket.io-client');
const { io: studentIo } = require('../../Di-Ichi-Student-LMS/node_modules/socket.io-client');
const { AuthGuard } = require('../src/common/guard/auth.guard');
const { RealtimeEvents } = require('../src/realtime/realtime-events.service');
const { UpdatesGateway } = require('../src/realtime/updates.gateway');
const { LiveClassroomGateway } = require('../src/modules/live-classroom/live-classroom.gateway');
const { LiveClassroomService } = require('../src/modules/live-classroom/live-classroom.service');
const { BranchTransactionService } = require('../src/common/branch-scope/branch-transaction.service');

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function once(socket, event) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { socket.off(event, done); reject(new Error('Timed out: ' + event)); }, 3000);
    function done(value) { clearTimeout(timer); resolve(value); }
    socket.once(event, done);
  });
}
async function ack(socket, event, payload = {}) {
  return socket.timeout(3000).emitWithAck(event, payload);
}
async function main() {
  const actors = {
    'teacher-a': { userId: 'teacher-a', branchId: 'branch-a', userType: 'TEACHER' },
    'student-a': { userId: 'student-a', branchId: 'branch-a', userType: 'STUDENT' },
    'student-b': { userId: 'student-b', branchId: 'branch-b', userType: 'STUDENT' },
  };
  const auth = { authenticateToken: async token => {
    if (!actors[token]) throw new Error('Invalid login');
    return { ...actors[token], exp: Math.floor(Date.now() / 1000) + 60 };
  } };
  const events = { resources: new Subject(), availability: new Subject(), classroom: new Subject(), ready: true };
  const classroomService = {
    socketRoom: id => 'schedule:' + id,
    authorizeSchedule: async (_id, user) => {
      if (user.branchId !== 'branch-a') throw new Error('Forbidden schedule');
      return { actor: { userId: user.userId, role: user.userType.toLowerCase() } };
    },
  };
  const module = await Test.createTestingModule({ providers: [
    UpdatesGateway, LiveClassroomGateway,
    { provide: AuthGuard, useValue: auth },
    { provide: RealtimeEvents, useValue: events },
    { provide: LiveClassroomService, useValue: classroomService },
    { provide: BranchTransactionService, useValue: { run: async (_branch, work) => work() } },
  ] }).compile();
  const app = module.createNestApplication();
  app.useLogger(false);
  const clients = [];
  try {
    await app.listen(0, '127.0.0.1');
    const origin = await app.getUrl();
    async function connect(factory, namespace, token) {
      const socket = factory(origin + '/' + namespace, {
        transports: ['websocket'], autoConnect: false, reconnection: false, auth: { token },
      });
      clients.push(socket);
      const ready = once(socket, 'connect');
      socket.connect(); await ready;
      return socket;
    }
    const teacher = await connect(teacherIo, 'updates', 'teacher-a');
    const student = await connect(studentIo, 'updates', 'student-a');
    const other = await connect(studentIo, 'updates', 'student-b');
    for (const socket of [teacher, student, other])
      assert.deepEqual(await ack(socket, 'updates:watch', { branchId: 'forged-branch' }), { ok: true, ready: true });
    const deliveries = { teacher: [], student: [], other: [] };
    teacher.on('resources:changed', event => deliveries.teacher.push(event));
    student.on('resources:changed', event => deliveries.student.push(event));
    other.on('resources:changed', event => deliveries.other.push(event));
    const first = once(student, 'resources:changed');
    events.resources.next({ resource: 'schedule', branchId: 'branch-a' });
    await first; await wait(60);
    assert.deepEqual(deliveries, { teacher: [{ resource: 'schedule' }], student: [{ resource: 'schedule' }], other: [] });
    const personal = once(student, 'resources:changed');
    events.resources.next({ resource: 'portal', branchId: 'branch-a', userId: 'student-a' });
    await personal; await wait(60);
    assert.equal(deliveries.teacher.length, 1);
    assert.equal(deliveries.student.length, 2);
    assert.equal(deliveries.other.length, 0);
    const down = once(teacher, 'updates:status');
    events.ready = false; events.availability.next(false);
    assert.deepEqual(await down, { ready: false });
    assert.deepEqual(await ack(teacher, 'updates:watch'), { ok: true, ready: false });
    const up = once(student, 'updates:status');
    events.ready = true; events.availability.next(true);
    assert.deepEqual(await up, { ready: true });
    student.disconnect();
    const reconnected = once(student, 'connect');
    student.connect(); await reconnected;
    assert.deepEqual(await ack(student, 'updates:watch'), { ok: true, ready: true });
    const afterReconnect = once(student, 'resources:changed');
    events.resources.next({ resource: 'homework', branchId: 'branch-a' });
    assert.deepEqual(await afterReconnect, { resource: 'homework' });
    const invalid = studentIo(origin + '/updates', {
      autoConnect: false, transports: ['websocket'], reconnection: false, auth: { token: 'invalid' },
    });
    clients.push(invalid);
    const rejected = once(invalid, 'disconnect');
    invalid.connect(); await rejected;
    assert.equal(invalid.connected, false);
    const classroom = await connect(studentIo, 'classroom', 'student-a');
    const scheduleId = 'a3d40dd8-70e1-4bc5-a64f-6c514d9288dd';
    assert.deepEqual(await ack(classroom, 'classroom:watch', { scheduleIds: [scheduleId] }),
      { ok: true, scheduleIds: [scheduleId], realtimeReady: true });
    const started = once(classroom, 'classroom:started');
    events.classroom.next({ event: 'classroom:started', scheduleId });
    assert.deepEqual(await started, { scheduleId });
    events.ready = false;
    assert.equal((await ack(classroom, 'classroom:watch', { scheduleIds: [scheduleId] })).realtimeReady, false);
    console.log('PASS: Teacher + Student real WebSocket connections, scoped updates, personal notifications, readiness, reconnect, rejected login and classroom watch/start.');
    console.log('Fixture auth/event bus only; PostgreSQL and production deployment are not exercised.');
  } finally {
    clients.forEach(socket => socket.disconnect());
    await app.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });


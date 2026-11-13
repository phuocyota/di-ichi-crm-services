import { LiveKitSessionEntity } from './livekit-session.entity';
import {
  liveStartingLease,
  invalidLaunchClock,
  STARTING_LEASE_MS,
  RoomLaunch,
  enqueueCleanup,
} from './online-room-state';
describe('R3-MIN-05 lease clock rollback', () => {
  const launch = (at: number): RoomLaunch => ({
    generation: 'g',
    roomName: 'r',
    roomSid: null,
    attempt: 'a',
    state: 'starting',
    at,
  });
  it('keeps future reservation alive after a clock step backwards', () => {
    expect(liveStartingLease(launch(110000), 100000)).toBe(true);
  });
  it('expires at the lease boundary and rejects corrupt timestamps', () => {
    expect(liveStartingLease(launch(100000), 100000 + STARTING_LEASE_MS)).toBe(
      false,
    );
    expect(liveStartingLease(launch(NaN), 100000)).toBe(false);
  });
});

it('SID retarget creates a fresh intent without copying an old claim or retry delay', () => {
  const session = new LiveKitSessionEntity();
  const old = {
    generation: 'legacy',
    roomName: 'schedule-test',
    roomSid: 'RM_old',
    id: 'old',
    claim: { token: 'old-token', until: Date.now() + 30000 },
    retryAt: Date.now() + 30000,
  };
  const fresh = enqueueCleanup(session, { ...old, roomSid: 'RM_new' });
  expect(fresh.id).not.toBe(old.id);
  expect(fresh.claim).toBeUndefined();
  expect(fresh.retryAt).toBeUndefined();
});

it('R4-MIN-01 bounds future skew to one lease instead of keeping a bad reservation alive forever', () => {
  const value: RoomLaunch = {
    generation: 'g',
    roomName: 'r',
    roomSid: null,
    attempt: 'a',
    state: 'starting',
    at: 100000 + STARTING_LEASE_MS,
  };
  expect(liveStartingLease(value, 100000)).toBe(true);
  expect(liveStartingLease({ ...value, at: value.at + 1 }, 100000)).toBe(false);
  expect(liveStartingLease({ ...value, at: Infinity }, 100000)).toBe(false);
});

it.each(['started', 'failed', 'retired'] as const)(
  'R5-MIN-03 %s launch ignores skew and invalid lease timestamp',
  (state) => {
    const session = new LiveKitSessionEntity();
    for (const at of [Date.now() + 86400000, NaN, Infinity]) {
      session.metadata = { launch: { state, at } };
      expect(invalidLaunchClock(session)).toBe(false);
    }
    session.metadata = { ...session.metadata, launchQuarantine: true };
    expect(invalidLaunchClock(session)).toBe(true);
  },
);

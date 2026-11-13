import { validate } from 'class-validator';
import { OnlineAdmissionDto } from './dto/online-session.dto';
import {
  ONLINE_CLASSROOM_FLAGS,
  onlineFlag,
  onlineReconcileDryRun,
} from './online-classroom-flags';
const original = { ...process.env };
afterEach(() => {
  process.env = { ...original };
});
it.each(ONLINE_CLASSROOM_FLAGS)('%s is opt-in and fails closed', (flag) => {
  delete process.env[flag];
  expect(onlineFlag(flag)).toBe(false);
  for (const value of ['false', '1', 'yes', '']) {
    process.env[flag] = value;
    expect(onlineFlag(flag)).toBe(false);
  }
  process.env[flag] = 'true';
  expect(onlineFlag(flag)).toBe(true);
});
it('reconcile defaults to dry run', () => {
  delete process.env.ONLINE_RECONCILE_DRY_RUN;
  expect(onlineReconcileDryRun()).toBe(true);
  process.env.ONLINE_RECONCILE_DRY_RUN = 'false';
  expect(onlineReconcileDryRun()).toBe(false);
});

it('MIN-8 only advertises and validates implemented admission decision', async () => {
  expect(
    await validate(
      Object.assign(new OnlineAdmissionDto(), { decision: 'admit' }),
    ),
  ).toHaveLength(0);
  expect(
    await validate(
      Object.assign(new OnlineAdmissionDto(), { decision: 'deny' }),
    ),
  ).toHaveLength(1);
});

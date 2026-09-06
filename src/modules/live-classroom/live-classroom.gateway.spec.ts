import type { Socket } from 'socket.io';
import { UserType } from 'src/common/enum/user-type.enum';
import { LiveClassroomGateway } from './live-classroom.gateway';
import { LiveClassroomService } from './live-classroom.service';

describe('LiveClassroomGateway', () => {
  const scheduleId = 'a3d40dd8-70e1-4bc5-a64f-6c514d9288dd';

  it('cho phép watch lịch đã được phân quyền mà không phát participant joined', async () => {
    const authorizeSchedule = jest.fn().mockResolvedValue({ actor: {} });
    const join = jest.fn().mockResolvedValue(undefined);
    const service = {
      authorizeSchedule,
      socketRoom: jest.fn((id: string) => `schedule:${id}`),
    } as unknown as LiveClassroomService;
    const gateway = new LiveClassroomGateway(service);
    const client = {
      data: { user: { userId: 'user-1', userType: UserType.STUDENT } },
      join,
    } as unknown as Socket;

    await expect(
      gateway.watchRooms(client, { scheduleIds: [scheduleId, scheduleId] }),
    ).resolves.toEqual({ scheduleIds: [scheduleId] });
    expect(authorizeSchedule).toHaveBeenCalledTimes(1);
    expect(join).toHaveBeenCalledWith(`schedule:${scheduleId}`);
  });

  it('phát classroom:started đúng room của schedule', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const service = {
      socketRoom: (id: string) => `schedule:${id}`,
    } as LiveClassroomService;
    const gateway = new LiveClassroomGateway(service);
    gateway.server = { to } as never;
    const event = { scheduleId, startedAt: new Date().toISOString() };

    gateway.emitClassroomStarted(event);

    expect(to).toHaveBeenCalledWith(`schedule:${scheduleId}`);
    expect(emit).toHaveBeenCalledWith('classroom:started', event);
  });
});

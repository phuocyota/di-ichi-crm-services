import {
  HTTP_GLOBAL_PROVIDERS,
  configureHttpApplication,
} from 'src/common/http-pipeline';
import { OnlineRoomCleanupService } from './online-room-cleanup.service';
import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { BranchScopeSubscriber } from 'src/common/branch-scope/branch-scope.subscriber';
import { OnlineClassroomCommitSubscriber } from './online-classroom-commit.subscriber';
import { Server } from 'http';
import { Body, Controller, INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'crypto';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';
import { Public } from 'src/common/decorator/public.decorator';
import { UserType } from 'src/common/enum/user-type.enum';
import { OnlineClassroomSettingsService } from '../live-classroom/online-classroom-settings.service';
import { LiveClassroomController } from '../live-classroom/live-classroom.controller';
import { LiveClassroomService } from '../live-classroom/live-classroom.service';
import { LiveClassroomGateway } from '../live-classroom/live-classroom.gateway';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { StaffEntity } from '../staff/staff.entity';
import { BranchEntity } from '../branch/branch.entity';
import { DataSource } from 'typeorm';
import { LiveKitModule } from './livekit.module';
import { LiveKitWebhookService } from './livekit-webhook.service';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { LiveKitParticipantSessionEntity } from './livekit-participant-session.entity';
import { LiveKitRecordingEntity } from './livekit-recording.entity';

@Controller('json-regression')
class JsonController {
  @Public()
  @Post()
  echo(@Body() body: unknown) {
    return body;
  }
}

describe('LiveKit HTTP contract', () => {
  let app: INestApplication<Server>;
  const originalEnv = { ...process.env };
  const handle = jest.fn();
  const kickParticipant = jest.fn();
  const emitParticipantKicked = jest.fn().mockResolvedValue(undefined);
  const secret = 'webhook-test-secret-with-enough-length';
  const branchId = randomUUID(),
    staffId = randomUUID();
  const body = JSON.stringify({
    event: 'room_finished',
    room: { name: 'schedule-test', sid: 'RM_test' },
  });
  const sign = (payload: string) =>
    jwt.sign(
      {
        sha256: createHash('sha256').update(payload).digest('base64'),
      },
      secret,
      { issuer: 'test-key', expiresIn: '5m' },
    );

  beforeAll(async () => {
    process.env.LIVEKIT_API_KEY = 'test-key';
    process.env.LIVEKIT_API_SECRET = secret;
    process.env.LIVEKIT_PUBLIC_URL = 'wss://test.invalid';
    process.env.JWT_SECRET = secret;
    const builder = Test.createTestingModule({
      imports: [LiveKitModule],
      controllers: [JsonController, LiveClassroomController],
      providers: [
        ...HTTP_GLOBAL_PROVIDERS,
        { provide: BranchTransactionService, useValue: {} },
        { provide: OnlineClassroomSettingsService, useValue: {} },
        {
          provide: DataSource,
          useValue: {
            subscribers: [],
            getRepository: (entity: unknown) => ({
              findOneBy: (where: { id: string }) =>
                Promise.resolve(
                  entity === StaffEntity
                    ? {
                        id: staffId,
                        branchId,
                        type: UserType.TEACHER,
                        status: 'active',
                      }
                    : entity === BranchEntity
                      ? { id: branchId, status: 'active' }
                      : {
                          id: where.id,
                          staffId,
                          status: 'ACTIVE',
                          tokenVersion: 0,
                        },
                ),
            }),
          },
        },
        { provide: LiveClassroomService, useValue: { kickParticipant } },
        { provide: LiveClassroomGateway, useValue: { emitParticipantKicked } },
      ],
    });
    for (const entity of [
      LiveKitSessionEntity,
      LiveKitParticipantSessionEntity,
      LiveKitRecordingEntity,
      UserAccountEntity,
    ]) {
      builder.overrideProvider(getRepositoryToken(entity)).useValue({});
    }
    builder.overrideProvider(BranchTransactionService).useValue({
      run: async (_branch: string, work: () => Promise<unknown>) => work(),
      workflow: async (_branch: string, work: () => Promise<unknown>) => work(),
      hasActiveTransaction: false,
      notify: jest.fn().mockResolvedValue(undefined),
    });
    builder.overrideProvider(BranchScopeSubscriber).useValue({});
    builder.overrideProvider(OnlineRoomCleanupService).useValue({});
    builder.overrideProvider(OnlineClassroomCommitSubscriber).useValue({});
    builder.overrideProvider(LiveKitWebhookService).useValue({ handle });
    const module = await builder.compile();
    app = module.createNestApplication({ rawBody: true, logger: false });
    configureHttpApplication(app);
    await app.init();
  });
  beforeEach(() => {
    handle.mockReset();
    kickParticipant.mockReset();
  });
  afterAll(async () => {
    await app?.close();
    process.env = originalEnv;
  });

  it('accepts signed webhook MIME and preserves the response wrapper', async () => {
    const result = await request(app.getHttpServer())
      .post('/livekit/webhook')
      .set('Content-Type', 'application/webhook+json')
      .set('Authorization', sign(body))
      .send(body)
      .expect(200);
    expect(result.body).toMatchObject({
      success: true,
      data: { received: true },
    });
    expect(handle).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'room_finished' }),
    );
  });
  it('rejects missing signature, invalid signature and tampered body before handling', async () => {
    for (const authorization of ['', 'invalid', sign(body + ' ')]) {
      await request(app.getHttpServer())
        .post('/livekit/webhook')
        .set('Content-Type', 'application/webhook+json')
        .set('Authorization', authorization)
        .send(body)
        .expect(401);
    }
    expect(handle).not.toHaveBeenCalled();
  });
  it('returns server errors for handler failures so delivery can retry', async () => {
    handle.mockRejectedValueOnce(new Error('DB unavailable'));
    await request(app.getHttpServer())
      .post('/livekit/webhook')
      .set('Content-Type', 'application/webhook+json')
      .set('Authorization', sign(body))
      .send(body)
      .expect(500);
  });
  it('preserves ordinary JSON parsing and signed application/json webhook support', async () => {
    const result = await request(app.getHttpServer())
      .post('/json-regression')
      .send({ nested: { value: 1 } })
      .expect(201);
    expect(result.body as unknown).toMatchObject({
      data: { nested: { value: 1 } },
    });
    await request(app.getHttpServer())
      .post('/livekit/webhook')
      .set('Content-Type', 'application/json')
      .set('Authorization', sign(body))
      .send(body)
      .expect(200);
  });
  it('kick requires JWT, validates schedule UUID and wraps both online/offline results', async () => {
    const scheduleId = randomUUID();
    const identity = 'user-' + randomUUID();
    const token = jwt.sign(
      { userId: randomUUID(), userType: UserType.TEACHER },
      secret,
    );
    const path = '/schedule/' + scheduleId + '/participants/' + identity;
    await request(app.getHttpServer()).delete(path).expect(401);
    await request(app.getHttpServer())
      .delete('/schedule/invalid/participants/' + identity)
      .set('Authorization', 'Bearer ' + token)
      .expect(400);
    expect(kickParticipant).not.toHaveBeenCalled();
    for (const removed of [true, false]) {
      kickParticipant.mockResolvedValueOnce({ scheduleId, identity, removed });
      const result = await request(app.getHttpServer())
        .delete(path)
        .set('Authorization', 'Bearer ' + token)
        .expect(200);
      expect(result.body).toMatchObject({
        success: true,
        data: { scheduleId, identity, removed },
      });
      expect(emitParticipantKicked).toHaveBeenLastCalledWith({
        scheduleId,
        identity,
      });
    }
  });
});

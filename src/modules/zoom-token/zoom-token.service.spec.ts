import { InternalServerErrorException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { ZoomTokenService } from './zoom-token.service';

describe('ZoomTokenService', () => {
  const sdkKey = 'test-sdk-key';
  const sdkSecret = 'test-sdk-secret';
  let service: ZoomTokenService;

  beforeEach(() => {
    service = new ZoomTokenService();
    process.env.ZOOM_MEETING_SDK_KEY = sdkKey;
    process.env.ZOOM_MEETING_SDK_SECRET = sdkSecret;
  });

  afterEach(() => {
    delete process.env.ZOOM_MEETING_SDK_KEY;
    delete process.env.ZOOM_MEETING_SDK_SECRET;
  });

  it('tạo Meeting SDK JWT đúng claims và không trả secret', () => {
    const result = service.create({
      meetingNumber: '12345678901',
      role: 0,
    });
    const payload = jwt.verify(result.token, sdkSecret, {
      algorithms: ['HS256'],
    }) as jwt.JwtPayload;

    expect(result).toEqual({
      token: expect.any(String) as string,
      sdkKey,
      expiresAt: new Date(Number(payload.exp) * 1000).toISOString(),
    });
    expect(result).not.toHaveProperty('sdkSecret');
    expect(payload).toMatchObject({
      appKey: sdkKey,
      sdkKey,
      mn: '12345678901',
      role: 0,
      tokenExp: payload.exp,
    });
    expect(Number(payload.exp) - Number(payload.iat)).toBe(2 * 60 * 60);
  });

  it('từ chối khi credentials chưa được cấu hình', () => {
    delete process.env.ZOOM_MEETING_SDK_SECRET;

    expect(() =>
      service.create({ meetingNumber: '12345678901', role: 0 }),
    ).toThrow(InternalServerErrorException);
  });
});

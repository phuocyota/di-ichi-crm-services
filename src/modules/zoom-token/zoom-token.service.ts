import { Injectable, InternalServerErrorException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { CreateZoomTokenDto } from './dto/create-zoom-token.dto';

const TOKEN_LIFETIME_SECONDS = 2 * 60 * 60;
const CLOCK_SKEW_SECONDS = 30;

@Injectable()
export class ZoomTokenService {
  create(dto: CreateZoomTokenDto) {
    const sdkKey = process.env.ZOOM_MEETING_SDK_KEY?.trim();
    const sdkSecret = process.env.ZOOM_MEETING_SDK_SECRET?.trim();
    if (!sdkKey || !sdkSecret) {
      throw new InternalServerErrorException(
        'Zoom Meeting SDK credentials chưa được cấu hình',
      );
    }

    const iat = Math.floor(Date.now() / 1000) - CLOCK_SKEW_SECONDS;
    const exp = iat + TOKEN_LIFETIME_SECONDS;
    const token = jwt.sign(
      {
        appKey: sdkKey,
        sdkKey,
        mn: dto.meetingNumber,
        role: dto.role,
        iat,
        exp,
        tokenExp: exp,
      },
      sdkSecret,
      {
        algorithm: 'HS256',
      },
    );

    return {
      token,
      sdkKey,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }
}

import { Injectable, InternalServerErrorException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { BaseService } from 'src/common/sql/base.service';
import { CreateZoomTokenDto } from './dto/create-zoom-token.dto';

const TOKEN_LIFETIME_SECONDS = 2 * 60 * 60;
const CLOCK_SKEW_SECONDS = 30;

@Injectable()
export class ZoomTokenService extends BaseService {
  create(dto: CreateZoomTokenDto) {
    const sdkKey = process.env.ZOOM_VIDEO_SDK_KEY?.trim();
    const sdkSecret = process.env.ZOOM_VIDEO_SDK_SECRET?.trim();
    if (!sdkKey || !sdkSecret) {
      throw new InternalServerErrorException(
        'Zoom Video SDK credentials chưa được cấu hình',
      );
    }

    const iat = Math.floor(Date.now() / 1000) - CLOCK_SKEW_SECONDS;
    const exp = iat + TOKEN_LIFETIME_SECONDS;
    const token = jwt.sign(
      {
        app_key: sdkKey,
        role_type: dto.role,
        tpc: dto.sessionName,
        version: 1,
        iat,
        exp,
        ...(dto.userIdentity ? { user_key: dto.userIdentity } : {}),
      },
      sdkSecret,
      {
        algorithm: 'HS256',
      },
    );

    return Promise.resolve({
      token,
      sdkKey,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  }
}

import { createHmac } from 'node:crypto';
import * as jwt from 'jsonwebtoken';

/**
 * Token phát/tải video: ngắn hạn, gắn với một bản ghi và mục đích. Ký bằng khoá dẫn xuất từ
 * JWT_SECRET (không dùng trực tiếp) với audience riêng nên không thay được token đăng nhập.
 */
const ISSUER = 'di-ichi-crm';
const AUDIENCE = 'classroom-recording-playback';

export type PlaybackPurpose = 'playback' | 'download';

export interface PlaybackClaims {
  sub: string;
  rid: string;
  purpose: PlaybackPurpose;
}

function key(): Buffer | null {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) return null;
  return createHmac('sha256', secret).update(AUDIENCE).digest();
}

export function signPlaybackToken(claims: PlaybackClaims, ttlSeconds: number) {
  const secret = key();
  if (!secret) throw new Error('JWT_SECRET chưa được cấu hình');
  const token = jwt.sign({ rid: claims.rid, purpose: claims.purpose }, secret, {
    algorithm: 'HS256',
    issuer: ISSUER,
    audience: AUDIENCE,
    subject: claims.sub,
    expiresIn: ttlSeconds,
  });
  return {
    token,
    expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
  };
}

export function verifyPlaybackToken(
  token: string | undefined,
): PlaybackClaims | null {
  const secret = key();
  if (!secret || !token) return null;
  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (typeof payload !== 'object') return null;
    const { sub, rid, purpose } = payload as Partial<PlaybackClaims>;
    if (typeof sub !== 'string' || typeof rid !== 'string') return null;
    if (purpose !== 'playback' && purpose !== 'download') return null;
    return { sub, rid, purpose };
  } catch {
    return null;
  }
}

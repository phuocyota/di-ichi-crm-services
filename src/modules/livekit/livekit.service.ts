import {
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AccessToken,
  RoomServiceClient,
  TwirpError,
  WebhookReceiver,
  type ParticipantInfo,
  type Room,
} from 'livekit-server-sdk';
import { onlineManagedEnabled } from '../live-classroom/online-classroom-flags';
import { BaseService } from 'src/common/sql/base.service';
import type {
  LiveKitParticipantPermissions,
  LiveKitParticipantTokenOptions,
  LiveKitRoomOptions,
} from './livekit.types';

interface LiveKitCredentials {
  apiKey: string;
  apiSecret: string;
  publicUrl: string;
  internalUrl: string;
}

@Injectable()
export class LiveKitService extends BaseService {
  private readonly logger = new Logger(LiveKitService.name);

  getPublicUrl() {
    return this.getCredentials().publicUrl;
  }

  getTokenTtlSeconds() {
    return this.numberEnv('LIVEKIT_TOKEN_TTL_SECONDS', 7200);
  }

  async createParticipantToken(options: LiveKitParticipantTokenOptions) {
    const credentials = this.getCredentials();
    const ttlSeconds = options.ttlSeconds ?? this.getTokenTtlSeconds();
    const token = new AccessToken(credentials.apiKey, credentials.apiSecret, {
      identity: options.identity,
      name: options.name,
      ttl: ttlSeconds,
    });
    token.addGrant({
      roomJoin: true,
      room: options.room,
      canSubscribe: options.canSubscribe ?? true,
      canPublishData: options.canPublishData ?? true,
      canPublishSources: options.canPublishSources,
    });

    return {
      token: await token.toJwt(),
      serverUrl: credentials.publicUrl,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    };
  }

  async receiveWebhook(body: string, authorization?: string) {
    const credentials = this.getCredentials();
    if (!authorization) throw new UnauthorizedException('Thiếu chữ ký LiveKit');
    try {
      return await new WebhookReceiver(
        credentials.apiKey,
        credentials.apiSecret,
      ).receive(body, authorization);
    } catch {
      throw new UnauthorizedException('Webhook LiveKit không hợp lệ');
    }
  }

  async listRooms(names?: string[]): Promise<Room[]> {
    try {
      return await this.getRoomClient().listRooms(names);
    } catch (error) {
      this.throwConnectionError('liệt kê phòng', error);
    }
  }

  async findRoom(name: string): Promise<Room | null> {
    const rooms = await this.listRooms([name]);
    return rooms.find((room) => room.name === name) ?? null;
  }

  async ensureRoom(options: LiveKitRoomOptions): Promise<Room> {
    const existing = await this.findRoom(options.name);
    if (existing) return existing;

    try {
      return await this.getRoomClient().createRoom(options);
    } catch (error) {
      // Hai request đồng thời có thể cùng tạo một phòng.
      const room = await this.findRoom(options.name);
      if (room) return room;
      this.logger.error(
        `Không thể tạo phòng ${options.name}: ${String(error)}`,
      );
      throw new InternalServerErrorException('Không thể tạo phòng LiveKit');
    }
  }

  async deleteRoom(name: string) {
    try {
      await this.getRoomClient().deleteRoom(name);
    } catch (error) {
      // End lặp lại hoặc phòng đã tự đóng vẫn thành công.
      if (error instanceof TwirpError && error.code === 'not_found') return;
      this.throwConnectionError(`xóa phòng ${name}`, error);
    }
  }

  async listParticipants(room: string): Promise<ParticipantInfo[]> {
    try {
      return await this.getRoomClient().listParticipants(room);
    } catch (error) {
      this.throwConnectionError(`liệt kê người tham gia phòng ${room}`, error);
    }
  }

  async removeParticipant(room: string, identity: string) {
    try {
      await this.getRoomClient().removeParticipant(room, identity);
      return true;
    } catch (error) {
      if (error instanceof TwirpError && error.code === 'not_found')
        return false;
      this.throwConnectionError(
        `xóa người tham gia ${identity} khỏi phòng ${room}`,
        error,
      );
    }
  }

  async updateParticipantIfConnected(
    room: string,
    identity: string,
    permissions: LiveKitParticipantPermissions,
  ) {
    const credentials = this.getCredentials(false);
    if (!credentials) return false;

    try {
      await this.createRoomClient(credentials).updateParticipant(
        room,
        identity,
        undefined,
        permissions,
      );
      return true;
    } catch (error) {
      this.logger.debug(
        `Không cập nhật participant offline ${identity}: ${String(error)}`,
      );
      return false;
    }
  }

  private getRoomClient() {
    return this.createRoomClient(this.getCredentials());
  }

  private createRoomClient(credentials: LiveKitCredentials) {
    return new RoomServiceClient(
      credentials.internalUrl,
      credentials.apiKey,
      credentials.apiSecret,
      onlineManagedEnabled()
        ? { requestTimeout: 5, failover: false }
        : undefined,
    );
  }

  private getCredentials(required?: true): LiveKitCredentials;
  private getCredentials(required: false): LiveKitCredentials | null;
  private getCredentials(required = true) {
    const apiKey = process.env.LIVEKIT_API_KEY?.trim();
    const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();
    const publicUrl = process.env.LIVEKIT_PUBLIC_URL?.trim();
    const internalUrl = process.env.LIVEKIT_URL?.trim() || publicUrl;
    if (!apiKey || !apiSecret || !publicUrl || !internalUrl) {
      if (!required) return null;
      throw new InternalServerErrorException(
        'LiveKit credentials chưa được cấu hình',
      );
    }
    return { apiKey, apiSecret, publicUrl, internalUrl };
  }

  private numberEnv(name: string, fallback: number) {
    const value = Number(process.env[name]);
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  }

  private throwConnectionError(action: string, error: unknown): never {
    this.logger.error(`Không thể ${action}: ${String(error)}`);
    throw new InternalServerErrorException('Không thể kết nối LiveKit');
  }
}

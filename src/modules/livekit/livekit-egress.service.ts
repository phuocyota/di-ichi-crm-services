import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  EgressClient,
  EncodedFileOutput,
  EncodedFileType,
  EncodingOptionsPreset,
  TwirpError,
  type EgressInfo,
} from 'livekit-server-sdk';
import { BaseService } from 'src/common/sql/base.service';

/** Lỗi của egress đã dừng/không tồn tại: dừng lại coi như thành công. */
const alreadyStopped = (error: unknown) =>
  error instanceof TwirpError &&
  (error.code === 'not_found' || error.code === 'failed_precondition');

/** Client LiveKit Egress, dùng cùng LIVEKIT_URL/LIVEKIT_API_* với LiveKitService. */
@Injectable()
export class LiveKitEgressService extends BaseService {
  private readonly logger = new Logger(LiveKitEgressService.name);

  /** Ghi cả phòng (Room Composite) ra một file MP4 tại `filepath` trong container Egress. */
  async startRoomComposite(
    roomName: string,
    filepath: string,
    layout: string,
    preset: EncodingOptionsPreset = EncodingOptionsPreset.H264_720P_30,
  ): Promise<EgressInfo> {
    try {
      return await this.client().startRoomCompositeEgress(
        roomName,
        new EncodedFileOutput({ fileType: EncodedFileType.MP4, filepath }),
        { layout, encodingOptions: preset },
      );
    } catch (error) {
      this.fail('bắt đầu ghi hình', error);
    }
  }

  /** null khi egress đã dừng hoặc không còn. */
  async stop(egressId: string): Promise<EgressInfo | null> {
    try {
      return await this.client().stopEgress(egressId);
    } catch (error) {
      if (alreadyStopped(error)) return null;
      this.fail('dừng ghi hình', error);
    }
  }

  /** Đọc trạng thái một egress; null khi LiveKit không còn giữ thông tin. */
  async find(egressId: string): Promise<EgressInfo | null> {
    try {
      const items = await this.client().listEgress({ egressId });
      return items.find((item) => item.egressId === egressId) ?? null;
    } catch (error) {
      if (error instanceof TwirpError && error.code === 'not_found')
        return null;
      this.fail('đọc trạng thái ghi hình', error);
    }
  }

  private client() {
    const apiKey = process.env.LIVEKIT_API_KEY?.trim();
    const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();
    const url =
      process.env.LIVEKIT_URL?.trim() || process.env.LIVEKIT_PUBLIC_URL?.trim();
    if (!apiKey || !apiSecret || !url)
      throw new ServiceUnavailableException(
        'LiveKit credentials chưa được cấu hình',
      );
    return new EgressClient(url, apiKey, apiSecret);
  }

  private fail(action: string, error: unknown): never {
    this.logger.error(`Không thể ${action}: ${String(error)}`);
    throw new ServiceUnavailableException('Không thể kết nối LiveKit Egress');
  }
}

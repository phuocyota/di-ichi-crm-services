import type { CreateOptions, TrackSource } from 'livekit-server-sdk';

export interface LiveKitParticipantTokenOptions {
  room: string;
  identity: string;
  name?: string;
  ttlSeconds?: number;
  canSubscribe?: boolean;
  canPublishData?: boolean;
  canPublishSources?: TrackSource[];
}

export type LiveKitRoomOptions = CreateOptions;

export interface LiveKitParticipantPermissions {
  canSubscribe?: boolean;
  canPublishData?: boolean;
  canPublish?: boolean;
  canPublishSources?: TrackSource[];
}

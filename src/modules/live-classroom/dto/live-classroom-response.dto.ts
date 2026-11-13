import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ClassroomPermissionsDto {
  @ApiProperty() canUseMic!: boolean;
  @ApiProperty() canUseCamera!: boolean;
  @ApiProperty() canShareScreen!: boolean;
  @ApiProperty() canWriteBoard!: boolean;
  @ApiProperty() canControlBoard!: boolean;
}

export class LiveClassroomJoinResponseDto {
  @ApiPropertyOptional({
    enum: ['not_started', 'active', 'interrupted', 'ended'],
  })
  sessionStatus?: string;
  @ApiPropertyOptional({ nullable: true }) className?: string | null;
  @ApiPropertyOptional({ nullable: true }) hostIdentity?: string | null;
  @ApiPropertyOptional({ enum: ['admitted', 'waiting', 'denied', 'removed'] })
  admission?: string;

  @ApiProperty() serverUrl!: string;
  @ApiProperty() room!: string;
  @ApiProperty() scheduleId!: string;
  @ApiProperty() identity!: string;
  @ApiProperty() displayName!: string;
  @ApiProperty({ enum: ['teacher', 'student'] }) role!: string;
  @ApiProperty() isHost!: boolean;
  @ApiProperty() token!: string;
  @ApiProperty() expiresAt!: string;
  @ApiProperty({ type: ClassroomPermissionsDto })
  permissions!: ClassroomPermissionsDto;
}

export class ClassroomParticipantDto {
  @ApiProperty({ format: 'uuid' }) studentId!: string;
  @ApiProperty({ nullable: true }) identity!: string | null;
  @ApiProperty() displayName!: string;
  @ApiProperty() connected!: boolean;
  @ApiProperty({ type: ClassroomPermissionsDto })
  permissions!: ClassroomPermissionsDto;
}

export class KickParticipantResponseDto {
  @ApiPropertyOptional({ enum: ['removed'] }) admissionStatus?: string;
  @ApiProperty({ format: 'uuid' }) scheduleId!: string;
  @ApiProperty() identity!: string;
  @ApiProperty({ description: 'false nếu phòng hoặc participant đã offline' })
  removed!: boolean;
}

import { ApiProperty } from '@nestjs/swagger';

export class ClassroomPermissionsDto {
  @ApiProperty() canUseMic!: boolean;
  @ApiProperty() canUseCamera!: boolean;
  @ApiProperty() canShareScreen!: boolean;
  @ApiProperty() canWriteBoard!: boolean;
  @ApiProperty() canControlBoard!: boolean;
}

export class LiveClassroomJoinResponseDto {
  @ApiProperty() serverUrl!: string;
  @ApiProperty() room!: string;
  @ApiProperty() scheduleId!: string;
  @ApiProperty() identity!: string;
  @ApiProperty() displayName!: string;
  @ApiProperty({ enum: ['teacher', 'student'] }) role!: string;
  @ApiProperty() token!: string;
  @ApiProperty() expiresAt!: string;
  @ApiProperty({ type: ClassroomPermissionsDto })
  permissions!: ClassroomPermissionsDto;
}

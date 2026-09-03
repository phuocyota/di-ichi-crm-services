import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateClassroomPermissionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  canUseMic?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  canUseCamera?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  canShareScreen?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  canWriteBoard?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  canControlBoard?: boolean;
}

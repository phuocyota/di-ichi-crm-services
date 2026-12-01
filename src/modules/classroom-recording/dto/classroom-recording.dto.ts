import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class CreateRecordingPlaybackDto {
  @ApiPropertyOptional({
    enum: ['playback', 'download'],
    description: 'playback: phát trong trình duyệt; download: tải file MP4',
  })
  @IsOptional()
  @IsIn(['playback', 'download'])
  purpose?: 'playback' | 'download';
}

export class TeacherRecordingQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

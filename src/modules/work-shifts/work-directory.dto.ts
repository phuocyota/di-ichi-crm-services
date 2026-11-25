import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class WorkDirectoryQueryDto extends PaginationRequestDto {
  @ApiPropertyOptional({
    description: 'Tìm theo mã hoặc họ tên',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  declare search?: string;

  @ApiPropertyOptional({ description: 'Lọc theo mã trạng thái', maxLength: 32 })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  status?: string;
}

export enum WorkDirectoryKind {
  STUDENTS = 'students',
  TEACHERS = 'teachers',
}

import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateStudentStatusHistoryDto {
  @ApiProperty({ description: 'Trường studentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  studentId!: string;

  @ApiProperty({ description: 'Trường fromStatus', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  fromStatus?: string;

  @ApiProperty({ description: 'Trường toStatus', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  toStatus!: string;

  @ApiProperty({ description: 'Trường fromDate', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  fromDate?: string;

  @ApiProperty({ description: 'Trường toDate', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  toDate?: string;

  @ApiProperty({ description: 'Trường reason', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  reason?: string;

  @ApiProperty({ description: 'Trường actorId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  actorId?: string;
}

export class UpdateStudentStatusHistoryDto extends PartialType(
  CreateStudentStatusHistoryDto,
) {}

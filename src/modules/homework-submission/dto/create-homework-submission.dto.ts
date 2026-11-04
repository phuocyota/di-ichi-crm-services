import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { HomeworkSubmissionStatus } from '../homework-submission.enum';

export class CreateHomeworkSubmissionDto {
  @ApiProperty({ description: 'Trường homeworkId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  homeworkId!: string;

  @ApiProperty({ description: 'Trường studentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  studentId!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: HomeworkSubmissionStatus,
  })
  @Validator.IsEnum(HomeworkSubmissionStatus)
  @Validator.IsNotEmpty()
  status!: HomeworkSubmissionStatus;

  @ApiProperty({ description: 'Trường submittedAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  submittedAt?: string;

  @ApiProperty({ description: 'Trường score', required: false })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  score?: number;

  @ApiProperty({ description: 'Trường maxScore', required: false })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  maxScore?: number;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;

  @ApiProperty({ description: 'Trường markedBy', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  markedBy?: string;
}

export class UpdateHomeworkSubmissionDto extends PartialType(
  CreateHomeworkSubmissionDto,
  { skipNullProperties: false },
) {}

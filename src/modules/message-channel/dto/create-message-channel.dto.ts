import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateMessageChannelDto {
  @ApiProperty({ description: 'Trường messageJobId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  messageJobId!: string;

  @ApiProperty({ description: 'Trường channel', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  channel!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;
}

export class UpdateMessageChannelDto extends PartialType(
  CreateMessageChannelDto,
  { skipNullProperties: false },
) {}

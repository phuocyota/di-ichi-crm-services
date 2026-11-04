import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateClassRoomDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Trường roomId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  roomId!: string;
}

export class UpdateClassRoomDto extends PartialType(CreateClassRoomDto, {
  skipNullProperties: false,
}) {}

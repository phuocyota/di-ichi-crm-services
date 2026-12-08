import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateRoomDto {
  @ApiProperty({ description: 'Trường branchId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  branchId!: string;

  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Trường capacity', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  capacity!: number;

  @ApiProperty({ description: 'Trường equipment', required: false })
  @Validator.IsOptional()
  @Validator.IsObject()
  equipment?: Record<string, unknown>;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({
    description:
      'Mô tả phòng (vị trí, tầng…), phục vụ dựng mô hình 3D văn phòng',
    required: false,
    nullable: true,
  })
  @Transformer.Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @Validator.IsOptional()
  @Validator.IsString()
  @Validator.MaxLength(2000)
  description?: string | null;
}

export class UpdateRoomDto extends PartialType(CreateRoomDto, {
  skipNullProperties: false,
}) {}

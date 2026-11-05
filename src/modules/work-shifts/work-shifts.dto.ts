import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class WorkShiftDto {
  @ApiProperty() @IsString() @MaxLength(100) id!: string;
  @ApiProperty() @IsString() @MaxLength(100) name!: string;
  @ApiProperty({ example: '07:30' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  start!: string;
  @ApiProperty({ example: '13:30' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  end!: string;
}
export class SaveWorkShiftsDto {
  @ApiProperty({ description: 'Revision returned by GET; 0 for first save' })
  @IsInt()
  @Min(0)
  revision!: number;
  @ApiProperty({ type: [WorkShiftDto] })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => WorkShiftDto)
  shifts!: WorkShiftDto[];
}

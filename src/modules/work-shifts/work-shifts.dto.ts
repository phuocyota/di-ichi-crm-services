import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WorkRosterDto } from './work-roster.dto';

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
  @ApiPropertyOptional({ type: WorkRosterDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => WorkRosterDto)
  roster?: WorkRosterDto;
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

export class GetWorkShiftsDto {
  @ApiPropertyOptional({ example: '2026-11-09' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fromDate?: string;
  @ApiPropertyOptional({ example: '2026-11-15' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  toDate?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

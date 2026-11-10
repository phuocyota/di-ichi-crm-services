import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const revision = () => ({
  description: 'Revision lấy từ GET; lệch sẽ trả 409',
  example: 3,
});

export class AssignEmployeeShiftItemDto {
  @ApiProperty() @IsUUID() personId!: string;
  @ApiProperty({ example: '2026-11-10' }) @Matches(DATE) date!: string;
  @ApiProperty({ description: 'Mã ca trong cấu hình ca của cơ sở' })
  @IsString()
  @MaxLength(100)
  shiftId!: string;
  @ApiProperty({ enum: ['cskh', 'sale'] })
  @IsIn(['cskh', 'sale'])
  employeeType!: string;
}

export class AssignEmployeeShiftsDto {
  @ApiProperty(revision()) @IsInt() @Min(0) revision!: number;
  @ApiProperty({ type: [AssignEmployeeShiftItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => AssignEmployeeShiftItemDto)
  assignments!: AssignEmployeeShiftItemDto[];
}

export class SwapWorkShiftDto {
  @ApiProperty(revision()) @IsInt() @Min(0) revision!: number;
  @ApiProperty({ description: 'Ca mới' })
  @IsString()
  @MaxLength(100)
  shiftId!: string;
}

export class ReplaceWorkPersonDto {
  @ApiProperty(revision()) @IsInt() @Min(0) revision!: number;
  @ApiProperty({ description: 'Nhân sự thay thế' }) @IsUUID() personId!: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  reason!: string;
}

export class CreateDayOffDto {
  @ApiProperty(revision()) @IsInt() @Min(0) revision!: number;
  @ApiProperty() @IsUUID() personId!: string;
  @ApiProperty({ example: '2026-11-10' }) @Matches(DATE) date!: string;
}

export class RevisionQueryDto {
  @ApiProperty(revision())
  @Type(() => Number)
  @IsInt()
  @Min(0)
  revision!: number;
}

export class DeleteDayOffQueryDto extends RevisionQueryDto {
  @ApiProperty() @IsUUID() personId!: string;
  @ApiProperty({ example: '2026-11-10' }) @Matches(DATE) date!: string;
}

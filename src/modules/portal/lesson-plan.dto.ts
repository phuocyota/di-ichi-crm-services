import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class LessonPlanPairDto {
  @IsString() @MaxLength(1000) left!: string;
  @IsString() @MaxLength(1000) right!: string;
}
export class LessonPlanBlockDto {
  @IsUUID() id!: string;
  @IsIn([
    'heading',
    'text',
    'image',
    'video',
    'quiz',
    'matching',
    'ordering',
    'wheel',
    'group-sort',
    'open-box',
    'memory',
  ])
  type!: string;
  @IsString() @MaxLength(200) title!: string;
  @IsInt() @Min(0) @Max(480) minutes!: number;
  @IsString() @MaxLength(10000) body!: string;
  @IsString() @MaxLength(4000) url!: string;
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(1000, { each: true })
  options!: string[];
  @IsInt() @Min(0) @Max(11) answer!: number;
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => LessonPlanPairDto)
  pairs!: LessonPlanPairDto[];
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(1000, { each: true })
  sequence!: string[];
}

export class LessonPlanAppearanceDto {
  @IsIn(['paper', 'sky', 'mint', 'peach', 'night', 'image'])
  background!: string;
  @IsString() @MaxLength(4000) backgroundImage!: string;
  @IsOptional() @IsUUID() backgroundFileId?: string | null;
  @IsInt() @Min(0) @Max(100) opacity!: number;
  @IsIn(['none', 'fade', 'slide', 'zoom']) animation!: string;
  @IsBoolean() decorations!: boolean;
}

export class LessonPlanDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => LessonPlanAppearanceDto)
  appearance?: LessonPlanAppearanceDto;
  @Transform(({ value }: { value: unknown }) => (value === '' ? null : value))
  @IsOptional()
  @IsUUID()
  classId?: string | null;
  @IsString() @MaxLength(300) title!: string;
  @IsString() @MaxLength(200) subject!: string;
  @IsString() @MaxLength(100) grade!: string;
  @IsInt() @Min(5) @Max(480) duration!: number;
  @IsOptional() @IsString() @MaxLength(10) teachingDate?: string;
  @IsIn(['draft', 'ready']) status!: string;
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LessonPlanBlockDto)
  blocks!: LessonPlanBlockDto[];
  @IsInt() @Min(0) revision!: number;
}

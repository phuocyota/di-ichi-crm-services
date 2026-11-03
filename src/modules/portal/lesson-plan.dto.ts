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
export class ActivityLayoutDto {
  @IsInt() @Min(0) @Max(1000) x!: number;
  @IsInt() @Min(0) @Max(700) y!: number;
  @IsInt() @Min(160) @Max(1000) width!: number;
  @IsInt() @Min(100) @Max(700) height!: number;
}
export class LessonPlanBlockDto {
  @IsOptional() @IsUUID() pageId?: string;
  @IsOptional()
  @ValidateNested()
  @Type(() => ActivityLayoutDto)
  layout?: ActivityLayoutDto;
  @IsOptional() @IsIn(['classic', 'show']) wheelTheme?: string;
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
  @IsOptional() @IsIn(['none', 'robot', 'cat', 'astronaut']) mascot?: string;
  @IsOptional() @IsIn(['left', 'right']) mascotSide?: string;
  @IsOptional() @IsIn(['none', 'float', 'wave']) mascotMotion?: string;
}

export class ElearningPageDto {
  @IsUUID() id!: string;
  @IsString() @MaxLength(200) title!: string;
}
export class ElearningPublishDto {
  @IsInt() @Min(1) revision!: number;
}
export class ElearningVisitDto {
  @IsInt() @Min(1) version!: number;
  @IsUUID() pageId!: string;
}
export class LessonAnswerDto {
  @IsInt() @Min(1) revision!: number;
  @IsUUID() blockId!: string;
  @IsArray()
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(19, { each: true })
  values!: number[];
}
export class LessonPlanDto {
  @IsOptional() @IsIn(['lesson', 'activity', 'elearning']) editorMode?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ElearningPageDto)
  pages?: ElearningPageDto[];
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

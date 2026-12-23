import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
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
} from 'class-validator';

export class LibraryLessonDto {
  @IsString() @MaxLength(300) title!: string;
  @IsOptional() @IsString() @MaxLength(20000) description?: string;
  @IsOptional() @IsString() @MaxLength(200) subject?: string;
  @IsOptional() @IsString() @MaxLength(100) grade?: string;
  @IsOptional() @IsString() @MaxLength(200) topic?: string;
  @IsIn(['draft', 'published', 'archived']) status!: string;
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(500)
  @IsUUID('4', { each: true })
  classIds!: string[];
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(2)
  @IsIn(['TEACHER', 'STUDENT'], { each: true })
  audiences!: string[];
}
export class LibraryLinkDto {
  @IsString() @MaxLength(300) name!: string;
  @IsString() @MaxLength(4000) url!: string;
}
export class LibraryShareDto {
  @IsUUID('4') teacherId!: string;
}
export class LibraryQueryDto {
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  mine?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) size = 12;
  @IsOptional() @IsString() @MaxLength(200) search?: string;
  @IsOptional() @IsString() @MaxLength(200) subject?: string;
  @IsOptional() @IsString() @MaxLength(100) grade?: string;
  @IsOptional() @IsIn(['draft', 'published', 'archived']) status?: string;
}

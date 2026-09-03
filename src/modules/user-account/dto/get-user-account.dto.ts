import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';
import { UserStatus } from '../user-account.enum';

export class GetUserAccountDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường staffId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  staffId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo học sinh liên kết' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường email' })
  @Validator.IsOptional()
  @Validator.IsString()
  email?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({ description: 'Lọc theo trường lastLoginAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  lastLoginAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường lockedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  lockedAt?: string;
}

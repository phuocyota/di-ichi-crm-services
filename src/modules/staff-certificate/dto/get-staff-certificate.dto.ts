import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetStaffCertificateDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường staffId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  staffId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường title' })
  @Validator.IsOptional()
  @Validator.IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường issuer' })
  @Validator.IsOptional()
  @Validator.IsString()
  issuer?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường issuedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  issuedAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường expiresAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường noExpiration' })
  @Validator.IsOptional()
  @Transformer.Transform(({ value }: { value: unknown }): unknown =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @Validator.IsBoolean()
  noExpiration?: boolean;

  @ApiPropertyOptional({ description: 'Lọc theo trường fileId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  fileId?: string;
}

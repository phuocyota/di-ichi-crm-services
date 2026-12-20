import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** Sale ảo "Hệ thống": ứng viên phụ huynh tự đăng ký qua trang công khai. */
export const SYSTEM_SALE_ID = 'system';

export class GetCrmDashboardDto {
  @ApiPropertyOptional({
    description: `Chỉ admin được chọn Sale khác; "${SYSTEM_SALE_ID}" = ứng viên tự đăng ký (Hệ thống)`,
  })
  @IsOptional()
  @ValidateIf((dto: GetCrmDashboardDto) => dto.saleUserId !== SYSTEM_SALE_ID)
  @IsUUID()
  saleUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size = 20;
}

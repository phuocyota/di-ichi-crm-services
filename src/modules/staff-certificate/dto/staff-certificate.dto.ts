import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class StaffCertificateResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường staffId', required: true })
  staffId!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  title!: string;

  @ApiProperty({ description: 'Trường issuer', required: false })
  issuer?: string | null;

  @ApiProperty({ description: 'Trường issuedAt', required: false })
  issuedAt?: string | null;

  @ApiProperty({ description: 'Trường expiresAt', required: false })
  expiresAt?: string | null;

  @ApiProperty({ description: 'Trường noExpiration', required: true })
  noExpiration!: boolean;

  @ApiProperty({ description: 'Trường fileId', required: false })
  fileId?: string | null;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;
}

export class StaffCertificateListResponseDto extends PaginationResponseDto<StaffCertificateResponseDto> {
  @ApiProperty({
    description: 'Danh sách Chứng chỉ nhân sự',
    type: [StaffCertificateResponseDto],
  })
  declare data: StaffCertificateResponseDto[];
}

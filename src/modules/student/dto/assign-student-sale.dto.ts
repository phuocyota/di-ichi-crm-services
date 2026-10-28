import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsUUID, ValidateIf } from 'class-validator';

export class AssignStudentSaleDto {
  @ApiProperty({
    nullable: true,
    description: 'User ID của Sale; null để bỏ gán',
  })
  @ValidateIf((_object: unknown, value: unknown) => value !== null)
  @IsDefined()
  @IsUUID()
  saleUserId!: string | null;
}

export class StudentSaleOptionsQueryDto {
  @ApiProperty()
  @IsUUID()
  branchId!: string;
}

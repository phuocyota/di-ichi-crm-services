import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/common/decorator/roles.decorator';
import { User } from 'src/common/decorator/user.decorator';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { WorkShiftsService } from './work-shifts.service';
import { SaveWorkShiftsDto } from './work-shifts.dto';

@ApiTags('Ca làm')
@ApiBearerAuth('access-token')
@Controller('work-shifts')
@Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
@UseGuards(RolesGuard)
export class WorkShiftsController {
  constructor(private readonly service: WorkShiftsService) {}
  @Get('branches/:branchId')
  @ApiOperation({ summary: 'Đọc cấu hình ca làm theo cơ sở' })
  get(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
  ) {
    return this.service.snapshot(user, branchId);
  }
  @Put('branches/:branchId')
  @ApiOperation({
    summary: 'Lưu toàn bộ ca làm theo cơ sở, có kiểm tra revision',
  })
  save(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: SaveWorkShiftsDto,
  ) {
    return this.service.configure(user, branchId, dto);
  }
}

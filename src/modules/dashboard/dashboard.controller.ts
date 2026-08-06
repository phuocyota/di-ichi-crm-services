import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from 'src/common/decorator/roles.decorator';
import { User } from 'src/common/decorator/user.decorator';
import { UserType } from 'src/common/enum/user-type.enum';
import { RolesGuard } from 'src/common/guard/roles.guard';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { DashboardService } from './dashboard.service';
import { AdminDashboardResponseDto } from './dto/admin-dashboard.dto';

@ApiTags('Dashboard')
@ApiBearerAuth('access-token')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('admin')
  @Roles(UserType.ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Dashboard tổng quan dành cho admin' })
  @ApiOkResponse({ type: AdminDashboardResponseDto })
  getAdminDashboard(@User() user: JwtPayload) {
    return this.dashboardService.getAdminDashboard(user.userId);
  }
}

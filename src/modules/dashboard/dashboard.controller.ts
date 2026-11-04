import { Controller, Get, Query, UseGuards } from '@nestjs/common';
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
import { Permission } from 'src/modules/permission/permission.decorator';
import { DashboardService } from './dashboard.service';
import { CrmDashboardService } from './crm-dashboard.service';
import { GetCrmDashboardDto } from './dto/crm-dashboard.dto';
import { AdminDashboardResponseDto } from './dto/admin-dashboard.dto';
import {
  GetOverviewDashboardDto,
  OverviewDashboardResponseDto,
} from './dto/overview-dashboard.dto';

@ApiTags('Dashboard')
@ApiBearerAuth('access-token')
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly crmDashboardService: CrmDashboardService,
  ) {}

  @Get('crm')
  @Permission('student.read')
  @ApiOperation({ summary: 'Dashboard CRM theo Sale phụ trách ứng viên' })
  getCrmDashboard(
    @Query() query: GetCrmDashboardDto,
    @User() user: JwtPayload,
  ) {
    return this.crmDashboardService.getDashboard(query, user);
  }

  @Get('overview')
  @Permission('student.read')
  @ApiOperation({ summary: 'Dashboard tổng quan dành cho nhân viên' })
  @ApiOkResponse({ type: OverviewDashboardResponseDto })
  getOverview(
    @Query() query: GetOverviewDashboardDto,
    @User() user: JwtPayload,
  ) {
    return this.dashboardService.getOverview(query, user);
  }

  @Get('admin')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Dashboard tổng quan dành cho admin' })
  @ApiOkResponse({ type: AdminDashboardResponseDto })
  getAdminDashboard(@User() user: JwtPayload) {
    return this.dashboardService.getAdminDashboard(user.userId);
  }
}

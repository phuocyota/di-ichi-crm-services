import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/common/decorator/roles.decorator';
import { User } from 'src/common/decorator/user.decorator';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { SystemSettingsService } from './system-settings.service';
import {
  SettingsEmployeeDto,
  SettingsLockDto,
  SettingsPasswordDto,
  SettingsPermissionsDto,
  SettingsRoleDto,
  SettingsRolesDto,
} from './system-settings.dto';

@ApiTags('Cài đặt hệ thống')
@ApiBearerAuth('access-token')
@Controller('system-settings')
@Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
@UseGuards(RolesGuard)
export class SystemSettingsController {
  constructor(private readonly service: SystemSettingsService) {}
  @Get()
  @ApiOperation({
    summary: 'Dữ liệu nhân viên, tài khoản, vai trò và quyền thực tế',
  })
  snapshot(@User() user: JwtPayload) {
    return this.service.snapshot(user);
  }
  @Post('employees') create(
    @User() user: JwtPayload,
    @Body() dto: SettingsEmployeeDto,
  ) {
    return this.service.saveEmployee(user, dto);
  }
  @Patch('employees/:id') update(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SettingsEmployeeDto,
  ) {
    return this.service.saveEmployee(user, dto, id);
  }
  @Delete('employees/:id') removeEmployee(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.removeEmployee(user, id);
  }
  @Put('accounts/:id/roles') roles(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SettingsRolesDto,
  ) {
    return this.service.assignRoles(user, id, dto.roleIds);
  }
  @Patch('accounts/:id/lock') lock(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SettingsLockDto,
  ) {
    return this.service.lock(user, id, dto.locked);
  }
  @Post('accounts/:id/password') password(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SettingsPasswordDto,
  ) {
    return this.service.resetPassword(user, id, dto.password);
  }
  @Post('roles') createRole(
    @User() user: JwtPayload,
    @Body() dto: SettingsRoleDto,
  ) {
    return this.service.saveRole(user, dto);
  }
  @Patch('roles/:id') updateRole(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SettingsRoleDto,
  ) {
    return this.service.saveRole(user, dto, id);
  }
  @Put('roles/:id/permissions') permissions(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SettingsPermissionsDto,
  ) {
    return this.service.permissions(user, id, dto.permissionIds);
  }
  @Delete('roles/:id') removeRole(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.removeRole(user, id);
  }
}

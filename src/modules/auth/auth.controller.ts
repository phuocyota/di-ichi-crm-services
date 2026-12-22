import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorator/public.decorator';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ChangeStudentPasswordDto } from './dto/change-student-password.dto';
import { ChangeStaffPasswordDto } from './dto/change-staff-password.dto';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import {
  LoginResponseDto,
  StaffLoginResponseDto,
  StudentLoginResponseDto,
} from './dto/login-response.dto';

@ApiTags('Xác thực')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Get('security-capabilities')
  @ApiOperation({ summary: 'Khả năng bảo vệ tài khoản admin theo chi nhánh' })
  securityCapabilities() {
    return this.authService.securityCapabilities();
  }

  @Get('session')
  @ApiOperation({
    summary:
      'Kiểm tra phiên đăng nhập hiện tại (dùng cho các service nội bộ như meeting)',
  })
  @ApiUnauthorizedResponse({ description: 'Phiên đăng nhập không hợp lệ' })
  session(@User() user: JwtPayload) {
    // AuthGuard đã kiểm tra chữ ký, trạng thái tài khoản và tokenVersion; chỉ trả định danh cần thiết.
    return {
      userId: user.userId,
      userType: user.userType,
      branchId: user.branchId ?? null,
    };
  }

  @Post('student/change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Học sinh đổi mật khẩu bằng mật khẩu hiện tại' })
  changeStudentPassword(
    @User() user: JwtPayload,
    @Body() dto: ChangeStudentPasswordDto,
  ) {
    return this.authService.changeStudentPassword(user, dto);
  }

  @Get('staff/me')
  @ApiOperation({ summary: 'Hồ sơ của nhân viên đang đăng nhập' })
  staffProfile(@User() user: JwtPayload) {
    return this.authService.staffProfile(user);
  }

  @Post('staff/change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Nhân viên đổi mật khẩu bằng mật khẩu hiện tại; mọi phiên đăng nhập cũ bị thu hồi',
  })
  changeStaffPassword(
    @User() user: JwtPayload,
    @Body() dto: ChangeStaffPasswordDto,
  ) {
    return this.authService.changeStaffPassword(user, dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng nhập bằng email và mật khẩu' })
  @ApiOkResponse({ type: LoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Thông tin đăng nhập không hợp lệ' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post('portal/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Đăng nhập chung cho mọi loại tài khoản (trang chủ di-ichi.edu.vn); chuyển trang theo `userType` trả về',
  })
  @ApiOkResponse({ type: StaffLoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Thông tin đăng nhập không hợp lệ' })
  portalLogin(@Body() dto: LoginDto) {
    return this.authService.portalLogin(dto);
  }

  @Public()
  @Post('student/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng nhập dành riêng cho học sinh' })
  @ApiOkResponse({ type: StudentLoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Thông tin đăng nhập không hợp lệ' })
  studentLogin(@Body() dto: LoginDto) {
    return this.authService.studentLogin(dto);
  }

  @Public()
  @Post('staff/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng nhập dành cho nhân viên' })
  @ApiOkResponse({ type: StaffLoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Thông tin đăng nhập không hợp lệ' })
  staffLogin(@Body() dto: LoginDto) {
    return this.authService.staffLogin(dto);
  }
}

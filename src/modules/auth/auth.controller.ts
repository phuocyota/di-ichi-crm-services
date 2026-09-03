import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorator/public.decorator';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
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
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng nhập bằng email và mật khẩu' })
  @ApiOkResponse({ type: LoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Thông tin đăng nhập không hợp lệ' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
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

import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from 'src/common/decorator/public.decorator';
import { CreatePublicRegistrationDto } from './dto/public-registration.dto';
import { PotentialCandidateService } from './potential-candidate.service';

/** Trang đăng ký công khai: phụ huynh tự điền, không cần đăng nhập. */
@Public()
@ApiTags('Đăng ký công khai')
@Controller('public/registrations')
export class PublicRegistrationController {
  constructor(
    private readonly potentialCandidateService: PotentialCandidateService,
  ) {}

  @Get('options')
  @ApiOperation({ summary: 'Danh sách cơ sở cho phiếu đăng ký công khai' })
  getOptions() {
    return this.potentialCandidateService.getPublicRegistrationOptions();
  }

  @Post()
  @ApiOperation({ summary: 'Phụ huynh gửi phiếu đăng ký học' })
  create(@Body() dto: CreatePublicRegistrationDto, @Req() request: Request) {
    return this.potentialCandidateService.createPublicRegistration(
      dto,
      clientIp(request),
    );
  }
}

/** API chạy sau nginx: lấy IP thật từ header proxy, chỉ dùng để giới hạn tần suất gửi. */
function clientIp(request: Request): string {
  const realIp = request.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp) return realIp.trim();
  const forwarded = request.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
    ?.split(',')[0]
    ?.trim();
  return first || request.ip || 'unknown';
}

import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CreateZoomTokenDto } from './dto/create-zoom-token.dto';
import { ZoomTokenResponseDto } from './dto/zoom-token-response.dto';
import { ZoomTokenService } from './zoom-token.service';

@ApiTags('Zoom Video SDK')
@ApiBearerAuth('access-token')
@Controller('zoom-token')
export class ZoomTokenController {
  constructor(private readonly zoomTokenService: ZoomTokenService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo JWT cho Zoom Video SDK session' })
  @ApiCreatedResponse({ type: ZoomTokenResponseDto })
  create(@Body() dto: CreateZoomTokenDto) {
    return this.zoomTokenService.create(dto);
  }
}

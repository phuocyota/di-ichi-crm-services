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

@ApiTags('Zoom Meeting SDK')
@ApiBearerAuth('access-token')
@Controller('zoom-token')
export class ZoomTokenController {
  constructor(private readonly zoomTokenService: ZoomTokenService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo JWT cho Zoom Meeting SDK' })
  @ApiCreatedResponse({ type: ZoomTokenResponseDto })
  create(@Body() dto: CreateZoomTokenDto) {
    return this.zoomTokenService.create(dto);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { ElearningPublishDto, ElearningVisitDto } from './lesson-plan.dto';
import { ElearningService } from './elearning.service';
@ApiTags('E-learning')
@ApiBearerAuth('access-token')
@Controller('portal/elearning')
export class ElearningController {
  constructor(private readonly service: ElearningService) {}
  @Get() list(@User() u: JwtPayload) {
    return this.service.list(u);
  }
  @Post('publish/:id') publish(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ElearningPublishDto,
  ) {
    return this.service.publish(u, id, dto.revision);
  }
  @Get(':id') read(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.read(u, id);
  }
  @Post(':id/visit') visit(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ElearningVisitDto,
  ) {
    return this.service.visit(u, id, dto);
  }
  @Delete(':id') withdraw(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.withdraw(u, id);
  }
}

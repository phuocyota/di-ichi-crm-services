import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { LessonPlanService } from './lesson-plan.service';
import { LessonPlanDto } from './lesson-plan.dto';

@ApiTags('Công cụ soạn giáo án')
@ApiBearerAuth('access-token')
@Controller('portal/lesson-plans')
export class LessonPlanController {
  constructor(private readonly service: LessonPlanService) {}
  @Get() list(@User() u: JwtPayload) {
    return this.service.list(u);
  }
  @Get(':id') get(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.get(u, id);
  }
  @Post() create(@User() u: JwtPayload, @Body() dto: LessonPlanDto) {
    return this.service.save(u, dto);
  }
  @Put(':id') update(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LessonPlanDto,
  ) {
    return this.service.save(u, dto, id);
  }
  @Delete(':id') remove(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(u, id);
  }
}

@ApiTags('Giáo án của lớp')
@ApiBearerAuth('access-token')
@Controller('portal/class-lesson-plans')
export class ClassLessonPlanController {
  constructor(private readonly service: LessonPlanService) {}
  @Get() list(@User() u: JwtPayload) {
    return this.service.classList(u);
  }
  @Get(':id') get(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.classGet(u, id);
  }
}

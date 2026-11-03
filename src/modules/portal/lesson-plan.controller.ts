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
import { LessonPlanDto, LessonAnswerDto } from './lesson-plan.dto';
import { LessonProgressService } from './lesson-progress.service';

@ApiTags('Công cụ soạn giáo án')
@ApiBearerAuth('access-token')
@Controller('portal/lesson-plans')
export class LessonPlanController {
  constructor(
    private readonly service: LessonPlanService,
    private readonly progress: LessonProgressService,
  ) {}
  @Get(':id/progress') report(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.progress.report(u, id);
  }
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
  constructor(
    private readonly service: LessonPlanService,
    private readonly progress: LessonProgressService,
  ) {}
  @Post(':id/answers') answer(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LessonAnswerDto,
  ) {
    return this.progress.answer(u, id, dto);
  }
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

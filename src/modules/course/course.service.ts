import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { CourseEntity } from './course.entity';
import { CreateCourseDto, UpdateCourseDto } from './dto/create-course.dto';
import { GetCourseDto } from './dto/get-course.dto';

@Injectable()
export class CourseService {
  constructor(
    @InjectRepository(CourseEntity)
    readonly courseRepo: Repository<CourseEntity>,
    private readonly crmService: CrmService,
  ) {}

  create(dto: CreateCourseDto, user: JwtPayload) {
    return this.crmService.create('course', { ...dto }, user);
  }

  findAll(query: GetCourseDto) {
    return this.crmService.findAll('course', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('course', id);
  }

  update(id: string, dto: UpdateCourseDto, user: JwtPayload) {
    return this.crmService.update('course', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('course', id);
  }
}

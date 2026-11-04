import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { Repository } from 'typeorm';
import { CourseEntity } from './course.entity';
import { CreateCourseDto, UpdateCourseDto } from './dto/create-course.dto';
import { GetCourseDto } from './dto/get-course.dto';

@Injectable()
export class CourseService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateCourseDto, UpdateCourseDto, GetCourseDto>
> {
  constructor(
    @InjectRepository(CourseEntity)
    readonly courseRepo: Repository<CourseEntity>,
    crmService: CrmService,
  ) {
    super({ resource: 'course', engine: crmService });
  }
}

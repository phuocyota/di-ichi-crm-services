import { IsDateString, IsOptional, IsUUID } from 'class-validator';
import { LessonAnswerDto } from '../portal/lesson-plan.dto';
export class AssignHomeworkLessonDto {
  @IsUUID() classId!: string;
  @IsUUID() lessonPlanId!: string;
  @IsOptional() @IsUUID() scheduleId?: string;
  @IsDateString() deadline!: string;
}
export class HomeworkLessonAnswerDto extends LessonAnswerDto {
  @IsUUID('4') requestId!: string;
}

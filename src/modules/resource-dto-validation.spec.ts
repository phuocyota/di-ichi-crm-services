import { ValidationPipe } from '@nestjs/common';
import type { Type } from '@nestjs/common';
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});
function validateInput<T extends object>(
  dto: Type<T>,
  input: unknown,
): Promise<T> {
  return pipe.transform(input, { type: 'body', metatype: dto }) as Promise<T>;
}
import {
  CreateStudentDto,
  UpdateStudentDto,
} from './student/dto/create-student.dto';
import { CreateClassWeeklyScheduleDto } from './class-weekly-schedule/dto/create-class-weekly-schedule.dto';

const id = '11111111-1111-4111-8111-111111111111';
const student = {
  code: 'VALID',
  branchId: id,
  name: 'Student',
  email: 'student@example.test',
  status: 'active',
};
describe('DTO validation at the HTTP boundary', () => {
  it('validates and transforms request fields', async () => {
    const input = await validateInput(CreateClassWeeklyScheduleDto, {
      classId: id,
      weekday: '2',
      startTime: '09:00',
      endTime: '10:00:00',
    });
    expect(input.weekday).toBe(2);
    await expect(
      validateInput(CreateClassWeeklyScheduleDto, {
        classId: id,
        weekday: 7,
        startTime: '09:00',
        endTime: '10:00',
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validateInput(CreateClassWeeklyScheduleDto, {
        classId: id,
        weekday: 2,
        startTime: '29:00',
        endTime: '30:00',
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('rejects malformed UUIDs, invalid types and unknown fields before persistence', async () => {
    for (const payload of [
      { ...student, branchId: 'invalid' },
      { ...student, name: 12 },
      { ...student, unexpected: true },
    ])
      await expect(
        validateInput(CreateStudentDto, payload),
      ).rejects.toMatchObject({ status: 400 });
  });
  it('allows omitted defaults but rejects explicit null for nonnullable fields', async () => {
    await expect(
      validateInput(CreateStudentDto, student),
    ).resolves.toBeInstanceOf(CreateStudentDto);
    await expect(
      validateInput(CreateStudentDto, { ...student, birthDateEstimated: null }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validateInput(UpdateStudentDto, { name: null }),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('allows partial updates and null for nullable columns', async () => {
    await expect(
      validateInput(UpdateStudentDto, { phone: null }),
    ).resolves.toMatchObject({ phone: null });
    await expect(validateInput(UpdateStudentDto, {})).resolves.toBeInstanceOf(
      UpdateStudentDto,
    );
  });
});

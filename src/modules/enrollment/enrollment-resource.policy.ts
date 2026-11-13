import { ConflictException, NotFoundException } from '@nestjs/common';
import { IsNull } from 'typeorm';
import type { ResourcePolicy } from 'src/crm/resource-policy';
import { ClassEntity } from '../class/class.entity';
import { EnrollmentEntity } from './enrollment.entity';

export const enrollmentPolicy: ResourcePolicy = {
  readOnlyFields: ['expiresAt'],
  async beforeCreate({ manager, data }) {
    if (data.isCurrent === false) return;
    // Cùng khóa lớp với luồng chuyển lớp để các lần ghi danh đồng thời
    // không cùng sử dụng một chỗ trống cuối cùng.
    const classroom = await manager.getRepository(ClassEntity).findOne({
      where: { id: String(data.classId), deletedAt: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!classroom) throw new NotFoundException('Lớp học không tồn tại');
    const enrollments = manager.getRepository(EnrollmentEntity);
    if (
      await enrollments.existsBy({
        classId: classroom.id,
        studentId: String(data.studentId),
        isCurrent: true,
      })
    )
      throw new ConflictException('Học viên đã có trong lớp này');
    const occupied = await enrollments.countBy({
      classId: classroom.id,
      isCurrent: true,
    });
    if (classroom.maxSize <= 0 || occupied >= classroom.maxSize)
      throw new ConflictException('Lớp đã đủ sĩ số');
  },
};

import { ConflictException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { BranchEntity } from '../branch/branch.entity';
import { StudentEntity } from '../student/student.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { CandidateAppointmentEntity } from './candidate-appointment.entity';
import { CandidateAppointmentService } from './candidate-appointment.service';

jest.mock('src/modules/permission/role-permission.query', () => ({
  hasRolePermission: jest.fn().mockResolvedValue(false),
}));

describe('CandidateAppointmentService', () => {
  const userId = randomUUID();
  const branchId = randomUUID();
  const candidateId = randomUUID();
  const user = { userId, userType: UserType.KINH_DOANH };

  const createContext = () => {
    const branchRepo = { exists: jest.fn().mockResolvedValue(true) };
    const userRepo = {
      findOne: jest.fn().mockResolvedValue({ staff: { branchId } }),
    };
    const studentRepo = {
      findOne: jest.fn().mockResolvedValue({
        id: candidateId,
        branchId,
        name: 'Nguyễn Minh Anh',
        phone: '0901234567',
        note: JSON.stringify({ customerId: 'KH-1024' }),
      }),
    };
    const manager = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === BranchEntity) return branchRepo;
        if (entity === UserAccountEntity) return userRepo;
        if (entity === StudentEntity) return studentRepo;
        throw new Error('Unexpected repository');
      }),
    };
    const save = jest.fn((value: object) => Promise.resolve(value));
    const remove = jest.fn();
    const appointmentRepo = {
      manager,
      create: jest.fn((value: object) => ({
        id: randomUUID(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...value,
      })),
      save,
      findOneBy: jest.fn(),
      remove,
    } as unknown as Repository<CandidateAppointmentEntity>;
    return {
      service: new CandidateAppointmentService(appointmentRepo),
      appointmentRepo,
      studentRepo,
      save,
      remove,
    };
  };

  it('copies customer data when creating from an existing candidate', async () => {
    const context = createContext();
    const result = await context.service.create(
      {
        branchId,
        candidateId,
        scheduledAt: '2026-08-17T09:30:00+07:00',
        type: 'Test đầu vào',
        room: 'Room 3',
        status: 'Mới tạo',
      },
      user,
    );

    expect(result).toMatchObject({
      branchId,
      candidateId,
      customerId: 'KH-1024',
      customer: 'Nguyễn Minh Anh',
      phone: '0901234567',
      room: 'Room 3',
    });
  });

  it('supports a free-form customer without candidateId', async () => {
    const context = createContext();
    const result = await context.service.create(
      {
        branchId,
        candidateId: null,
        customer: 'Nguyễn Văn A',
        phone: '0909999999',
        scheduledAt: '2026-08-17T09:30:00+07:00',
        type: 'Tư vấn',
        room: 'Online',
        status: 'Mới tạo',
      },
      user,
    );

    expect(result).toMatchObject({
      candidateId: null,
      customerId: null,
      customer: 'Nguyễn Văn A',
      phone: '0909999999',
      room: 'Online',
    });
    expect(context.studentRepo.findOne).not.toHaveBeenCalled();
  });

  it('rejects deleting a completed appointment', async () => {
    const context = createContext();
    const appointment = {
      id: randomUUID(),
      branchId,
      status: 'Đã hoàn thành',
      createdBy: userId,
    } as CandidateAppointmentEntity;
    (
      context.appointmentRepo.findOneBy as jest.MockedFunction<
        Repository<CandidateAppointmentEntity>['findOneBy']
      >
    ).mockResolvedValue(appointment);

    await expect(
      context.service.remove(appointment.id, user),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  const mockAppointment = (
    context: ReturnType<typeof createContext>,
    createdBy: string,
  ) => {
    const appointment = {
      id: randomUUID(),
      branchId,
      status: 'Mới tạo',
      createdBy,
    } as CandidateAppointmentEntity;
    (
      context.appointmentRepo.findOneBy as jest.MockedFunction<
        Repository<CandidateAppointmentEntity>['findOneBy']
      >
    ).mockResolvedValue(appointment);
    return appointment;
  };

  it('cho người tạo xóa lịch hẹn của mình', async () => {
    const context = createContext();
    const appointment = mockAppointment(context, userId);
    await context.service.remove(appointment.id, user);
    expect(context.remove).toHaveBeenCalledWith(appointment);
  });

  it('từ chối nhân viên sửa hoặc xóa lịch hẹn người khác tạo', async () => {
    const context = createContext();
    const appointment = mockAppointment(context, randomUUID());
    await expect(
      context.service.update(appointment.id, { status: 'Đã hủy' }, user),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      context.service.remove(appointment.id, user),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(context.save).not.toHaveBeenCalled();
    expect(context.remove).not.toHaveBeenCalled();
  });

  it('cho admin xóa lịch hẹn người khác tạo', async () => {
    const context = createContext();
    const appointment = mockAppointment(context, randomUUID());
    await context.service.remove(appointment.id, {
      userId,
      userType: UserType.ADMIN,
    });
    expect(context.remove).toHaveBeenCalledWith(appointment);
  });
});

export const WORK_SHIFT_DIRECTORY_READ_PERMISSION = 'workShift.directory.read';

/** Quyền nghiệp vụ của ca làm ngoài CRUD registry; admin gán vào vai trò trong Cài đặt hệ thống. */
export const WORK_SHIFT_PERMISSIONS = [
  { code: 'workShift.checkIn', name: 'Tự chấm công ca làm' },
  { code: 'workShift.read', name: 'Xem phân lịch ca làm' },
  {
    code: WORK_SHIFT_DIRECTORY_READ_PERMISSION,
    name: 'Xem danh sách học viên và giáo viên (HRM)',
  },
  { code: 'workShift.assign', name: 'Phân nhân viên vào ca làm (HRM)' },
  { code: 'workShift.employee.create', name: 'Thêm nhân viên phân ca (HRM)' },
  { code: 'workShift.employee.update', name: 'Sửa hồ sơ nhân viên (HRM)' },
  {
    code: 'workShift.attendance.correct',
    name: 'Sửa giờ check-in/check-out của nhân viên (HRM)',
  },
  {
    code: 'workShift.employee.delete',
    name: 'Cho nhân viên kinh doanh nghỉ việc (HRM)',
  },
  {
    code: 'workShift.teacher.manage',
    name: 'Thêm/sửa/cho nghỉ việc giáo viên (HRM)',
  },
  {
    code: 'workShift.classSchedule.read',
    name: 'Xem lịch học của chi nhánh (HRM, chỉ xem)',
  },
  {
    code: 'workShift.department.manage',
    name: 'Quản lý phòng ban dùng chung (HRM, chỉ super_hrm)',
  },
];

/**
 * Quyền ghi phân lịch chỉ cấp qua vai trò, quản trị viên không được bỏ qua (CRM chỉ xem).
 * Vì vậy không tự gán cho vai trò `super_admin` khi seed.
 */
export const WORK_SHIFT_ASSIGN_PERMISSION = 'workShift.assign';
export const WORK_SHIFT_READ_PERMISSION = 'workShift.read';
export const WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION =
  'workShift.employee.create';
export const WORK_SHIFT_EMPLOYEE_UPDATE_PERMISSION =
  'workShift.employee.update';
/** Cho nghỉ việc: khóa tài khoản và đổi trạng thái `inactive`, giữ lịch sử ca. */
export const WORK_SHIFT_EMPLOYEE_DELETE_PERMISSION =
  'workShift.employee.delete';
/** Hồ sơ giáo viên trên HRM; lịch dạy/lịch học vẫn chỉ quản lý ở CRM admin. */
export const WORK_SHIFT_TEACHER_MANAGE_PERMISSION = 'workShift.teacher.manage';
/** HRM chỉ xem lịch học, mọi thao tác lịch học qua CRM admin. */
export const WORK_SHIFT_CLASS_SCHEDULE_READ_PERMISSION =
  'workShift.classSchedule.read';
export const WORK_SHIFT_DEPARTMENT_MANAGE_PERMISSION =
  'workShift.department.manage';
/** Nhân sự sửa giờ check khi nhân viên chấm đúng giờ nhưng gửi trễ; quản trị viên CRM không có. */
export const WORK_SHIFT_ATTENDANCE_CORRECT_PERMISSION =
  'workShift.attendance.correct';

export const WORK_SHIFT_EMPLOYEE_ROLE = {
  code: 'work_shift_employee',
  name: 'Nhân viên chấm công ca làm',
  // Quyền dùng trên app nhân viên (Di-Ichi-Employee):
  // - `student.read`: dashboard tổng quan (`GET /dashboard/overview`) và chọn ứng viên khi tạo lịch hẹn.
  // - `course.read`, `class.read` và dữ liệu phụ của lớp: xem khóa học, danh sách lớp để đăng ký khóa học cho học viên.
  // - `candidateAppointment.read/create`: xem và tạo lịch hẹn.
  // - `potentialCandidate.create`: thêm ứng viên tiềm năng (lead), không mở `POST /student`.
  // - `potentialCandidate.update`: Kinh doanh sửa lead mình phụ trách, không mở `PATCH /student`.
  // - `shiftReport.submit`: nhập và gửi báo cáo cuối ca của chính mình.
  // Sửa/xóa lịch hẹn, xóa lead do chính mình tạo: mặc định được (`ownRecord`), không cần cấp quyền.
  permissions: [
    'workShift.checkIn',
    'student.read',
    'course.read',
    'class.read',
    'classStaff.read',
    'classWeeklySchedule.read',
    'classRoom.read',
    'enrollment.read',
    'candidateAppointment.read',
    'candidateAppointment.create',
    'potentialCandidate.create',
    'potentialCandidate.update',
    'shiftReport.submit',
  ],
};

/** Vai trò hệ thống dành cho nhân sự phân lịch trên ứng dụng HRM. */
export const HR_SCHEDULER_ROLE = {
  code: 'hr_scheduler',
  name: 'Nhân sự phân lịch',
  // Không có `workShift.department.manage`: phòng ban dùng chung mọi chi nhánh, chỉ super_hrm sửa.
  permissions: [
    WORK_SHIFT_READ_PERMISSION,
    WORK_SHIFT_DIRECTORY_READ_PERMISSION,
    WORK_SHIFT_ASSIGN_PERMISSION,
    WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION,
    WORK_SHIFT_EMPLOYEE_UPDATE_PERMISSION,
    WORK_SHIFT_ATTENDANCE_CORRECT_PERMISSION,
    WORK_SHIFT_EMPLOYEE_DELETE_PERMISSION,
    WORK_SHIFT_TEACHER_MANAGE_PERMISSION,
    WORK_SHIFT_CLASS_SCHEDULE_READ_PERMISSION,
  ],
};

/**
 * Vai trò toàn cục nhân sự phân lịch mọi chi nhánh trên HRM.
 * Không nằm trong danh sách vai trò đọc được theo chi nhánh (RLS) nên chỉ SUPER_ADMIN gán được;
 * quyền liên chi nhánh chỉ công nhận bản ghi vai trò toàn cục (`scope_branch_id IS NULL`).
 */
export const SUPER_HRM_ROLE = {
  code: 'super_hrm',
  name: 'Nhân sự phân lịch toàn hệ thống',
  permissions: [
    WORK_SHIFT_READ_PERMISSION,
    WORK_SHIFT_DIRECTORY_READ_PERMISSION,
    WORK_SHIFT_ASSIGN_PERMISSION,
    WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION,
    WORK_SHIFT_EMPLOYEE_UPDATE_PERMISSION,
    WORK_SHIFT_DEPARTMENT_MANAGE_PERMISSION,
    WORK_SHIFT_ATTENDANCE_CORRECT_PERMISSION,
    WORK_SHIFT_EMPLOYEE_DELETE_PERMISSION,
    WORK_SHIFT_TEACHER_MANAGE_PERMISSION,
    WORK_SHIFT_CLASS_SCHEDULE_READ_PERMISSION,
  ],
};

export const WORK_SHIFT_PERMISSION_GROUPS = [
  { key: 'workShift', label: 'Ca làm' },
];

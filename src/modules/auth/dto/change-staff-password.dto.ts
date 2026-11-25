import { ChangeStudentPasswordDto } from './change-student-password.dto';

/** Cùng quy tắc mật khẩu với học sinh: mật khẩu hiện tại và mật khẩu mới 8–72 byte. */
export class ChangeStaffPasswordDto extends ChangeStudentPasswordDto {}

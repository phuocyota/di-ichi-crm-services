/** Tạo ứng viên tiềm năng mà không cần `student.create` (quyền đó còn mở tạo học viên kèm tài khoản và import Excel). */
export const POTENTIAL_CANDIDATE_CREATE_PERMISSION =
  'potentialCandidate.create';

/** Sửa ứng viên tiềm năng; service vẫn giới hạn Sale chỉ sửa ứng viên mình phụ trách. */
export const POTENTIAL_CANDIDATE_UPDATE_PERMISSION =
  'potentialCandidate.update';

/** Xóa ứng viên tiềm năng; service chỉ cho người tạo hoặc admin. */
export const POTENTIAL_CANDIDATE_DELETE_PERMISSION =
  'potentialCandidate.delete';

export const POTENTIAL_CANDIDATE_PERMISSIONS = [
  {
    code: POTENTIAL_CANDIDATE_CREATE_PERMISSION,
    name: 'Tạo ứng viên tiềm năng (lead)',
  },
  {
    code: POTENTIAL_CANDIDATE_UPDATE_PERMISSION,
    name: 'Sửa ứng viên tiềm năng (lead) mình phụ trách',
  },
  {
    code: POTENTIAL_CANDIDATE_DELETE_PERMISSION,
    name: 'Xóa ứng viên tiềm năng (lead) mình tạo',
  },
];

export const POTENTIAL_CANDIDATE_PERMISSION_GROUPS = [
  { key: 'potentialCandidate', label: 'Ứng viên tiềm năng' },
];

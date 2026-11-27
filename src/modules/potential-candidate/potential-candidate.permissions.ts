/** Tạo ứng viên tiềm năng mà không cần `student.create` (quyền đó còn mở tạo học viên kèm tài khoản và import Excel). */
export const POTENTIAL_CANDIDATE_CREATE_PERMISSION =
  'potentialCandidate.create';

export const POTENTIAL_CANDIDATE_PERMISSIONS = [
  {
    code: POTENTIAL_CANDIDATE_CREATE_PERMISSION,
    name: 'Tạo ứng viên tiềm năng (lead)',
  },
];

export const POTENTIAL_CANDIDATE_PERMISSION_GROUPS = [
  { key: 'potentialCandidate', label: 'Ứng viên tiềm năng' },
];

export type ClassroomRole = 'teacher' | 'student';

export interface ClassroomPermissions {
  canUseMic: boolean;
  canUseCamera: boolean;
  canShareScreen: boolean;
  canWriteBoard: boolean;
  canControlBoard: boolean;
}

export interface ClassroomActor {
  userId: string;
  role: ClassroomRole;
  displayName: string;
  staffId?: string;
  studentId?: string;
}

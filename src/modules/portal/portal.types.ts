export interface PortalQuestion {
  prompt: string;
  options: string[];
  answer?: number;
}
export interface PortalContent {
  lessonRevision?: number;
  lessonAnswers?: import('./lesson-progress').LessonAnswer[];
  courseVersion?: number;
  pageIds?: string[];
  plan?: import('./lesson-plan.dto').LessonPlanDto;
  title?: string;
  body?: string;
  published?: boolean;
  fileId?: string | null;
  fileIds?: string[];
  url?: string;
  duration?: number;
  opensAt?: string | null;
  closesAt?: string | null;
  questions?: PortalQuestion[];
  answers?: number[];
  startedAt?: string;
  expiresAt?: string;
  submittedAt?: string;
  correct?: number;
  total?: number;
  score?: number;
  percent?: number;
  status?: string;
  text?: string;
  returned?: boolean;
}

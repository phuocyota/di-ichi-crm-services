/** Báo cáo cuối ca luôn tính theo giờ Việt Nam (CHECK `ck_shift_report_timezone`). */
export const SHIFT_REPORT_TIMEZONE = 'Asia/Ho_Chi_Minh';
/** Mẫu mặc định tự tạo theo (chi nhánh, phòng ban) khi chưa có bản published. */
export const SHIFT_REPORT_TEMPLATE_CODE = 'END_OF_SHIFT';
export const SHIFT_REPORT_TEMPLATE_NAME = 'Báo cáo cuối ca';
/** Giới hạn `octet_length(jsonb::text)` theo CHECK của migration AddShiftReportFoundation. */
export const SHIFT_REPORT_DRAFT_MAX_BYTES = 65536;
export const SHIFT_REPORT_CONTEXT_MAX_BYTES = 16384;
export const SHIFT_REPORT_SNAPSHOT_MAX_BYTES = 262144;

/** Ca cố định để chọn nhanh; nhân viên vẫn sửa được giờ bắt đầu/kết thúc thực tế. */
export const SHIFT_REPORT_SHIFTS = [
  { code: 'MORNING', name: 'Ca sáng', start: '07:30', end: '14:30' },
  { code: 'AFTERNOON', name: 'Ca chiều', start: '13:30', end: '19:30' },
  { code: 'OFFICE', name: 'Hành chính', start: '09:00', end: '18:00' },
] as const;
export type ShiftReportShiftCode = (typeof SHIFT_REPORT_SHIFTS)[number]['code'];
export const SHIFT_REPORT_SHIFT_CODES = SHIFT_REPORT_SHIFTS.map(
  (shift) => shift.code,
);

export const SHIFT_REPORT_KPI_GROUPS = ['sale', 'cskh'] as const;
export type ShiftReportKpiGroup = (typeof SHIFT_REPORT_KPI_GROUPS)[number];

/** Chỉ số KPI theo nhóm (key -> nhãn). Key không thuộc nhóm đã chọn bị từ chối. */
export const SHIFT_REPORT_KPIS: Record<
  ShiftReportKpiGroup,
  Record<string, string>
> = {
  sale: {
    newLeads: 'Lead mới nhận',
    contactedLeads: 'Lead đã liên hệ',
    uncontactedLeads: 'Lead chưa liên hệ',
    calls: 'Cuộc gọi',
    messages: 'Tin nhắn đã gửi',
    responses: 'Khách phản hồi',
    interested: 'Khách quan tâm',
    appointments: 'Khách hẹn tư vấn/test',
    visits: 'Khách đến trung tâm',
    registrations: 'Khách đăng ký',
    newStudents: 'Học viên mới',
    revenue: 'Doanh thu trong ca',
    followUpLeads: 'Lead cần follow-up',
  },
  cskh: {
    caredCustomers: 'Phụ huynh/học viên đã chăm sóc',
    calls: 'Cuộc gọi',
    messages: 'Tin nhắn',
    responses: 'Phụ huynh phản hồi',
    noResponses: 'Phụ huynh chưa phản hồi',
    followUps: 'Trường hợp cần follow-up',
    complaints: 'Phản ánh/khiếu nại',
    resolvedIssues: 'Vấn đề đã xử lý',
    unresolvedIssues: 'Vấn đề chưa xử lý',
    absentStudents: 'Học viên nghỉ/báo nghỉ',
    studentsNeedSupport: 'Học viên cần hỗ trợ',
  },
};

/** Chưa thực hiện / Đang thực hiện / Hoàn thành / Chuyển ca. */
export const SHIFT_REPORT_TASK_STATUSES = [
  'todo',
  'doing',
  'done',
  'transferred',
] as const;
export type ShiftReportTaskStatus = (typeof SHIFT_REPORT_TASK_STATUSES)[number];

/** '' = chưa tự đánh giá; Hoàn thành tốt / Hoàn thành / Hoàn thành một phần / Chưa hoàn thành. */
export const SHIFT_REPORT_SELF_REVIEW_LEVELS = [
  '',
  'excellent',
  'done',
  'partial',
  'not_done',
] as const;
export type ShiftReportSelfReviewLevel =
  (typeof SHIFT_REPORT_SELF_REVIEW_LEVELS)[number];

export const SHIFT_REPORT_MAX_TASKS = 30;
export const SHIFT_REPORT_MAX_FOLLOW_UPS = 20;
export const SHIFT_REPORT_TEXT_MAX = 1000;
export const SHIFT_REPORT_LONG_TEXT_MAX = 2000;

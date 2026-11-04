export const SHIFT_REPORT_PERMISSIONS = [
  { code: 'shiftReport.read', name: 'Xem báo cáo cuối ca' },
  { code: 'shiftReport.create', name: 'Tạo báo cáo cuối ca' },
  { code: 'shiftReport.update', name: 'Sửa bản nháp báo cáo cuối ca' },
  { code: 'shiftReport.submit', name: 'Gửi báo cáo cuối ca' },
  { code: 'shiftReport.review', name: 'Duyệt báo cáo cuối ca' },
  {
    code: 'shiftReport.readDepartment',
    name: 'Xem báo cáo cuối ca của bộ phận',
  },
  { code: 'shiftReport.readBranch', name: 'Xem báo cáo cuối ca của chi nhánh' },
  { code: 'shiftReportTemplate.read', name: 'Xem mẫu báo cáo cuối ca' },
  { code: 'shiftReportTemplate.manage', name: 'Quản lý mẫu báo cáo cuối ca' },
];

export const SHIFT_REPORT_PERMISSION_GROUPS = [
  { key: 'shiftReport', label: 'Báo cáo cuối ca' },
  { key: 'shiftReportTemplate', label: 'Mẫu báo cáo cuối ca' },
];

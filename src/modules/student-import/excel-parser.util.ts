import * as XLSX from 'xlsx';

export interface RawStudentRow {
  rowNumber: number;
  sheetName: string;
  // Identifiers
  stt?: number | null;
  studentCode?: string | null;
  studentName?: string | null;
  email?: string | null;
  birthDate?: string | null;
  birthDateEstimated?: boolean;
  fatherPhone?: string | null;
  motherPhone?: string | null;
  enrolledAt?: string | null;
  endedAt?: string | null;
  courseLevel?: number | string | null;
  classCode?: string | null;
  classStartDate?: string | null;
  schedule?: string | null;
  tuitionFee?: number;
  paidAmount?: number | null;
  remainingAmount?: number | null;
  paymentDate?: string | null;
  externalReference?: string | null;
  salesName?: string | null;
}

export interface ParsedSheet {
  sheetName: string;
  rows: RawStudentRow[];
}

// Map tiêu đề tiếng Việt (không phân biệt hoa/thường) sang key chuẩn.
const HEADER_MAP: Record<string, keyof RawStudentRow> = {
  stt: 'stt',
  'mã học viên': 'studentCode',
  'ma hoc vien': 'studentCode',
  'tên học viên': 'studentName',
  'ten hoc vien': 'studentName',
  email: 'email',
  'email học viên': 'email',
  'email hoc vien': 'email',
  'năm sinh': 'birthDate',
  'nam sinh': 'birthDate',
  'sđt ba': 'fatherPhone',
  'sdt ba': 'fatherPhone',
  'sđt bố': 'fatherPhone',
  'sdt bo': 'fatherPhone',
  'sđt mẹ': 'motherPhone',
  'sdt me': 'motherPhone',
  'ngày nhập học': 'enrolledAt',
  'ngay nhap hoc': 'enrolledAt',
  'ngày kết thúc': 'endedAt',
  'ngay ket thuc': 'endedAt',
  'khóa học': 'courseLevel',
  'khoa hoc': 'courseLevel',
  'lớp': 'classCode',
  'lop': 'classCode',
  'lớp bắt đầu': 'classStartDate',
  'lop bat dau': 'classStartDate',
  'ca học': 'schedule',
  'ca hoc': 'schedule',
  'tổng học phí': 'tuitionFee',
  'tong hoc phi': 'tuitionFee',
  'đã đóng': 'paidAmount',
  'da dong': 'paidAmount',
  'còn thiếu': 'remainingAmount',
  'con thieu': 'remainingAmount',
  'ngày đóng học phí': 'paymentDate',
  'ngay dong hoc phi': 'paymentDate',
  'người ck': 'externalReference',
  'nguoi ck': 'externalReference',
  sales: 'salesName',
};

function normalizeHeader(header: unknown): string {
  return String(header ?? '')
    .trim()
    .toLowerCase();
}

function resolveHeader(header: unknown): keyof RawStudentRow | null {
  const normalized = normalizeHeader(header);
  if (!normalized) return null;
  return HEADER_MAP[normalized] ?? null;
}

/** Convert Excel date / year / string to YYYY-MM-DD (date only). */
export function excelDateToJSDate(
  value: unknown,
): { date: string; estimated: boolean } | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const yyyy = value.getFullYear();
    const mm = String(value.getMonth() + 1).padStart(2, '0');
    const dd = String(value.getDate()).padStart(2, '0');
    return { date: `${yyyy}-${mm}-${dd}`, estimated: false };
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    if (value < 3000) {
      const year = Math.trunc(value);
      return { date: `${year}-01-01`, estimated: true };
    }
    // Excel serial date -> JS Date
    const ms = Math.round((value - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return { date: `${yyyy}-${mm}-${dd}`, estimated: false };
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    // Pure year (4 digits)
    if (/^\d{4}$/.test(trimmed)) {
      return { date: `${trimmed}-01-01`, estimated: true };
    }
    const parsed = Date.parse(trimmed);
    if (Number.isNaN(parsed)) return null;
    const d = new Date(parsed);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return { date: `${yyyy}-${mm}-${dd}`, estimated: false };
  }
  return null;
}

/** Strip dấu phẩy, chấm, khoảng trắng rồi parse sang integer. Returns null nếu rỗng/invalid. */
export function parseAmount(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    return Math.trunc(value);
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/[,\s.]/g, '').trim();
    if (!cleaned) return null;
    const num = Number(cleaned);
    if (!Number.isFinite(num)) return null;
    return Math.trunc(num);
  }
  return null;
}

function toCellString(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  // xlsx với cellDates: true có thể trả "Invalid Date" object cho cell rỗng trong cột date
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return null;
  }
  return String(value).trim() || null;
}

function toCellNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : null;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num)) return null;
    return num;
  }
  return null;
}

function isRowEmpty(row: unknown[]): boolean {
  if (!row || row.length === 0) return true;
  return row.every(
    (cell) => cell === null || cell === undefined || cell === '',
  );
}

function isRowComplete(row: unknown[]): boolean {
  // Cần ít nhất studentCode hoặc studentName để là "data row"
  if (!row) return false;
  const code = toCellString(row[1]);
  const name = toCellString(row[2]);
  return Boolean(code || name);
}

/**
 * Parse file Excel (.xlsx) thành danh sách rows đã chuẩn hoá.
 * - Bỏ row 0 (thường là tổng tiền)
 * - Row 1 là header
 * - Row 2+ là data
 * - Bỏ row trống hoặc row chỉ có STT/mã (placeholder)
 */
export function parseExcel(buffer: Buffer): ParsedSheet[] {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const sheets: ParsedSheet[] = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      raw: true,
      defval: null,
    });

    if (!rows || rows.length < 2) continue;

    // Header ở row index 1 (sau row tổng ở row 0)
    const headerRow = rows[1] ?? [];
    const headerKeys: (keyof RawStudentRow | null)[] = headerRow.map(
      resolveHeader,
    );

    const dataRows: RawStudentRow[] = [];
    for (let i = 2; i < rows.length; i++) {
      const raw = rows[i];
      if (!raw || isRowEmpty(raw) || !isRowComplete(raw)) continue;

      const row: RawStudentRow = {
        rowNumber: i - 1, // 1-based, sau khi bỏ header (header = row 1 trong file)
        sheetName,
      };

      for (let col = 0; col < headerKeys.length; col++) {
        const key = headerKeys[col];
        if (!key) continue;
        const value = raw[col];

        switch (key) {
          case 'stt':
            row.stt = toCellNumber(value);
            break;
          case 'studentCode':
            row.studentCode = toCellString(value);
            break;
          case 'studentName':
            row.studentName = toCellString(value);
            break;
          case 'birthDate': {
            const parsed = excelDateToJSDate(value);
            if (parsed) {
              row.birthDate = parsed.date;
              row.birthDateEstimated = parsed.estimated;
            }
            break;
          }
          case 'studentCode':
            row.studentCode = toCellString(value);
            break;
          case 'studentName':
            row.studentName = toCellString(value);
            break;
          case 'fatherPhone':
          case 'email':
          case 'motherPhone':
          case 'classCode':
          case 'schedule':
          case 'externalReference':
          case 'salesName':
            (row as unknown as Record<string, unknown>)[key] =
              toCellString(value);
            break;
          case 'enrolledAt':
          case 'endedAt':
          case 'classStartDate':
          case 'paymentDate': {
            const parsed = excelDateToJSDate(value);
            if (parsed) {
              (row as unknown as Record<string, unknown>)[key] = parsed.date;
            }
            break;
          }
          case 'courseLevel':
            if (typeof value === 'number') {
              row.courseLevel = value;
            } else {
              row.courseLevel = toCellString(value);
            }
            break;
          case 'tuitionFee':
            row.tuitionFee = parseAmount(value) ?? undefined;
            break;
          case 'paidAmount':
            row.paidAmount = parseAmount(value);
            break;
          case 'remainingAmount':
            row.remainingAmount = parseAmount(value);
            break;
          default:
            break;
        }
      }

      dataRows.push(row);
    }

    if (dataRows.length > 0) {
      sheets.push({ sheetName, rows: dataRows });
    }
  }

  return sheets;
}

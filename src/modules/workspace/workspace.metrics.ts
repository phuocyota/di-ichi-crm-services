export type Row = Record<string, unknown>;
export type Snapshot = Record<string, Row[]>;
export const num = (value: unknown) => Number(value ?? 0);
export const lower = (value: unknown) =>
  (typeof value === 'string' ? value : '').trim().toLowerCase();
export const sum = (rows: Row[], key: string) =>
  rows.reduce((n, r) => n + num(r[key]), 0);
export function group(rows: Row[], key: string, value?: string) {
  const values = new Map<string, number>();
  for (const row of rows) {
    const current = row[key];
    const name =
      typeof current === 'string' && current ? current : 'Chưa cập nhật';
    values.set(name, (values.get(name) ?? 0) + (value ? num(row[value]) : 1));
  }
  return [...values].map(([name, value]) => ({ name, value }));
}
export function metrics(data: Snapshot) {
  const students = data.student ?? [],
    staff = data.staff ?? [],
    classes = data.class ?? [];
  const transactions = (data.financeTransaction ?? []).filter(
    (t) => t.status !== 'cancelled',
  );
  const payments = (data.payment ?? []).filter(
    (p) => p.status === 'successful',
  );
  const schedules = (data.schedule ?? []).filter(
    (s) => s.status !== 'cancelled',
  );
  const byId = (rows: Row[], id: unknown) => rows.find((r) => r.id === id);
  const revenue = sum(payments, 'amount');
  const debt = sum(transactions, 'debtAmount');
  const branchRevenue = payments.map((p) => ({
    ...p,
    branch: byId(
      data.branch ?? [],
      byId(transactions, p.transactionId)?.branchId,
    )?.name,
  }));
  const monthlyRevenue = payments.map((p) => ({
    ...p,
    month: String(p.paidAt).slice(0, 7),
  }));
  const monthStudents = students.map((s) => ({
    month: new Date(String(s.createdAt)).toISOString().slice(0, 7),
  }));
  const hours = schedules.reduce(
    (n, s) =>
      n +
      Math.max(
        0,
        (new Date(String(s.endAt)).getTime() -
          new Date(String(s.startAt)).getTime()) /
          3600000,
      ),
    0,
  );
  return {
    statistics: {
      students: students.length,
      teachers: staff.filter((s) => lower(s.type) === 'teacher').length,
      classes: classes.length,
      activeStudents: students.filter((s) => s.status === 'active').length,
      candidates: students.filter((s) =>
        ['trial', 'potential'].includes(String(s.status)),
      ).length,
      revenue,
      payable: sum(transactions, 'payableAmount'),
      debt,
      scheduledHours: hours,
      payments: payments.length,
      guardians: (data.studentGuardian ?? []).length,
    },
    charts: {
      studentStatus: group(students, 'status'),
      monthlyStudents: group(monthStudents, 'month').sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
      monthlyRevenue: group(monthlyRevenue, 'month', 'amount').sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
      branchRevenue: group(branchRevenue, 'branch', 'amount'),
      paymentMethods: group(payments, 'method', 'amount'),
      classStatus: group(classes, 'status'),
    },
  };
}

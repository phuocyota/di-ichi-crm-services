const fs = require('node:fs');
const root = 'C:/Users/Admin/code/work/Di_ichi_CRM';
const stage = `${__dirname}/settings-ui`;
const files = [
  ['systemSettingsApi.js', 'src/services/systemSettingsApi.js'],
  ['SystemSettingsPage.jsx', 'src/pages/SystemSettings/SystemSettingsPage.jsx'],
  ['EmployeeModal.jsx', 'src/components/SystemSettings/EmployeeModal.jsx'],
  ['PermissionsPanel.jsx', 'src/components/SystemSettings/PermissionsPanel.jsx'],
];
const path = `${root}/src/components/SystemSettings/EmployeesPanel.jsx`;
let source = fs.readFileSync(path, 'utf8');
const marker = source.indexOf('function EmployeeModal(');
if (marker < 0) throw new Error('Employee modal source changed');
source = source.slice(0, marker) + '\nexport default EmployeesPanel\n';
const edits = [
  ["import { useMemo, useState } from 'react'", "import React, { useMemo, useState } from 'react'\nimport EmployeeModal from './EmployeeModal.jsx'"],
  ['function EmployeesPanel({ rows, keyword, onRefresh })', 'function EmployeesPanel({ rows, roles, directories, currentUserId, keyword, onRefresh, onSave, onRoles, onLock, onReset, busy })'],
  ["<IconButton label={row.accountStatus === 'Tạm khóa' ? 'Mở khóa' : 'Khóa'}>", "<IconButton label={row.lockedAt ? 'Mở khóa' : 'Khóa'} disabled={busy || !row.accountId || row.accountId === currentUserId} onClick={() => setModal({ type: 'lock', row })}>"],
  ['<IconButton label="Đặt lại mật khẩu">', '<IconButton label="Đặt lại mật khẩu" disabled={busy || !row.accountId} onClick={() => setModal({ type: \'password\', row })}>'],
  ['<IconButton label="Gán vai trò" onClick=', '<IconButton label="Gán vai trò" disabled={busy || !row.accountId} onClick='],
  ['<EmployeeModal modal={modal} roles={options.roles} onClose={() => setModal(null)} />', '<EmployeeModal key={`${modal.type}-${modal.row?.id || \'new\'}`} modal={modal} roles={roles} directories={directories} currentUserId={currentUserId} onSave={onSave} onRoles={onRoles} onLock={onLock} onReset={onReset} onClose={() => setModal(null)} />'],
  ['function IconButton({ label, children, onClick })', 'function IconButton({ label, children, onClick, disabled })'],
  ['title={label} aria-label={label} className=', 'title={label} aria-label={label} disabled={disabled} className='],
  ['<tbody className="divide-y divide-slate-200">', '<tbody className="divide-y divide-slate-200">\n{!pagedRows.length && <tr><td colSpan={10} className="px-4 py-8 text-center text-slate-500">Chưa có nhân viên phù hợp.</td></tr>}'],
];
for (const [before, after] of edits) {
  if (!source.includes(before)) throw new Error(`Expected employee source changed: ${before}`);
  source = source.replace(before, after);
}
const writes = files.map(([from, to]) => [`${root}/${to}`, fs.readFileSync(`${stage}/${from}`, 'utf8')]);
writes.push([path, source]);
for (const [file, content] of writes) fs.writeFileSync(file, content, 'utf8');
console.log('Connected System Settings page, employee/account actions and permissions editor to real API.');

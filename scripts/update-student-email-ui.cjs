// Apply the matching email requirement to the CRM student creation form.
const fs = require('node:fs');
const root = 'C:/Users/Admin/code/work/Di_ichi_CRM';
const modalPath = `${root}/src/components/Students/StudentModal.jsx`;
const workflowPath = `${root}/src/services/studentWorkflow.js`;
const replacements = [
  [modalPath, [
    ["textField('email', 'Email', 'email')", "textField('email', 'Email đăng nhập', 'email', true)"],
    ["Nhập thông tin học viên mới.", "Nhập thông tin học viên mới. Tài khoản học sinh được tạo kèm với email này, mật khẩu ban đầu: 123456."],
  ]],
  [workflowPath, [
    ["if (!values.name?.trim()) throw new Error('Vui lòng nhập họ tên')", "if (!values.name?.trim()) throw new Error('Vui lòng nhập họ tên')\n  const email = values.email?.trim().toLowerCase()\n  if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) throw new Error('Vui lòng nhập email đăng nhập hợp lệ')"],
    ["email: values.email?.trim() || null,", "email,"],
  ]],
];
const writes = replacements.map(([file, changes]) => {
  let source = fs.readFileSync(file, 'utf8');
  for (const [before, after] of changes) {
    if (!source.includes(before)) throw new Error(`Expected source changed: ${file}`);
    source = source.replace(before, after);
  }
  return [file, source];
});
for (const [file, source] of writes) fs.writeFileSync(file, source, 'utf8');
console.log('Updated CRM email input, validation and student create payload.');

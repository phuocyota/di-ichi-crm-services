const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const roots = ['Di_ichi_CRM', 'Di-Ichi-Teacher', 'Di-Ichi-Student-LMS'];
const base = 'C:/Users/Admin/code/work';
for (const name of roots) {
  const root = path.join(base,name), files = new Set(), imports = [];
  const resolve = (source, specifier) => {
    if (!specifier.startsWith('.')) return;
    const target = path.resolve(path.dirname(source),specifier);
    return [target, ...['.jsx','.js','.tsx','.ts','/index.jsx','/index.js'].map(ext => target+ext)].find(file => fs.existsSync(file) && fs.statSync(file).isFile());
  };
  const visit = file => {
    if (!file || files.has(file)) return;
    files.add(file);
    const text = fs.readFileSync(file,'utf8');
    const ast = ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,file.endsWith('jsx') ? ts.ScriptKind.JSX : ts.ScriptKind.JS);
    const walk = node => {
      let specifier;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier?.text;
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) specifier = node.arguments[0].text;
      if (specifier) {
        if (specifier.includes('datas/')) imports.push({file:path.relative(root,file),source:specifier,bindings:node.importClause?.getText(ast)});
        const target = resolve(file,specifier);
        if (target && /\.[jt]sx?$/.test(target)) visit(target);
      }
      ts.forEachChild(node,walk);
    };
    walk(ast);
  };
  visit(['src/main.jsx','src/main.tsx'].map(p=>path.join(root,p)).find(p=>fs.existsSync(p)));
  console.log(JSON.stringify({source:name,reachableFiles:files.size,dataImports:imports},null,2));
  const allowed = name === 'Di_ichi_CRM' ? ['../datas/navigation.js','../../datas/students.js'] : [];
  const unexpected = imports.filter(item => !allowed.includes(item.source));
  if (unexpected.length) { console.error('Unexpected runtime fixture import:',unexpected);process.exitCode=1; }
}

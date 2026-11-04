import { resolve } from 'node:path';
import ts from 'typescript';

it('requires every production service class to inherit BaseService', () => {
  const files = ts.sys.readDirectory(
    resolve(__dirname, '../..'),
    ['.ts'],
    ['**/*.spec.ts'],
  );
  let services = 0;
  for (const file of files) {
    const source = ts.createSourceFile(
      file,
      ts.sys.readFile(file)!,
      ts.ScriptTarget.Latest,
      true,
    );
    for (const statement of source.statements) {
      if (
        !ts.isClassDeclaration(statement) ||
        !statement.name ||
        statement.name.text === 'BaseService'
      )
        continue;
      if (
        !file.endsWith('.service.ts') &&
        !statement.name.text.endsWith('Service')
      )
        continue;
      services++;
      const base = statement.heritageClauses
        ?.find((c) => c.token === ts.SyntaxKind.ExtendsKeyword)
        ?.types[0]?.expression.getText(source);
      expect({ file, base }).toEqual({ file, base: 'BaseService' });
    }
  }
  expect(services).toBeGreaterThan(0);
});

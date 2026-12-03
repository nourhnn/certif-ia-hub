import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve, relative, dirname } from 'node:path';
import ts from 'typescript';

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'src'], { encoding: 'utf8' })
  .trim().split('\n').filter((file) => /\.(?:ts|js)$/.test(file)).sort();
const known = new Set(files);
const graph = new Map();
const globals = new Map();
const identifiers = new Map();

function names(node) {
  if (ts.isIdentifier(node)) return [node.text];
  if (ts.isObjectBindingPattern(node) || ts.isArrayBindingPattern(node)) {
    return node.elements.flatMap((element) => ts.isBindingElement(element) ? names(element.name) : []);
  }
  return [];
}

for (const file of files) {
  const script = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  if (file.endsWith('.ts')) {
    const edges = script.statements.flatMap((statement) => {
      if ((!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) ||
          !statement.moduleSpecifier || !ts.isStringLiteral(statement.moduleSpecifier)) return [];
      const target = statement.moduleSpecifier.text;
      if (!target.startsWith('.')) return [];
      const path = relative(process.cwd(), resolve(dirname(file), target));
      const match = [path, path + '.ts', path + '/index.ts'].find((candidate) => known.has(candidate));
      return match ? [match] : [];
    });
    graph.set(file, edges);
  } else {
    const declared = script.statements.flatMap((statement) => {
      if (ts.isFunctionDeclaration(statement) && statement.name) return [statement.name.text];
      if (ts.isVariableStatement(statement)) return statement.declarationList.declarations.flatMap((declaration) => names(declaration.name));
      return [];
    });
    for (const name of declared) {
      if (!globals.has(name)) globals.set(name, []);
      globals.get(name).push(file);
    }
    identifiers.set(file, new Set(script.text.match(/[$A-Za-z_][$\w]*/g) || []));
  }
}

const visited = new Set();
const active = new Set();
const cycles = [];
function visit(file, stack = []) {
  if (active.has(file)) {
    cycles.push([...stack.slice(stack.indexOf(file)), file]);
    return;
  }
  if (visited.has(file)) return;
  visited.add(file);
  active.add(file);
  for (const edge of graph.get(file) || []) visit(edge, [...stack, file]);
  active.delete(file);
}
for (const file of graph.keys()) visit(file);

const classicGlobals = [...globals.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, owners]) => ({
  name,
  owners,
  references: [...identifiers.keys()].filter((file) => !owners.includes(file) && identifiers.get(file).has(name)),
}));
console.log(JSON.stringify({ moduleImports: Object.fromEntries(graph), cycles, classicGlobals }, null, 2));

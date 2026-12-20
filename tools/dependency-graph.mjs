import ts from 'typescript';

/** Erased type imports do not create runtime initialization cycles. */
export function runtimeImports(source, filename = 'module.ts') {
  const result = [];
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
  function visit(node) {
    let target;
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const bindings = clause?.namedBindings;
      const erased =
        clause?.isTypeOnly ||
        (clause &&
          !clause.name &&
          bindings &&
          ts.isNamedImports(bindings) &&
          bindings.elements.length > 0 &&
          bindings.elements.every((element) => element.isTypeOnly));
      if (!erased) target = node.moduleSpecifier;
    } else if (ts.isExportDeclaration(node)) {
      const erased =
        node.isTypeOnly ||
        (node.exportClause &&
          ts.isNamedExports(node.exportClause) &&
          node.exportClause.elements.length > 0 &&
          node.exportClause.elements.every((element) => element.isTypeOnly));
      if (!erased) target = node.moduleSpecifier;
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText(file) === 'require')
    )
      target = node.arguments[0];
    if (target && ts.isStringLiteralLike(target)) result.push(target.text);
    ts.forEachChild(node, visit);
  }
  visit(file);
  return result;
}

/** Strongly connected components, including self imports; iterative to bound stack usage. */
export function dependencyCycles(graph) {
  const visited = new Set(),
    order = [],
    reverse = new Map();
  for (const [node, edges] of graph) {
    if (!reverse.has(node)) reverse.set(node, []);
    for (const edge of edges) {
      if (!reverse.has(edge)) reverse.set(edge, []);
      reverse.get(edge).push(node);
    }
  }
  for (const root of graph.keys()) {
    const stack = [[root, false]];
    while (stack.length) {
      const [node, finished] = stack.pop();
      if (finished) {
        order.push(node);
        continue;
      }
      if (visited.has(node)) continue;
      visited.add(node);
      stack.push([node, true]);
      for (const edge of graph.get(node) ?? []) if (!visited.has(edge)) stack.push([edge, false]);
    }
  }
  visited.clear();
  const cycles = [];
  for (const root of order.reverse()) {
    if (visited.has(root)) continue;
    const component = [],
      stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (visited.has(node)) continue;
      visited.add(node);
      component.push(node);
      for (const edge of reverse.get(node) ?? []) if (!visited.has(edge)) stack.push(edge);
    }
    if (component.length > 1 || graph.get(root)?.includes(root)) cycles.push(component.sort());
  }
  return cycles;
}

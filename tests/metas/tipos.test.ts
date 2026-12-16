// Prova da linha "Tipos" do CONSTRAINTS.md na configuração: o tsconfig do projeto,
// resolvido pelo próprio TypeScript, fica em modo estrito e não desliga nenhuma
// opção da família strict.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const TSC = resolve('node_modules/typescript/bin/tsc');

// As opções que o strict liga (https://www.typescriptlang.org/tsconfig/#strict).
const FAMILIA_STRICT = [
  'alwaysStrict',
  'noImplicitAny',
  'noImplicitThis',
  'strictBindCallApply',
  'strictBuiltinIteratorReturn',
  'strictFunctionTypes',
  'strictNullChecks',
  'strictPropertyInitialization',
  'useUnknownInCatchVariables',
];

function configResolvida(): { compilerOptions: Record<string, unknown> } {
  const saida = execFileSync(process.execPath, [TSC, '--showConfig', '-p', 'tsconfig.json'], {
    encoding: 'utf8',
  });
  return JSON.parse(saida) as { compilerOptions: Record<string, unknown> };
}

describe('tsconfig do projeto', () => {
  it('liga o modo estrito', () => {
    expect(configResolvida().compilerOptions.strict).toBe(true);
  });

  it.each(FAMILIA_STRICT)('não desliga o %s', (opcao) => {
    expect(configResolvida().compilerOptions[opcao]).not.toBe(false);
  });
});

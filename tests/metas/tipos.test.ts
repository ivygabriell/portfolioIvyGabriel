// Prova da linha "Tipos" do CONSTRAINTS.md na configuração: o tsconfig do projeto,
// resolvido pelo próprio TypeScript, fica em modo estrito e não desliga
// noImplicitAny nem strictNullChecks.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const TSC = resolve('node_modules/typescript/bin/tsc');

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

  it('não desliga o noImplicitAny', () => {
    expect(configResolvida().compilerOptions.noImplicitAny).not.toBe(false);
  });

  it('não desliga o strictNullChecks', () => {
    expect(configResolvida().compilerOptions.strictNullChecks).not.toBe(false);
  });
});

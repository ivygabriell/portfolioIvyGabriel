// Prova da linha "Tipos" do CONSTRAINTS.md: o tsconfig do projeto é um só, sem
// references, estrito, e cobre src/, conteudo/, scripts/ e tests/. Os casos de
// comportamento rodam o tsc com o tsconfig do projeto numa pasta temporária.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const TSC = resolve('node_modules/typescript/bin/tsc');
const pastas: string[] = [];
// O tsc leva cerca de 1 s sozinho; com a suíte em paralelo, os 10 s padrão de um gancho já
// estouraram uma vez (issue #82). O tempo fica explícito e com folga.
const TEMPO_DO_TSC = 60_000;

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

function tsc(raiz: string, ...args: string[]): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [TSC, ...args], { cwd: raiz, encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

function projeto(arquivos: Record<string, string>): string {
  const raiz = mkdtempSync(join(tmpdir(), 'tipos-'));
  pastas.push(raiz);
  copyFileSync(resolve('tsconfig.json'), join(raiz, 'tsconfig.json'));
  symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
  return raiz;
}

function remover(): void {
  for (const pasta of pastas.splice(0)) rmSync(pasta, { recursive: true, force: true });
}

describe('tsconfig do projeto', () => {
  let config: { compilerOptions: Record<string, unknown>; references?: unknown };

  beforeAll(() => {
    config = JSON.parse(tsc('.', '--showConfig').saida) as typeof config;
  }, TEMPO_DO_TSC);

  it('liga o modo estrito', () => {
    expect(config.compilerOptions.strict).toBe(true);
  });

  it('confere o acesso por índice', () => {
    expect(config.compilerOptions.noUncheckedIndexedAccess).toBe(true);
  });

  it('não usa references, que fariam o tsc --noEmit passar sem conferir nada', () => {
    expect(config.references).toBeUndefined();
  });

  it.each(FAMILIA_STRICT)('não desliga o %s', (opcao) => {
    expect(config.compilerOptions[opcao]).not.toBe(false);
  });
});

describe('tsc --noEmit em cada pasta', () => {
  let saida: string;

  beforeAll(() => {
    const raiz = projeto({
      'src/Caso.tsx': 'export const A = () => <p tabIndex="x">oi</p>;\n',
      'conteudo/caso.ts': "export const total: number = 'dez';\n",
      'scripts/caso.mjs': 'export function dobro(n) {\n  return n * 2;\n}\n',
      'scripts/caso.ts': "export const total: number = 'dez';\n",
      'tests/caso.test.ts': "export const total: number = 'dez';\n",
    });
    saida = tsc(raiz, '--noEmit').saida;
    remover();
  }, TEMPO_DO_TSC);

  it.each([
    'src/Caso.tsx',
    'conteudo/caso.ts',
    'scripts/caso.mjs',
    'scripts/caso.ts',
    'tests/caso.test.ts',
  ])('acusa o erro de tipo em %s', (arquivo) => {
    expect(saida).toContain(`${arquivo}(1,`);
  });
});

describe('tsc --noEmit', () => {
  afterEach(remover);

  it('passa com as quatro pastas limpas', () => {
    const raiz = projeto({
      'src/Caso.tsx': 'export const A = () => <p>oi</p>;\n',
      'conteudo/caso.ts': 'export const total: number = 10;\n',
      'scripts/caso.mjs': 'export const total = 10;\n',
      'tests/caso.test.ts': 'export const total: number = 10;\n',
    });

    const r = tsc(raiz, '--noEmit');

    expect(r.codigo, r.saida).toBe(0);
  });

  it('acusa o item de uma lista usado sem conferir se existe', () => {
    const raiz = projeto({
      'src/caso.ts': 'const lista: number[] = [];\nexport const primeiro: number = lista[0];\n',
    });

    const r = tsc(raiz, '--noEmit');

    expect(r.codigo, r.saida).not.toBe(0);
    expect(r.saida).toContain('src/caso.ts(2,');
  });

  it('falha quando não há arquivo para conferir', () => {
    const r = tsc(projeto({}), '--noEmit');

    expect(r.codigo, r.saida).not.toBe(0);
    expect(r.saida).toContain('TS18003');
  });
});

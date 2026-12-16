// Prova de que o lint e o formato usam só a configuração da raiz (CONSTRAINTS.md,
// piso): um eslint.config.mjs numa subpasta não desliga o lint, e um
// prettier.config.mjs numa subpasta não é carregado nem executado. Roda os scripts
// do package.json numa cópia do projeto, com o node_modules dele.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const DA_RAIZ = [
  'package.json',
  '.npmrc',
  'tsconfig.json',
  'eslint.config.mjs',
  '.prettierrc.json',
  '.prettierignore',
];
const pastas: string[] = [];

function copiaDoProjeto(arquivos: Record<string, string>): string {
  const raiz = mkdtempSync(join(tmpdir(), 'aninhada-'));
  pastas.push(raiz);
  for (const arquivo of DA_RAIZ) copyFileSync(resolve(arquivo), join(raiz, arquivo));
  symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
  return raiz;
}

function npmRun(raiz: string, script: string): { codigo: number | null; saida: string } {
  const r = spawnSync('npm', ['run', '-s', script], { cwd: raiz, encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const pasta of pastas.splice(0)) rmSync(pasta, { recursive: true, force: true });
});

describe('configuração aninhada', () => {
  it('o check:lint não deixa um eslint.config.mjs em src/ ignorar os arquivos', () => {
    const raiz = copiaDoProjeto({
      'src/eslint.config.mjs': "export default [{ ignores: ['**/*'] }];\n",
      'src/a.ts': 'export const a: any = 1;\n',
    });

    const r = npmRun(raiz, 'check:lint');

    expect(r.codigo, r.saida).not.toBe(0);
    expect(r.saida).toContain('no-explicit-any');
  });

  it('o check:lint falha só com avisos, pelo --max-warnings 0', () => {
    const raiz = copiaDoProjeto({
      'src/a.ts': '/* eslint-disable no-empty */\nexport const a = 1;\n',
    });

    const r = npmRun(raiz, 'check:lint');

    expect(r.saida).toContain('(0 errors, 1 warning)');
    expect(r.codigo, r.saida).not.toBe(0);
  });

  it('o check:formato não carrega um prettier.config.mjs em src/', () => {
    const raiz = copiaDoProjeto({
      'src/prettier.config.mjs':
        "import { writeFileSync } from 'node:fs';\n\nwriteFileSync(new URL('./executado.txt', import.meta.url), 'sim');\n\nexport default { semi: false };\n",
      'src/b.ts': 'export const b = 1;\n',
    });

    const r = npmRun(raiz, 'check:formato');

    expect(existsSync(join(raiz, 'src/executado.txt')), r.saida).toBe(false);
    expect(r.codigo, r.saida).toBe(0);
  });
});

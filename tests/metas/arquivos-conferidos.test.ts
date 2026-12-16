// Prova de que o TypeScript, o ESLint e o Prettier conferem todo o código
// (CONSTRAINTS.md, "Tipos" e "Lint e formato"): cada arquivo de código do Git em src/,
// conteudo/, scripts/ e tests/ está na lista do tsc, e o lint e o formato não ignoram
// nenhum. Sem isto, um exclude ou um ignores novo faria a meta passar sem medir.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { ESLint } from 'eslint';
import { getFileInfo } from 'prettier';
import { describe, expect, it } from 'vitest';

const PASTAS = ['src', 'conteudo', 'scripts', 'tests'];
const CODIGO = /\.[cm]?[jt]sx?$/;

function rodar(comando: string, ...args: string[]): string {
  const r = spawnSync(comando, args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${comando} ${args.join(' ')}: ${r.stdout}${r.stderr}`);
  return r.stdout;
}

const arquivos = rodar('git', 'ls-files', '-z', '--', ...PASTAS)
  .split('\0')
  .filter((arquivo) => CODIGO.test(arquivo));

describe('arquivos conferidos', () => {
  it('controle: a lista do Git traz código de src/, scripts/ e tests/', () => {
    for (const pasta of ['src/', 'scripts/', 'tests/'])
      expect(arquivos.some((arquivo) => arquivo.startsWith(pasta))).toBe(true);
  });

  it('o tsc confere todos', () => {
    const raiz = realpathSync('.');
    const saida = rodar(
      process.execPath,
      resolve('node_modules/typescript/bin/tsc'),
      '--noEmit',
      '--listFilesOnly',
    );
    const conferidos = new Set(saida.split('\n').map((arquivo) => relative(raiz, arquivo)));

    expect(arquivos.filter((arquivo) => !conferidos.has(arquivo))).toEqual([]);
  });

  it('o ESLint não ignora nenhum', async () => {
    const eslint = new ESLint({ cwd: process.cwd() });
    const ignorados = [];
    for (const arquivo of arquivos) {
      const semConfiguracao = !(await eslint.calculateConfigForFile(arquivo));
      if (semConfiguracao || (await eslint.isPathIgnored(arquivo))) ignorados.push(arquivo);
    }

    expect(ignorados).toEqual([]);
  });

  it('o Prettier não ignora nenhum', async () => {
    const ignorados = [];
    for (const arquivo of arquivos) {
      const info = await getFileInfo(arquivo, { ignorePath: ['.gitignore', '.prettierignore'] });
      if (info.ignored || !info.inferredParser) ignorados.push(arquivo);
    }

    expect(ignorados).toEqual([]);
  });
});

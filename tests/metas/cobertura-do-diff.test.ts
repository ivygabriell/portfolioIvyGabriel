// Prova da linha "Cobertura" do CONSTRAINTS.md: pelo menos 80% das linhas novas
// mensuráveis de src/. Cada caso monta um repositório Git temporário com
// um lcov escrito à mão e roda o script como o check:tarefa e o CI rodam.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EMAIL_DO_GIT_DE_TESTE } from '../fixtures/contato';

const SCRIPT = resolve('scripts/cobertura-do-diff.mjs');
const repositorios: string[] = [];

function git(raiz: string, ...args: string[]): void {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
}

function escrever(raiz: string, arquivo: string, conteudo: string): void {
  mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
  writeFileSync(join(raiz, arquivo), conteudo);
}

// Repositório com src/base.ts na branch "base" e uma branch de trabalho por cima.
function novoRepositorio(): string {
  const raiz = mkdtempSync(join(tmpdir(), 'cobertura-'));
  repositorios.push(raiz);
  git(raiz, 'init', '-q', '-b', 'base');
  git(raiz, 'config', 'user.name', 'Teste');
  git(raiz, 'config', 'user.email', EMAIL_DO_GIT_DE_TESTE);
  escrever(raiz, 'src/base.ts', 'export const a = 1;\nexport const b = 2;\n');
  git(raiz, 'add', '-A');
  git(raiz, 'commit', '-qm', 'base');
  git(raiz, 'switch', '-qc', 'trabalho');
  return raiz;
}

function commitar(raiz: string): void {
  git(raiz, 'add', '-A');
  git(raiz, 'commit', '-qm', 'mudança');
}

// Um registro lcov por arquivo: [linha, execuções].
function lcov(raiz: string, arquivos: Record<string, Array<[number, number]>>): void {
  const blocos = Object.entries(arquivos).map(([arquivo, linhas]) =>
    [
      `SF:${join(raiz, arquivo)}`,
      ...linhas.map(([linha, vezes]) => `DA:${linha},${vezes}`),
      'end_of_record',
    ].join('\n'),
  );
  escrever(raiz, 'coverage/lcov.info', `TN:\n${blocos.join('\n')}\n`);
}

// O lcov como o Vitest escreve: SF relativo à raiz do projeto.
function lcovRelativo(raiz: string, arquivo: string, linhas: Array<[number, number]>): void {
  const registro = [
    `SF:${arquivo}`,
    ...linhas.map(([linha, vezes]) => `DA:${linha},${vezes}`),
    'end_of_record',
  ];
  escrever(raiz, 'coverage/lcov.info', `TN:\n${registro.join('\n')}\n`);
}

function rodar(raiz: string, ...args: string[]): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT, '--base', 'base', ...args], {
    cwd: raiz,
    encoding: 'utf8',
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

const CINCO_LINHAS =
  'export function f(n: number): number {\n  const a = n + 1;\n  const b = a * 2;\n  const c = b - 3;\n  return c;\n}\n';

afterEach(() => {
  for (const raiz of repositorios.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('cobertura do diff', () => {
  it('passa com exatamente 80% das linhas novas cobertas', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/novo.ts', CINCO_LINHAS);
    commitar(raiz);
    lcov(raiz, {
      'src/novo.ts': [
        [1, 1],
        [2, 1],
        [3, 1],
        [4, 1],
        [5, 0],
      ],
    });

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('4 de 5');
  });

  it('falha abaixo de 80% e lista as linhas sem cobertura', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/novo.ts', CINCO_LINHAS);
    commitar(raiz);
    lcov(raiz, {
      'src/novo.ts': [
        [1, 1],
        [2, 1],
        [3, 1],
        [4, 0],
        [5, 0],
      ],
    });

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/novo.ts: 4, 5');
  });

  it('conta só as linhas novas, não as antigas sem cobertura', () => {
    const raiz = novoRepositorio();
    escrever(
      raiz,
      'src/base.ts',
      'export const a = 1;\nexport const b = 2;\nexport const c = 3;\n',
    );
    commitar(raiz);
    lcov(raiz, {
      'src/base.ts': [
        [1, 0],
        [2, 0],
        [3, 1],
      ],
    });

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 de 1');
  });

  it('passa com o motivo escrito quando o diff não tem linha mensurável nova', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'README.md', 'texto\n');
    commitar(raiz);
    lcov(raiz, {
      'src/base.ts': [
        [1, 0],
        [2, 0],
      ],
    });

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('nenhuma linha mensurável nova');
  });

  it('conta um arquivo novo ainda fora do Git', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/novo.ts', CINCO_LINHAS);
    lcov(raiz, {
      'src/novo.ts': [
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
        [5, 0],
      ],
    });

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('0 de 5');
  });

  it('ignora um arquivo do diff fora de src/', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'scripts/x.ts', CINCO_LINHAS);
    commitar(raiz);
    lcov(raiz, {});

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
  });

  it('conta como zero linhas um arquivo só de tipos que falta no lcov', () => {
    const raiz = novoRepositorio();
    escrever(
      raiz,
      'src/tipos.ts',
      'export type Idioma = "pt" | "en";\nexport interface X {\n  a: number;\n}\n',
    );
    commitar(raiz);
    lcov(raiz, {});

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('nenhuma linha mensurável nova');
  });

  it.each(['src/secoes/Topo.test.tsx', 'src/conteudo/ordem.test.ts', 'src/ambiente.d.ts'])(
    'não conta as linhas de %s',
    (arquivo) => {
      const raiz = novoRepositorio();
      escrever(raiz, arquivo, CINCO_LINHAS);
      escrever(raiz, 'src/novo.ts', 'export const a = 1;\n');
      commitar(raiz);
      lcov(raiz, { 'src/novo.ts': [[1, 1]] });

      const r = rodar(raiz);

      expect(r.codigo, r.saida).toBe(0);
      expect(r.saida).toContain('1 de 1');
    },
  );

  it('conta um arquivo com "test" no nome que não é um teste', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/test.ts', CINCO_LINHAS);
    commitar(raiz);
    lcov(raiz, { 'src/test.ts': [[2, 0]] });

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/test.ts: 2');
  });

  it('conta como zero linhas um .tsx só de tipos que falta no lcov', () => {
    const raiz = novoRepositorio();
    escrever(
      raiz,
      'src/tipos.tsx',
      "import type { ReactNode } from 'react';\n\nexport interface Props {\n  filhos: ReactNode;\n}\n",
    );
    commitar(raiz);
    lcov(raiz, {});

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('nenhuma linha mensurável nova');
  });

  it('falha quando um componente .tsx do diff falta no lcov', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/Topo.tsx', 'export const Topo = () => <h1>Título</h1>;\n');
    commitar(raiz);
    lcov(raiz, {});

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('src/Topo.tsx tem linha executável nova e falta no lcov');
  });

  it('falha quando um arquivo do diff com linha executável falta no lcov', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/novo.ts', CINCO_LINHAS);
    commitar(raiz);
    lcov(raiz, {});

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('src/novo.ts tem linha executável nova e falta no lcov');
  });

  it('falha quando a base não existe', () => {
    const raiz = novoRepositorio();
    lcov(raiz, {});

    const r = rodar(raiz, '--base', 'nao-existe');

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('a base "nao-existe" não existe');
  });

  it('falha quando o lcov não existe', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/novo.ts', CINCO_LINHAS);
    commitar(raiz);

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('coverage/lcov.info" não existe');
  });
  it('lê o lcov com SF relativo, como o Vitest gera', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/novo.ts', CINCO_LINHAS);
    commitar(raiz);
    lcovRelativo(raiz, 'src/novo.ts', [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
      [5, 1],
    ]);

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('5 de 5');
  });

  it('mede um arquivo com acento no nome', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/ação.ts', CINCO_LINHAS);
    commitar(raiz);
    lcovRelativo(raiz, 'src/ação.ts', [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
      [5, 1],
    ]);

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('5 de 5');
  });

  it.each([
    'src/novo.js',
    'src/novo.mjs',
    'src/novo.cjs',
    'src/novo.jsx',
    'src/novo.tsx',
    'src/novo.mts',
    'src/novo.cts',
  ])('conta as linhas novas de %s', (arquivo) => {
    const raiz = novoRepositorio();
    escrever(raiz, arquivo, 'export const a = 1;\nexport const b = 2;\n');
    commitar(raiz);
    lcovRelativo(raiz, arquivo, [
      [1, 0],
      [2, 0],
    ]);

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('0 de 2');
  });

  it('compara com o ponto em que a branch nasceu, não com a base de agora', () => {
    const raiz = novoRepositorio();
    git(raiz, 'switch', '-q', 'base');
    escrever(raiz, 'src/velho.ts', CINCO_LINHAS);
    commitar(raiz);
    git(raiz, 'switch', '-qC', 'trabalho');
    git(raiz, 'switch', '-q', 'base');
    git(raiz, 'rm', '-q', 'src/velho.ts');
    git(raiz, 'commit', '-qm', 'a base apaga o arquivo depois de a branch nascer');
    git(raiz, 'switch', '-q', 'trabalho');
    escrever(raiz, 'src/novo.ts', 'export const a = 1;\n');
    commitar(raiz);
    lcov(raiz, {
      'src/velho.ts': [
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
        [5, 0],
      ],
      'src/novo.ts': [[1, 1]],
    });

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 de 1');
  });
  it('falha com 79 de 100 linhas novas cobertas, logo abaixo do mínimo', () => {
    const raiz = novoRepositorio();
    const linhas = Array.from({ length: 100 }, (_, i) => `export const v${i} = ${i};`);
    escrever(raiz, 'src/cem.ts', `${linhas.join('\n')}\n`);
    commitar(raiz);
    lcovRelativo(
      raiz,
      'src/cem.ts',
      linhas.map((_, i): [number, number] => [i + 1, i < 79 ? 1 : 0]),
    );

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('79 de 100');
  });

  it('continua medindo com um .gitattributes que marca os .ts como -diff', () => {
    const raiz = novoRepositorio();
    escrever(raiz, '.gitattributes', '*.ts -diff\n');
    escrever(raiz, 'src/novo.ts', CINCO_LINHAS);
    commitar(raiz);
    lcovRelativo(raiz, 'src/novo.ts', [
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
      [5, 0],
    ]);

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('0 de 5');
  });

  it('roda de uma cópia fora do repositório, como o CI roda', () => {
    const raiz = novoRepositorio();
    escrever(raiz, '.gitignore', 'node_modules\n');
    symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
    escrever(raiz, 'src/novo.ts', CINCO_LINHAS);
    // Só de tipos e fora do lcov: a cópia precisa achar o typescript no projeto.
    escrever(raiz, 'src/tipos.ts', 'export interface Pedido {\n  nome: string;\n}\n');
    commitar(raiz);
    lcovRelativo(raiz, 'src/novo.ts', [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
      [5, 1],
    ]);
    const copia = join(mkdtempSync(join(tmpdir(), 'verificadores-')), 'scripts');
    repositorios.push(join(copia, '..'));
    cpSync(resolve('scripts'), copia, { recursive: true });

    const r = spawnSync(
      process.execPath,
      [join(copia, 'cobertura-do-diff.mjs'), '--base', 'base'],
      {
        cwd: raiz,
        encoding: 'utf8',
      },
    );

    expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
    expect(r.stdout).toContain('5 de 5');
  });
  // Uma linha adicionada "++ /dev/null" aparece como "+++ /dev/null"; o segundo
  // trecho do mesmo arquivo continua contando.
  it('conta o segundo trecho depois de uma linha "++ /dev/null"', () => {
    const raiz = novoRepositorio();
    const linhas = Array.from({ length: 10 }, (_, i) => `export const v${i} = ${i};`);
    escrever(raiz, 'src/dez.ts', `${linhas.join('\n')}\n`);
    git(raiz, 'add', '-A');
    git(raiz, 'commit', '-qm', 'dez linhas na branch');
    git(raiz, 'branch', '-qf', 'base');
    linhas[1] = '++ /dev/null';
    linhas[7] = 'export const v7 = 70;';
    escrever(raiz, 'src/dez.ts', `${linhas.join('\n')}\n`);
    commitar(raiz);
    lcovRelativo(raiz, 'src/dez.ts', [
      [2, 1],
      [8, 0],
    ]);

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('1 de 2');
    expect(r.saida).toContain('src/dez.ts: 8');
  });

  it('mede um arquivo com espaço no nome', () => {
    const raiz = novoRepositorio();
    escrever(raiz, 'src/com espaço.ts', CINCO_LINHAS);
    commitar(raiz);
    lcovRelativo(raiz, 'src/com espaço.ts', [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
      [5, 1],
    ]);

    const r = rodar(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('5 de 5');
  });
});

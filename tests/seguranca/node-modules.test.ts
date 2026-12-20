// Prova do scripts/node-modules.mjs: a soma gravada depois do npm ci acusa qualquer mudança
// num módulo, inclusive com o mesmo tamanho, num arquivo novo ou num link trocado, e deixa
// passar só os caches da raiz do node_modules. Sem a soma gravada, falha.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve('scripts/node-modules.mjs');
const pastas: string[] = [];

function projeto(): string {
  const raiz = mkdtempSync(join(tmpdir(), 'node-modules-'));
  pastas.push(raiz);
  const arquivos: Record<string, string> = {
    'node_modules/pdfjs-dist/package.json': '{"name":"pdfjs-dist"}',
    'node_modules/pdfjs-dist/build/pdf.mjs': 'export const texto = 1;',
    'node_modules/a/node_modules/.cache/b.txt': 'dentro de um pacote',
    'node_modules/.vite/vitest/resultados.json': '{}',
    'node_modules/.cache/wrangler/x.json': '{}',
  };
  for (const [caminho, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, caminho, '..'), { recursive: true });
    writeFileSync(join(raiz, caminho), conteudo);
  }
  mkdirSync(join(raiz, 'node_modules/.bin'));
  symlinkSync('../pdfjs-dist/build/pdf.mjs', join(raiz, 'node_modules/.bin/pdf'));
  return raiz;
}

function rodar(raiz: string, args: string[] = [], soma = '') {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: raiz,
    encoding: 'utf8',
    env: { ...process.env, SOMA_DO_NODE_MODULES: soma },
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

function somaDe(raiz: string): string {
  const r = rodar(raiz);
  expect(r.codigo, r.saida).toBe(0);
  const [, soma = ''] = /^soma=([0-9a-f]{64})$/m.exec(r.saida) ?? [];
  expect(soma).not.toBe('');
  return soma;
}

afterEach(() => {
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('node-modules: o que passa', () => {
  it('o node_modules igual ao do npm ci', () => {
    const raiz = projeto();
    const r = rodar(raiz, ['conferir'], somaDe(raiz));
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('igual ao do npm ci');
  });

  it.each(['.vite/vitest/resultados.json', '.cache/wrangler/x.json', '.vitest-cache/m.json'])(
    'um cache da raiz que mudou: %s',
    (caminho) => {
      const raiz = projeto();
      const soma = somaDe(raiz);
      mkdirSync(join(raiz, 'node_modules', caminho, '..'), { recursive: true });
      writeFileSync(join(raiz, 'node_modules', caminho), '{"outro":true}');
      const r = rodar(raiz, ['conferir'], soma);
      expect(r.codigo, r.saida).toBe(0);
    },
  );
});

describe('node-modules: o que falha', () => {
  it.each([
    [
      'um módulo trocado, com o mesmo tamanho',
      (raiz: string) =>
        writeFileSync(
          join(raiz, 'node_modules/pdfjs-dist/build/pdf.mjs'),
          'export const texto = 2;',
        ),
    ],
    [
      'um arquivo novo',
      (raiz: string) => writeFileSync(join(raiz, 'node_modules/pdfjs-dist/build/novo.mjs'), ''),
    ],
    [
      'uma pasta nova vazia',
      (raiz: string) => mkdirSync(join(raiz, 'node_modules/pdfjs-dist/vazia')),
    ],
    [
      'um link trocado',
      (raiz: string) => {
        unlinkSync(join(raiz, 'node_modules/.bin/pdf'));
        symlinkSync('../pdfjs-dist/package.json', join(raiz, 'node_modules/.bin/pdf'));
      },
    ],
    [
      'um cache dentro de um pacote',
      (raiz: string) =>
        writeFileSync(join(raiz, 'node_modules/a/node_modules/.cache/b.txt'), 'outro conteúdo'),
    ],
  ])('%s', (_caso, mudar) => {
    const raiz = projeto();
    const soma = somaDe(raiz);
    mudar(raiz);
    const r = rodar(raiz, ['conferir'], soma);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o node_modules mudou depois do npm ci');
  });

  it.each([
    ['sem a soma gravada', ''],
    ['com uma soma que não é SHA-256', 'abc'],
  ])('%s', (_caso, soma) => {
    const r = rodar(projeto(), ['conferir'], soma);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('SOMA_DO_NODE_MODULES');
  });

  it('sem o node_modules', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'node-modules-'));
    pastas.push(raiz);
    const r = rodar(raiz);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).not.toContain('soma=');
  });

  it('um modo desconhecido', () => {
    const r = rodar(projeto(), ['gravar']);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('modo desconhecido');
  });
});

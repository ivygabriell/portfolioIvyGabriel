// Prova de que a conferência lê todo o dist/: cada arquivo, inclusive os ocultos, tem um
// tipo conhecido, e o que está fora da lista é recusado. Sem isto, um arquivo que a
// hospedagem serve passaria sem ninguém ler.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listarArquivos } from '../../scripts/arquivos-do-dist.mjs';

let pasta: string;

function escrever(arquivo: string): void {
  mkdirSync(dirname(join(pasta, arquivo)), { recursive: true });
  writeFileSync(join(pasta, arquivo), 'a');
}

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'dist-'));
});

afterEach(() => rmSync(pasta, { recursive: true }));

describe('tipo de cada arquivo', () => {
  it.each([
    ['en/index.html', 'pagina'],
    ['.well-known/a.html', 'pagina'],
    ['favicon.svg', 'xml'],
    ['sitemap.xml', 'xml'],
    ['assets/a-1.js', 'codigo'],
    ['assets/a-1.css', 'codigo'],
    ['_headers', 'outro'],
    ['_redirects', 'outro'],
    ['robots.txt', 'outro'],
    ['curriculo/a.pdf', 'outro'],
    ['midia/a.b.webp', 'outro'],
  ])('%s é "%s"', (arquivo, tipo) => {
    escrever(arquivo);
    expect(listarArquivos(pasta)).toEqual([{ arquivo, tipo }]);
  });
});

describe('arquivos fora da lista', () => {
  it.each([
    'a.htm',
    'a.xhtml',
    'a.HTML',
    'a.mhtml',
    'a.js.map',
    'pagina',
    'a.',
    '.html',
    '.assetsignore',
    '.well-known/pagina',
    'pt/_headers',
    'constructor',
    'favicon.ico',
  ])('%s não tem tipo', (arquivo) => {
    escrever(arquivo);
    expect(listarArquivos(pasta)).toEqual([{ arquivo, tipo: null }]);
  });

  it('um atalho para outro arquivo não tem tipo', () => {
    escrever('a.txt');
    symlinkSync(join(pasta, 'a.txt'), join(pasta, 'b.txt'));
    expect(listarArquivos(pasta)).toContainEqual({ arquivo: 'b.txt', tipo: null });
  });
});

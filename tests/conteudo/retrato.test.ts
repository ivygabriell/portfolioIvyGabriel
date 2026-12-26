// O retrato no npm run build de verdade (R-01), numa cópia do projeto: o arquivo de
// public/midia/retrato.webp chega à página dos dois idiomas, só com o conteúdo do repositório, e um
// arquivo que não serve derruba o build. O que a leitura aceita está em
// src/secoes/topo/retrato.test.ts. A imagem é feita aqui e só existe na cópia.
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { copiarProjeto, PREVIA, type Projeto } from '../apoio/projeto';
import { criarWebp } from '../fixtures/documentos';

const DO_REPOSITORIO = { ...PREVIA, CONTEUDO: '' };
let projeto: Projeto;

const arquivo = () => join(projeto.raiz, 'public/midia/retrato.webp');
const noDist = (caminho: string) => join(projeto.raiz, 'dist', caminho);
const fotoEm = (idioma: string) =>
  lerHtml(readFileSync(noDist(`${idioma}/index.html`), 'utf8')).querySelector('.topo-retrato img');

beforeAll(() => {
  projeto = copiarProjeto();
  // O conteúdo falso no lugar do repositório: o nome da foto não depende do conteúdo real.
  cpSync(resolve('tests/fixtures/conteudo'), join(projeto.raiz, 'conteudo'), { recursive: true });
});
afterAll(() => projeto.remover());
// O retrato real, quando houver, não entra nos casos.
beforeEach(() => rmSync(arquivo(), { force: true }));

describe('npm run build com o retrato', () => {
  it('a foto chega ao dist/ e às duas páginas, com o texto alternativo de cada idioma', () => {
    const foto = criarWebp();
    writeFileSync(arquivo(), foto);

    const r = projeto.npmRun('build', DO_REPOSITORIO);

    expect(r.codigo, r.saida).toBe(0);
    expect(readFileSync(noDist('midia/retrato.webp')).equals(foto)).toBe(true);
    expect(fotoEm('pt')?.getAttribute('src')).toBe('/midia/retrato.webp');
    expect(fotoEm('pt')?.getAttribute('alt')).toBe('Foto de Pessoa Fictícia');
    expect(fotoEm('en')?.getAttribute('alt')).toBe('Photo of Pessoa Fictícia');

    const conferencia = projeto.npmRun('check:build', DO_REPOSITORIO);
    expect(conferencia.codigo, conferencia.saida).toBe(0);
  });

  // Os testes e as capturas usam as fixtures: a foto de verdade não pode aparecer neles.
  it('com as fixtures, a página continua com o marcador', () => {
    writeFileSync(arquivo(), criarWebp());

    const r = projeto.npmRun('build', PREVIA);

    expect(r.codigo, r.saida).toBe(0);
    expect(fotoEm('pt')).toBeNull();
  });

  it('um arquivo que não é WebP derruba o build, e nada fica no dist/', () => {
    writeFileSync(arquivo(), 'não é uma imagem');

    const r = projeto.npmRun('build', DO_REPOSITORIO);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('public/midia/retrato.webp: não é uma imagem WebP. Exporte');
    expect(existsSync(noDist(''))).toBe(false);
  });
});

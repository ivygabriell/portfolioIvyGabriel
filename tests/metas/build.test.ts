// Prova do npm run build (CONSTRAINTS.md, "Ambiente explícito" e builds do CI): o comando
// de verdade, numa cópia do projeto, com as falhas das variáveis e o que sai em dist/.
import { existsSync, globSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { copiarProjeto, PREVIA, PRODUCAO, type Projeto } from '../apoio/projeto';

let projeto: Projeto;

beforeAll(() => {
  projeto = copiarProjeto();
});

afterAll(() => projeto.remover());

describe('npm run build: variáveis erradas', () => {
  it.each([
    ['sem o AMBIENTE', {}, 'AMBIENTE não foi definido'],
    ['com um AMBIENTE desconhecido', { ...PRODUCAO, AMBIENTE: 'teste' }, 'AMBIENTE="teste"'],
    ['na produção sem o token', { ...PRODUCAO, CF_ANALYTICS_TOKEN: '' }, 'CF_ANALYTICS_TOKEN'],
    ['na prévia com o token', { ...PRODUCAO, AMBIENTE: 'previa' }, 'CF_ANALYTICS_TOKEN'],
  ])('falha %s, antes de gerar qualquer arquivo', (_caso, variaveis, motivo) => {
    const r = projeto.npmRun('build', variaveis);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(motivo);
    expect(existsSync(join(projeto.raiz, 'dist'))).toBe(false);
  });

  it('não deixa o dist/ do build anterior no lugar', () => {
    mkdirSync(join(projeto.raiz, 'dist'));
    projeto.escrever('dist/index.html', 'build anterior');

    const r = projeto.npmRun('build');

    expect(r.codigo, r.saida).toBe(1);
    expect(existsSync(join(projeto.raiz, 'dist'))).toBe(false);
  });
});

describe('npm run build: o que sai', () => {
  let arquivos: string[];

  beforeAll(() => {
    const r = projeto.npmRun('build', { ...PREVIA, NODE_ENV: 'test' });
    if (r.codigo !== 0) throw new Error(r.saida);
    arquivos = globSync('**/*', { cwd: join(projeto.raiz, 'dist') })
      .filter((arquivo) => statSync(join(projeto.raiz, 'dist', arquivo)).isFile())
      .map((arquivo) => arquivo.replace(/-[\w-]{8}\.(js|css)$/, '-HASH.$1'))
      .sort();
  });

  it('traz as páginas, os arquivos da hospedagem e os do navegador com hash, e nada mais', () => {
    expect(arquivos).toEqual([
      '404.html',
      '_headers',
      '_redirects',
      'assets/estilos-HASH.css',
      'assets/idioma-HASH.js',
      'assets/ilhas-HASH.js',
      'curriculo/pt.pdf',
      'en/404.html',
      'en/index.html',
      'fontes/atkinson-hyperlegible-next/400.woff2',
      'fontes/atkinson-hyperlegible-next/700.woff2',
      'fontes/atkinson-hyperlegible-next/OFL.txt',
      'fontes/bricolage-grotesque/700.woff2',
      'fontes/bricolage-grotesque/800.woff2',
      'fontes/bricolage-grotesque/OFL.txt',
      'index.html',
      'midia/previa-en.png',
      'midia/previa-pt.png',
      'pt/index.html',
      'robots.txt',
      'sitemap.xml',
    ]);
  });

  it('aponta para arquivos que existem', () => {
    const html = readFileSync(join(projeto.raiz, 'dist/pt/index.html'), 'utf8');
    const enderecos = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);

    // A folha de estilo, o script das ilhas e o do idioma (R-02).
    expect(new Set(enderecos).size).toBe(3);
    for (const endereco of enderecos)
      expect(existsSync(join(projeto.raiz, 'dist', endereco ?? '')), endereco).toBe(true);
  });

  // Um arquivo de dist/assets/ pelo nome, e só se houver exatamente um.
  function lerUm(padrao: string): string {
    const achados = globSync(padrao, { cwd: projeto.raiz });
    if (achados.length !== 1)
      throw new Error(
        `esperava exatamente um ${padrao}, e o build gerou: ${achados.join(', ') || 'nenhum'}`,
      );
    return readFileSync(join(projeto.raiz, achados[0] ?? ''), 'utf8');
  }

  // O que só o React de produção traz: a mensagem curta dos erros (react-dom) e o símbolo
  // dos elementos (react).
  const REACT = ['Minified React error', 'react.transitional.element'];
  // O import estático (com ou sem nomes) e o dinâmico.
  const IMPORT = /\bimport\s*(?:[{*"'(]|\w+\s*from)|\bfrom\s*["']/;

  it('leva o React de produção, mesmo com outro NODE_ENV', () => {
    expect(lerUm('dist/assets/ilhas-*.js')).toContain('Minified React error');
  });

  it('controle: as marcas do React aparecem no script das ilhas', () => {
    const ilhas = lerUm('dist/assets/ilhas-*.js');

    expect(REACT.filter((marca) => !ilhas.includes(marca))).toEqual([]);
  });

  it('o script do idioma não traz o React nem o react-dom', () => {
    const idioma = lerUm('dist/assets/idioma-*.js');

    expect(REACT.filter((marca) => idioma.includes(marca))).toEqual([]);
  });

  // Um import levaria o React por outro arquivo: o Rolldown separa o que dois scripts usam
  // num pedaço comum, que o do idioma importaria.
  it('o script do idioma não importa nenhum outro arquivo', () => {
    const idioma = lerUm('dist/assets/idioma-*.js');

    expect(idioma).not.toMatch(IMPORT);
  });

  it('controle: a busca do import acha a forma que o Rolldown escreve', () => {
    expect('import{t as e}from"./react-a1.js";').toMatch(IMPORT);
    expect('import"./a.js";').toMatch(IMPORT);
    expect('await import("./a.js")').toMatch(IMPORT);
  });

  it('erro da prova: falha com mensagem clara se o arquivo procurado não for um só', () => {
    expect(() => lerUm('dist/assets/*.js')).toThrow('esperava exatamente um dist/assets/*.js');
    expect(() => lerUm('dist/assets/nada-*.js')).toThrow('e o build gerou: nenhum');
  });
});

describe('npm run build: erro no meio', () => {
  it('falha quando uma página não é gerada', () => {
    projeto.escrever(
      'src/paginas/ScriptDaMedicao.tsx',
      "export function ScriptDaMedicao(): never {\n  throw new Error('quebrou de propósito');\n}\n",
    );

    const r = projeto.npmRun('build', PRODUCAO);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('quebrou de propósito');
  });

  // O React troca a parte que falhou pelo "carregando" e segue, sem falhar.
  it('falha quando o erro é dentro de um <Suspense>', () => {
    projeto.escrever(
      'src/paginas/ScriptDaMedicao.tsx',
      `import { Suspense } from 'react';

function Quebrado(): never {
  throw new Error('quebrou dentro do Suspense');
}

export function ScriptDaMedicao() {
  return <Suspense fallback={<p>carregando</p>}><Quebrado /></Suspense>;
}
`,
    );

    const r = projeto.npmRun('build', PRODUCAO);

    expect(r.codigo, r.saida).toBe(1);
    // A raiz não tem o script da medição (R-10): a primeira página que o usa é a pt/.
    expect(r.saida).toContain('Build: pt/index.html: quebrou dentro do Suspense');
  });
});

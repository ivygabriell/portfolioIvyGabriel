// Prova do npm run build (CONSTRAINTS.md, "Ambiente explícito" e builds do CI): o comando
// de verdade, numa cópia do projeto, com as falhas das variáveis e o que sai em dist/.
import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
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
      'assets/ilhas-HASH.js',
      'en/404.html',
      'en/index.html',
      'index.html',
      'pt/index.html',
    ]);
  });

  it('aponta para arquivos que existem', () => {
    const html = readFileSync(join(projeto.raiz, 'dist/pt/index.html'), 'utf8');
    const enderecos = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);

    expect(new Set(enderecos).size).toBe(2);
    for (const endereco of enderecos)
      expect(existsSync(join(projeto.raiz, 'dist', endereco ?? '')), endereco).toBe(true);
  });

  it('leva o React de produção, mesmo com outro NODE_ENV', () => {
    const [script] = globSync('dist/assets/*.js', { cwd: projeto.raiz });
    const codigo = readFileSync(join(projeto.raiz, script ?? ''), 'utf8');
    expect(codigo).toContain('Minified React error');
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
});

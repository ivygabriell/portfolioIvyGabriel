// Prova por HTTP de "CSP e cabeçalhos" e "Redirecionamentos fixos" do CONSTRAINTS.md: o
// dist/ servido pelo wrangler dev traz os cabeçalhos em toda resposta, inclusive na 404 e
// nos redirecionamentos, e nenhum endereço malicioso leva para fora. As respostas
// publicadas só se conferem com a conta (linha "Publicado igual ao build").
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { servir, type Hospedagem } from '../apoio/hospedagem';
import { copiarProjeto, PREVIA, type Projeto } from '../apoio/projeto';

let projeto: Projeto;
let hospedagem: Hospedagem;
let exigidos: Record<string, string>;

beforeAll(async () => {
  projeto = copiarProjeto();
  const build = projeto.npmRun('build', PREVIA);
  if (build.codigo !== 0) throw new Error(build.saida);
  // O tests/seguranca/cabecalhos.test.ts prova que este arquivo é igual à lista exigida.
  const linhas = readFileSync(join(projeto.raiz, 'dist/_headers'), 'utf8').trim().split('\n');
  exigidos = Object.fromEntries(
    linhas.slice(1).map((linha) => {
      const [nome = '', ...valor] = linha.trim().split(': ');
      return [nome.toLowerCase(), valor.join(': ')];
    }),
  );
  hospedagem = await servir(projeto.raiz);
}, 60_000);

afterAll(async () => {
  await hospedagem?.fechar();
  projeto.remover();
});

it('controle: a lista de cabeçalhos exigidos não está vazia', () => {
  expect(Object.keys(exigidos)).toHaveLength(7);
  expect(exigidos['content-security-policy']).toContain("default-src 'none'");
});

describe('cabeçalhos em cada resposta', () => {
  it.each([
    ['a raiz', '/', 200],
    ['o início em português', '/pt/', 200],
    ['o início em inglês', '/en/', 200],
    ['uma página que não existe', '/nao-existe', 404],
    ['uma página que não existe em inglês', '/en/does-not-exist', 404],
    ['um redirecionamento da lista', '/es', 302],
    ['o redirecionamento que põe a barra', '/pt', 307],
  ])('%s (%s) responde %i com todos', async (_caso, caminho, codigo) => {
    const resposta = await hospedagem.pedir(caminho);

    expect(resposta.codigo).toBe(codigo);
    expect(resposta.cabecalhos).toMatchObject(exigidos);
  });

  it('o script das ilhas também os traz', async () => {
    const { corpo } = await hospedagem.pedir('/pt/');
    const script = /src="(\/assets\/ilhas-[^"]+)"/.exec(corpo)?.[1] ?? '';
    const resposta = await hospedagem.pedir(script);

    expect(resposta.codigo).toBe(200);
    expect(resposta.cabecalhos['content-type']).toContain('text/javascript');
    expect(resposta.cabecalhos).toMatchObject(exigidos);
  });
});

describe('página não encontrada', () => {
  it.each([
    ['/nao-existe', 'pt-BR'],
    ['/pt/nao-existe', 'pt-BR'],
    ['/en/does-not-exist', 'en'],
    ['/_headers', 'pt-BR'],
    ['/_redirects', 'pt-BR'],
  ])('%s responde 404 com a página em %s', async (caminho, idioma) => {
    const resposta = await hospedagem.pedir(caminho);

    expect(resposta.codigo).toBe(404);
    expect(resposta.corpo).toContain(`<html lang="${idioma}">`);
  });
});

describe('redirecionamentos', () => {
  it.each(['/es', '/es/', '/es/projetos', '/fr', '/de', '/it', '/es//evil.com'])(
    '%s leva a /pt/',
    async (caminho) => {
      const resposta = await hospedagem.pedir(caminho);

      expect(resposta.codigo).toBe(302);
      expect(resposta.cabecalhos.location).toBe('/pt/');
    },
  );

  // A hospedagem junta as barras repetidas e redireciona para o caminho no próprio site,
  // que não existe. O navegador resolve o Location contra o endereço pedido.
  it.each([
    ['//evil.com', '/evil.com'],
    ['/\\evil.com', '/evil.com'],
    ['/x//evil.com', '/x/evil.com'],
  ])('%s fica no site e termina na página não encontrada', async (caminho, destino) => {
    const resposta = await hospedagem.pedir(caminho);

    expect(resposta.codigo).toBe(307);
    expect(resposta.cabecalhos.location).toBe(destino);
    expect((await hospedagem.pedir(destino)).codigo).toBe(404);
  });
});

describe('wrangler', () => {
  it('não envia telemetria, só pelo arquivo do projeto', () => {
    const r = spawnSync(
      process.execPath,
      ['node_modules/wrangler/bin/wrangler.js', 'telemetry', 'status'],
      {
        encoding: 'utf8',
        env: { ...process.env, WRANGLER_SEND_METRICS: undefined, FORCE_COLOR: '0' },
      },
    );
    expect(r.stdout).toMatch(/Status: Disabled/);
  });

  it('só serve arquivos estáticos, sem código de servidor, conta nem domínio', () => {
    const texto = readFileSync('wrangler.jsonc', 'utf8');
    const { config } = ts.parseConfigFileTextToJson('wrangler.jsonc', texto) as {
      config: Record<string, unknown>;
    };
    expect(Object.keys(config)).toEqual([
      '$schema',
      'name',
      'compatibility_date',
      'send_metrics',
      'assets',
    ]);
    expect(config.assets).toEqual({
      directory: './dist/',
      html_handling: 'auto-trailing-slash',
      not_found_handling: '404-page',
    });
  });
});

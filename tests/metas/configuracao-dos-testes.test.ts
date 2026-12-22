// Prova de que a instalação e os testes usam a configuração que as metas supõem.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import playwright from '../../playwright.config';
import {
  TESTES_DA_POLITICA,
  TESTES_DO_PLAYWRIGHT,
  TESTES_DO_VITEST,
} from '../../scripts/regras-do-piso.mjs';
import { OBRIGATORIOS } from '../apoio/relator-da-tela';
import config from '../../vite.config';

// As buscas do piso acusam um teste fora destas listas; se os comandos usarem outras,
// um teste poderia não rodar sem ninguém saber.
it('o Vitest roda a mesma lista de testes que as buscas do piso conhecem', () => {
  expect(config.test?.include).toEqual(TESTES_DO_VITEST);
  expect(config.test?.exclude).toBeUndefined();
});

it('o Playwright roda a mesma lista de testes que as buscas do piso conhecem', () => {
  expect(playwright.testDir).toMatch(/\/tests$/);
  expect(playwright.testMatch).toEqual(TESTES_DO_PLAYWRIGHT);
  expect(playwright.testIgnore).toBeUndefined();
  expect(playwright.grep).toBeUndefined();
  expect(playwright.grepInvert).toBeUndefined();
});

it('nenhum projeto do Playwright filtra testes, só o axe fica no Chromium', () => {
  const filtros = (playwright.projects ?? []).map((projeto) => ({
    nome: projeto.name,
    testIgnore: projeto.testIgnore,
    outros: Object.keys(projeto).filter((chave) => !['name', 'use', 'testIgnore'].includes(chave)),
  }));
  const fora = ['tela/acessibilidade.spec.ts'];

  expect(filtros).toEqual([
    { nome: 'chromium-celular', testIgnore: [], outros: [] },
    { nome: 'chromium-tablet', testIgnore: [], outros: [] },
    { nome: 'chromium-desktop', testIgnore: [], outros: [] },
    { nome: 'firefox-celular', testIgnore: fora, outros: [] },
    { nome: 'firefox-tablet', testIgnore: fora, outros: [] },
    { nome: 'firefox-desktop', testIgnore: fora, outros: [] },
    { nome: 'webkit-celular', testIgnore: fora, outros: [] },
    { nome: 'webkit-tablet', testIgnore: fora, outros: [] },
    { nome: 'webkit-desktop', testIgnore: fora, outros: [] },
  ]);
});

it('o check:tela roda o Playwright inteiro, sem filtro', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>;
  };
  expect(scripts['check:tela']).toBe('playwright test');
});

it('o relator da tela roda, com os obrigatórios que ele mesmo define', () => {
  expect(playwright.reporter).toEqual([['list'], ['./tests/apoio/relator-da-tela.ts']]);
  expect(OBRIGATORIOS).toEqual([
    'tela/guarda.spec.ts',
    'seguranca/sem-rastro.spec.ts',
    'seguranca/redirecionamentos.spec.ts',
  ]);
});

it('a preparação global exige o relator antes de abrir os servidores', () => {
  expect(playwright.globalSetup).toEqual([
    './tests/apoio/relator-presente.ts',
    './tests/apoio/servidores-da-tela.ts',
  ]);
});

it('o Playwright tem os nove projetos: três tamanhos em três motores', () => {
  const projetos = (playwright.projects ?? []).map(({ name, use }) => [
    name,
    use?.browserName,
    use?.viewport,
  ]);
  const celular = { width: 360, height: 640 };
  const tablet = { width: 768, height: 1024 };
  const desktop = { width: 1280, height: 720 };

  expect(projetos).toEqual([
    ['chromium-celular', 'chromium', celular],
    ['chromium-tablet', 'chromium', tablet],
    ['chromium-desktop', 'chromium', desktop],
    ['firefox-celular', 'firefox', celular],
    ['firefox-tablet', 'firefox', tablet],
    ['firefox-desktop', 'firefox', desktop],
    ['webkit-celular', 'webkit', celular],
    ['webkit-tablet', 'webkit', tablet],
    ['webkit-desktop', 'webkit', desktop],
  ]);
});

it('o Playwright não dá outra chance a nenhum teste', () => {
  expect(playwright.retries).toBe(0);
  // Uma nova tentativa pedida no próprio arquivo passaria como "flaky", com saída 0.
  expect(playwright.failOnFlakyTests).toBe(true);
  expect((playwright.projects ?? []).map(({ retries }) => retries)).not.toContainEqual(
    expect.any(Number),
  );
});

// Um job por motor (issue #141); tests/metas/jobs-do-ci.test.ts confere que cada projeto
// roda em exatamente um deles.
it('o CI roda os testes de tela, os projetos de um motor em cada job', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  expect(ci).toContain(
    '        run: |\n          npm run check:tela -- --project="$TELA_MOTOR-*"\n',
  );
});

it('o CI roda a mesma lista de testes da política que as buscas do piso conhecem', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  const comando = /node --test --test-reporter=tap (.+) \|/.exec(ci)?.[1];
  expect(comando).toBe(TESTES_DA_POLITICA.map((padrao) => `'${padrao}'`).join(' '));
});

it('o npm não roda os scripts de instalação das dependências', () => {
  const r = spawnSync('npm', ['config', 'get', 'ignore-scripts', '--location=project'], {
    encoding: 'utf8',
  });
  expect(r.stdout.trim(), r.stderr).toBe('true');
});

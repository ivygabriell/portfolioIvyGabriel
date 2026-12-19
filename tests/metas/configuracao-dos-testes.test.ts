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
  expect((playwright.projects ?? []).map(({ retries }) => retries)).not.toContainEqual(
    expect.any(Number),
  );
});

it('o CI roda os testes de tela', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  expect(ci).toContain('run: npm run check:tela');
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

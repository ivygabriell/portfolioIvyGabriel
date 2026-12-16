// Prova de que a instalação e os testes usam a configuração que as metas supõem.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TESTES_DA_POLITICA, TESTES_DO_VITEST } from '../../scripts/regras-do-piso.mjs';
import config from '../../vite.config';

// As buscas do piso acusam um teste fora destas listas; se os comandos usarem outras,
// um teste poderia não rodar sem ninguém saber.
it('o Vitest roda a mesma lista de testes que as buscas do piso conhecem', () => {
  expect(config.test?.include).toEqual(TESTES_DO_VITEST);
  expect(config.test?.exclude).toBeUndefined();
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

// Prova de que o CI gera os três builds da tabela do CONSTRAINTS.md e confere cada um com
// as mesmas variáveis, e de que o fim da tarefa faz o mesmo com a prévia.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const PREVIA = { AMBIENTE: 'previa' };
const PRODUCAO = {
  AMBIENTE: 'producao',
  SITE_URL: 'https://portfolio.test',
  CF_ANALYTICS_TOKEN: 'token-falso',
};

const ci = readFileSync('.github/workflows/ci.yml', 'utf8');

// Cada passo do CI que roda o comando, com o env dele, na ordem do arquivo.
function variaveisDosPassos(comando: string): Array<Record<string, string>> {
  return ci
    .split(/\n {6}- /)
    .filter((passo) => passo.includes(`run: ${comando}\n`))
    .map((passo) =>
      Object.fromEntries([...passo.matchAll(/^ {10}([A-Z_]+): (.+)$/gm)].map((m) => [m[1], m[2]])),
    );
}

describe('builds do CI', () => {
  it('gera a prévia do repositório, a prévia com as fixtures e a produção', () => {
    expect(variaveisDosPassos('npm run build')).toEqual([PREVIA, PREVIA, PRODUCAO]);
  });

  it('confere cada build pela cópia, com as mesmas variáveis', () => {
    expect(variaveisDosPassos('node "$RUNNER_TEMP/verificadores/conferir-build.mjs"')).toEqual([
      PREVIA,
      PREVIA,
      PRODUCAO,
    ]);
  });

  it('desliga a telemetria do wrangler no job inteiro', () => {
    expect(ci).toMatch(/^ {6}WRANGLER_SEND_METRICS: 'false'$/m);
  });
});

it('o check:tarefa gera e confere a prévia', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>;
  };
  expect(scripts['check:tarefa']).toMatch(
    / && AMBIENTE=previa npm run build && AMBIENTE=previa npm run check:build$/,
  );
});

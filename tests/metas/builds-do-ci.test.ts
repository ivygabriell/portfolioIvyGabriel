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

// O que deixaria um passo de verificação sem rodar, ou falhar sem deixar o CI vermelho. Os
// comentários do arquivo ficam de fora.
function desligados(texto: string): string[] {
  return texto
    .split('\n')
    .filter((linha) => !linha.trimStart().startsWith('#'))
    .filter((linha) => /(?:^|[\s{,"'-])(?:continue-on-error|if)["']?\s*:|\|\|\s*true\b/.test(linha))
    .map((linha) => linha.trim());
}

const COMANDO_EXATO =
  /^(?:npm run [\w:-]+|npm ci --ignore-scripts|node scripts\/[\w-]+\.mjs(?: \w+)?|node "\$RUNNER_TEMP\/verificadores\/[\w-]+\.mjs")$/;

// Os comandos de uma linha com algo a mais, como "|| :" ou "; true", que esconderia a falha.
// O YAML junta ao comando as linhas seguintes com mais recuo, e por isso elas contam.
function comandosComSobra(texto: string): string[] {
  return [...texto.matchAll(/^ {6}(?: {2}|- )run: (.*(?:\n {9,}.*)*)/gm)]
    .map((passo) => passo[1] ?? '')
    .filter((comando) => !comando.startsWith('|\n') && !COMANDO_EXATO.test(comando));
}

describe('passos do CI', () => {
  it('os de uma linha rodam só o comando', () => {
    expect(comandosComSobra(ci)).toEqual([]);
  });

  it.each([' || :', ' || exit 0', '; true', ' | cat', ' &', '\n          || :'])(
    'controle: acusa o comando com "%s" no fim',
    (sobra) => {
      const comando = '        run: npm run check:lint\n';
      expect(ci).toContain(comando);
      const trocado = ci.replace(comando, `        run: npm run check:lint${sobra}\n`);
      expect(comandosComSobra(trocado)).toEqual([`npm run check:lint${sobra}`]);
    },
  );

  it('nenhum é condicional nem tem a falha ignorada', () => {
    expect(desligados(ci)).toEqual([]);
  });

  it.each([
    '        continue-on-error: true',
    '    continue-on-error: ${{ true }}',
    '        "continue-on-error" : true',
    '        if: false',
    '      - if: failure()',
    "        'if': false",
    '      - { name: Lint, if: false, run: npm run check:lint }',
    '        run: npm run check:build || true',
  ])('controle: acusa "%s"', (linha) => {
    const comando = '        run: npm run check:lint\n';
    expect(ci).toContain(comando);
    expect(desligados(ci.replace(comando, `${comando}${linha}\n`))).toEqual([linha.trim()]);
  });
});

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

  it('os testes de tela servem a prévia e a produção que o conferir-build aprovou', () => {
    const passos = ci.split(/\n {6}- /);
    const indice = (trecho: string) => passos.findIndex((passo) => passo.includes(trecho));
    const conferencias = passos
      .map((passo, i) => [passo, i] as const)
      .filter(([passo]) =>
        passo.includes('run: node "$RUNNER_TEMP/verificadores/conferir-build.mjs"'),
      )
      .map(([, i]) => i);

    const [, previa = -2, producao = -2] = conferencias;

    // A cópia vem logo depois da conferência do build que ela guarda.
    expect(conferencias).toHaveLength(3);
    expect(indice('cp -R dist "$RUNNER_TEMP/dist-previa"')).toBe(previa + 1);
    expect(indice('cp -R dist "$RUNNER_TEMP/dist-producao"')).toBe(producao + 1);
    expect(variaveisDosPassos('npm run check:tela')).toEqual([
      {
        TELA_DIST_PREVIA: '${{ runner.temp }}/dist-previa',
        TELA_DIST_PRODUCAO: '${{ runner.temp }}/dist-producao',
      },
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

// Prova de que o CI gera os três builds da tabela do CONSTRAINTS.md e confere cada um com
// as mesmas variáveis, com os dados pessoais e o Lighthouse nos builds da tabela, e de que o
// fim da tarefa faz o mesmo com a prévia.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { blocoRun, ci, envDe, job, passosDe } from './ler-o-ci';

const PREVIA = { AMBIENTE: 'previa' };
const PRODUCAO = {
  AMBIENTE: 'producao',
  SITE_URL: 'https://portfolio.test',
  CF_ANALYTICS_TOKEN: 'token-falso',
};
// Os builds "com as fixtures" leem o conteúdo limpo; o do repositório, conteudo/ (T06).
const FIXTURES = { CONTEUDO: 'tests/fixtures/conteudo' };

// O job das verificações e dos builds; a tela e o job final estão em jobs-do-ci.test.ts.
const verificar = job('verificar');

// Cada passo das verificações que roda o comando, com o env dele, na ordem do arquivo.
function variaveisDosPassos(comando: string): Array<Record<string, string>> {
  return verificar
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

// A única exceção: o job final, que leva o nome do check obrigatório, roda sempre, para
// conferir o resultado de cada job. Um check obrigatório pulado contaria como sucesso.
// https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks#handling-skipped-but-required-checks
const EXCECAO = '\n    if: always()\n';
function semAExcecao(texto: string): string {
  const final = job('resultado', texto);
  return texto.replace(final, () => final.replace(EXCECAO, '\n'));
}

const COMANDO_EXATO =
  /^(?:npm run [\w:-]+|npm ci --ignore-scripts|node scripts\/[\w-]+\.mjs(?: \w+)?|node "\$RUNNER_TEMP\/verificadores\/[\w-]+\.mjs"(?: \w+)?)$/;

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

  it('nenhum é condicional nem tem a falha ignorada, fora o if: always() do job final', () => {
    expect(job('resultado')).toContain(EXCECAO);
    expect(desligados(semAExcecao(ci))).toEqual([]);
  });

  it.each([
    ['um segundo if: always() no job final', 'resultado', '    if: always()'],
    ['o if: always() num passo do job final', 'resultado', '        if: always()'],
    ['o if: always() em outro job', 'tela', '    if: always()'],
    ['outro if no job final', 'resultado', '    if: ${{ always() }}'],
  ])('controle: acusa %s', (_caso, id, linha) => {
    const texto = job(id);
    const trocado = ci.replace(texto, () => `${linha}\n${texto}`);
    expect(desligados(semAExcecao(trocado))).toEqual([linha.trim()]);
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
    expect(desligados(semAExcecao(ci.replace(comando, `${comando}${linha}\n`)))).toEqual([
      linha.trim(),
    ]);
  });
});

const CONFERIR_NODE_MODULES = 'run: node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir\n';
const todosOsPassos = passosDe(verificar);

// Os passos na ordem do arquivo, sem as conferências do node_modules (testadas à parte), e a
// posição do primeiro que traz o trecho.
const passos = todosOsPassos.filter((passo) => !passo.includes(CONFERIR_NODE_MODULES));
const indice = (trecho: string) => passos.findIndex((passo) => passo.includes(trecho));
const indices = (trecho: string) =>
  passos.flatMap((passo, i) => (passo.includes(trecho) ? [i] : []));
const DADOS_PESSOAIS = 'run: node "$RUNNER_TEMP/verificadores/dados-pessoais.mjs"';
const LIGHTHOUSE_PELA_COPIA = [
  '        run: |',
  '          node node_modules/@lhci/cli/src/cli.js collect --config="$RUNNER_TEMP/verificadores/lighthouserc.mjs"',
  '          node node_modules/@lhci/cli/src/cli.js assert --config="$RUNNER_TEMP/verificadores/lighthouserc.mjs"',
  '          node "$RUNNER_TEMP/verificadores/conferir-lighthouse.mjs"',
  '',
].join('\n');
const CONFERIR_BUILD = 'run: node "$RUNNER_TEMP/verificadores/conferir-build.mjs"';

// Nenhuma verificação sai do CI sem um teste acusar (issue #141): a lista inteira dos passos
// das verificações, na ordem, com o comando de cada um (a primeira linha, num bloco; os blocos
// inteiros estão em jobs-do-ci.test.ts).
describe('passos das verificações', () => {
  it('são estes, na ordem', () => {
    const lista = passosDe(verificar).map((passo) => [
      /^name: (.+)$/m.exec(passo)?.[1] ?? /^uses: ([\w/-]+)@/m.exec(passo)?.[1],
      /^ {8}run: \|$/m.test(passo)
        ? blocoRun(passo).split('\n')[0]
        : (/^ {8}run: (.+)$/m.exec(passo)?.[1] ?? /uses: (\S+)/.exec(passo)?.[1]),
    ]);
    expect(lista).toEqual([
      ['actions/checkout', 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1'],
      ['actions/setup-node', 'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce'],
      ['Copiar os verificadores', 'cp -R scripts "$RUNNER_TEMP/verificadores"'],
      ['Testes da política e dos hooks', 'set -o pipefail'],
      ['Instalar o gitleaks (versão e soma SHA-256 fixas)', 'node scripts/instalar-gitleaks.mjs'],
      [
        'Definir a base do diff',
        'if [ "$REF" = "refs/heads/main" ]; then base="$ANTES"; else base="origin/main"; fi',
      ],
      ['Segredos no histórico', 'node scripts/segredos.mjs historico'],
      [
        'Instalar o osv-scanner (versão e soma SHA-256 fixas)',
        'node scripts/instalar-osv-scanner.mjs',
      ],
      ['Dependências sem vulnerabilidade alta', 'node scripts/vulnerabilidades.mjs'],
      ['Instalar as dependências', 'npm ci --ignore-scripts'],
      [
        'Gravar a soma do node_modules (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" >> "$GITHUB_OUTPUT"',
      ],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Dados pessoais no histórico (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/dados-pessoais.mjs" historico',
      ],
      ['Buscas do piso', 'npm run check:buscas'],
      ['Segredos na árvore', 'node scripts/segredos.mjs dir'],
      ['Lint', 'npm run check:lint'],
      ['Formato', 'npm run check:formato'],
      ['Tipos', 'npm run check:tipos'],
      ['Instalar os navegadores das provas do Playwright', 'npm run navegadores'],
      ['Testes unitários com cobertura', 'npm run check:testes'],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      ['Nenhum teste pulado (pela cópia)', 'node "$RUNNER_TEMP/verificadores/testes-pulados.mjs"'],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      ['Cobertura do diff (pela cópia)', 'node "$RUNNER_TEMP/verificadores/cobertura-do-diff.mjs"'],
      ['Build da prévia, com o conteúdo do repositório', 'npm run build'],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Conferir a prévia do repositório (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/conferir-build.mjs"',
      ],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Dados pessoais na prévia do repositório (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/dados-pessoais.mjs"',
      ],
      ['Build da prévia, com as fixtures', 'npm run build'],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Conferir a prévia das fixtures (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/conferir-build.mjs"',
      ],
      [
        'Guardar a prévia das fixtures para os testes de tela',
        'cp -R dist "$RUNNER_TEMP/dist-previa"',
      ],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Somar a prévia das fixtures guardada (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/soma-do-dist.mjs" >> "$GITHUB_OUTPUT"',
      ],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Dados pessoais na prévia das fixtures (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/dados-pessoais.mjs"',
      ],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Lighthouse da prévia das fixtures (pela cópia)',
        'node node_modules/@lhci/cli/src/cli.js collect --config="$RUNNER_TEMP/verificadores/lighthouserc.mjs"',
      ],
      ['Build da produção, com as fixtures', 'npm run build'],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      ['Conferir a produção (pela cópia)', 'node "$RUNNER_TEMP/verificadores/conferir-build.mjs"'],
      ['Guardar a produção para os testes de tela', 'cp -R dist "$RUNNER_TEMP/dist-producao"'],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Somar a produção guardada (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/soma-do-dist.mjs" >> "$GITHUB_OUTPUT"',
      ],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Dados pessoais na produção (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/dados-pessoais.mjs"',
      ],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Lighthouse da produção (pela cópia)',
        'node node_modules/@lhci/cli/src/cli.js collect --config="$RUNNER_TEMP/verificadores/lighthouserc.mjs"',
      ],
      ['Nenhum arquivo do repositório mudou', 'substitutos=$(git for-each-ref refs/replace)'],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Conferir a prévia das fixtures guardada, antes do envio (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/soma-do-dist.mjs" conferir',
      ],
      [
        'node_modules igual ao do npm ci (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/node-modules.mjs" conferir',
      ],
      [
        'Conferir a produção guardada, antes do envio (pela cópia)',
        'node "$RUNNER_TEMP/verificadores/soma-do-dist.mjs" conferir',
      ],
      [
        'Enviar a prévia das fixtures aos testes de tela',
        'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9',
      ],
      [
        'Enviar a produção aos testes de tela',
        'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9',
      ],
    ]);
  });
});

describe('builds do CI', () => {
  it('gera a prévia do repositório, a prévia com as fixtures e a produção', () => {
    expect(variaveisDosPassos('npm run build')).toEqual([
      PREVIA,
      { ...PREVIA, ...FIXTURES },
      { ...PRODUCAO, ...FIXTURES },
    ]);
  });

  it('só os dois builds "com as fixtures" levam a CONTEUDO, e nenhum outro passo', () => {
    const comConteudo = todosOsPassos
      .filter((passo) => 'CONTEUDO' in envDe(passo))
      .map((passo) => passo.split('\n')[0]);

    expect(comConteudo).toEqual([
      'name: Build da prévia, com as fixtures',
      'name: Build da produção, com as fixtures',
    ]);
  });

  it('a CONTEUDO não vem do env do job nem de um comando, que valeriam para todos os builds', () => {
    expect(ci.match(/^\s+CONTEUDO:/gm)).toHaveLength(2);
    expect(verificar.match(/^\s+CONTEUDO:/gm)).toHaveLength(2);
    expect(ci).not.toContain('CONTEUDO=');
  });

  // A conferência lê o dist/, e não o conteúdo: é a mesma lista de variáveis, menos a CONTEUDO.
  it('confere cada build pela cópia, com as mesmas variáveis', () => {
    expect(variaveisDosPassos('node "$RUNNER_TEMP/verificadores/conferir-build.mjs"')).toEqual([
      PREVIA,
      PREVIA,
      PRODUCAO,
    ]);
  });

  // O envio aos jobs de tela e a conferência da soma lá estão em jobs-do-ci.test.ts.
  it('guarda para os testes de tela a prévia e a produção que o conferir-build aprovou', () => {
    const conferencias = indices(CONFERIR_BUILD);

    const [, previa = -2, producao = -2] = conferencias;

    // A cópia vem logo depois da conferência do build que ela guarda, e a soma logo depois.
    expect(conferencias).toHaveLength(3);
    expect(indice('cp -R dist "$RUNNER_TEMP/dist-previa"')).toBe(previa + 1);
    expect(indice('id: soma-previa')).toBe(previa + 2);
    expect(indice('name: Dados pessoais na prévia das fixtures (pela cópia)')).toBe(previa + 3);
    expect(indice('cp -R dist "$RUNNER_TEMP/dist-producao"')).toBe(producao + 1);
    expect(indice('id: soma-producao')).toBe(producao + 2);
    expect(verificar).not.toContain('check:tela');
  });

  // A prévia das fixtures vai para um artefato público: os dados pessoais passam por ela.
  it('confere os dados pessoais nas três prévias, depois de guardar e somar as das fixtures', () => {
    const [repositorio = -2, previa = -2, producao = -2] = indices(CONFERIR_BUILD);
    expect(indices(`${DADOS_PESSOAIS}\n`)).toEqual([repositorio + 1, previa + 3, producao + 3]);
  });

  it('na produção, os dados pessoais sabem o endereço do site, para os PDFs citados por ele', () => {
    expect(variaveisDosPassos('node "$RUNNER_TEMP/verificadores/dados-pessoais.mjs"')).toEqual([
      {},
      {},
      { SITE_URL: PRODUCAO.SITE_URL },
    ]);
  });

  it('confere os dados pessoais do histórico logo depois do npm ci e da soma do node_modules', () => {
    expect(indices(`${DADOS_PESSOAIS} historico\n`)).toEqual([
      indice('run: npm ci --ignore-scripts') + 2,
    ]);
  });

  it('mede com o Lighthouse a prévia das fixtures e a produção, depois de guardá-las', () => {
    expect(indices(LIGHTHOUSE_PELA_COPIA)).toEqual([
      indice('cp -R dist "$RUNNER_TEMP/dist-previa"') + 3,
      indice('cp -R dist "$RUNNER_TEMP/dist-producao"') + 3,
    ]);
    expect(indices(LIGHTHOUSE_PELA_COPIA).map((i) => envDe(passos[i] ?? ''))).toEqual([
      PREVIA,
      PRODUCAO,
    ]);
    expect(ci).not.toContain('run: npm run lhci');
  });

  it('o Lighthouse roda com o lighthouserc.mjs e o verificador da cópia', () => {
    expect(indice('cp lighthouserc.mjs "$RUNNER_TEMP/verificadores/"\n')).toBe(
      indice('cp -R scripts "$RUNNER_TEMP/verificadores"'),
    );
    expect(ci).toMatch(
      /cp lighthouserc\.mjs "\$RUNNER_TEMP\/verificadores\/"\n {10}chmod -R a-w "\$RUNNER_TEMP\/verificadores"\n/,
    );
  });

  it('confere as dependências antes do npm ci, com o osv-scanner instalado antes', () => {
    const instalar = indice('run: node scripts/instalar-osv-scanner.mjs\n');
    const conferir = indice('run: node scripts/vulnerabilidades.mjs\n');
    expect(instalar).toBeGreaterThan(0);
    expect(conferir).toBe(instalar + 1);
    expect(conferir).toBeLessThan(indice('run: npm ci --ignore-scripts'));
  });

  it('grava a soma do node_modules logo depois do npm ci, na saída do passo', () => {
    const gravar = todosOsPassos.findIndex((passo) =>
      passo.includes('node "$RUNNER_TEMP/verificadores/node-modules.mjs" >> "$GITHUB_OUTPUT"'),
    );
    expect(gravar).toBe(
      todosOsPassos.findIndex((passo) => passo.includes('run: npm ci --ignore-scripts')) + 1,
    );
    expect(todosOsPassos[gravar]).toMatch(/^ {8}id: node-modules$/m);
    expect(todosOsPassos[gravar]).toMatch(/^ {8}shell: bash$/m);
  });

  it('confere o node_modules logo antes de cada passo pela cópia', () => {
    const pelaCopia = todosOsPassos.flatMap((passo, i) =>
      /\$RUNNER_TEMP\/verificadores\/(?!node-modules)[\w-]+\.mjs/.test(passo) &&
      !passo.includes('cp -R scripts')
        ? [i]
        : [],
    );
    // Os três conferir-build, os quatro dados pessoais, os testes pulados, a cobertura, os
    // dois Lighthouse, as duas somas dos dist/ guardados e as duas conferências delas.
    expect(pelaCopia).toHaveLength(15);
    for (const i of pelaCopia) {
      const anterior = todosOsPassos[i - 1] ?? '';
      expect(anterior, todosOsPassos[i]).toContain(CONFERIR_NODE_MODULES);
      expect(envDe(anterior)).toEqual({
        SOMA_DO_NODE_MODULES: '${{ steps.node-modules.outputs.soma }}',
      });
    }
  });

  it('desliga a telemetria do wrangler e os refs/replace no workflow inteiro', () => {
    const [, envDoWorkflow = ''] = /^env:\n((?: {2}.*\n)+)/m.exec(ci) ?? [];
    expect(envDoWorkflow).toMatch(/^ {2}GIT_NO_REPLACE_OBJECTS: '1'$/m);
    expect(envDoWorkflow).toMatch(/^ {2}WRANGLER_SEND_METRICS: 'false'$/m);
    expect(ci.match(/WRANGLER_SEND_METRICS|GIT_NO_REPLACE_OBJECTS/g)).toHaveLength(2);
  });
});

// A mesma regra nos jobs de tela, que só conferem pela cópia as somas dos dist/ baixados.
describe('tela do CI', () => {
  it('confere o node_modules logo antes de cada passo pela cópia', () => {
    const passosDaTela = passosDe(job('tela'));
    const pelaCopia = passosDaTela.flatMap((passo, i) =>
      /\$RUNNER_TEMP\/verificadores\/(?!node-modules)[\w-]+\.mjs/.test(passo) &&
      !passo.includes('cp -R scripts')
        ? [i]
        : [],
    );
    expect(pelaCopia).toHaveLength(2);
    for (const i of pelaCopia) {
      const anterior = passosDaTela[i - 1] ?? '';
      expect(anterior, passosDaTela[i]).toContain(CONFERIR_NODE_MODULES);
      expect(envDe(anterior)).toEqual({
        SOMA_DO_NODE_MODULES: '${{ steps.node-modules.outputs.soma }}',
      });
    }
  });
});

it('o check:tarefa gera e confere a prévia, com os dados pessoais e o histórico por último', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>;
  };
  expect(scripts['check:tarefa']).toMatch(
    / && AMBIENTE=previa npm run build && AMBIENTE=previa npm run check:build && npm run check:dados-pessoais && npm run check:dados-pessoais:historico$/,
  );
  expect(scripts['check:dados-pessoais']).toBe('node scripts/dados-pessoais.mjs');
  // Antes do primeiro push, como pede o CONSTRAINTS.md: contra a origin/main.
  expect(scripts['check:dados-pessoais:historico']).toBe(
    'node scripts/dados-pessoais.mjs historico --base origin/main',
  );
});

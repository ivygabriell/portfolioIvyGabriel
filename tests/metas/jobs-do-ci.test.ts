// Prova da divisão do CI em jobs (issues #141 e #226): as verificações e os builds num job, os
// testes de tela num job por projeto do Playwright e um job final, com o nome do check
// obrigatório do ruleset, que só passa se todos os outros passaram. No GitHub, um job pulado
// conta como sucesso para um check obrigatório; por isso o job final roda sempre (if: always())
// e confere cada resultado.
// https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks#handling-skipped-but-required-checks
// https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#needs-context
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import playwright from '../../playwright.config';
import { blocoRun, ci, envDe, job, jobsDe, nomesDosPassos, passosDe } from './ler-o-ci';

const CHECK_OBRIGATORIO = 'Testes, tipos e build';
const passosDoFinal = passosDe(job('resultado'));
const scriptDoFinal = blocoRun(passosDoFinal[0] ?? '');

// Troca o texto de um job por outro, sem os padrões especiais do replace ($&, $`).
const trocarNoJob = (id: string, de: string, para: string) => {
  const texto = job(id);
  expect(texto).toContain(de);
  return ci.replace(texto, () => texto.replace(de, () => para));
};

describe('a leitura do CI pelos testes', () => {
  it('vê um passo que vem depois de um comentário fora do recuo', () => {
    const texto = job('tela');
    const escondido =
      '# comentário na coluna 0\n  # comentário com 2 espaços\n\n      - name: Passo escondido\n        run: npm run build\n';
    const trocado = ci.replace(texto, () => `${texto}${escondido}`);
    expect(nomesDosPassos(job('tela', trocado)).at(-1)).toBe('Passo escondido');
  });

  it.each([
    ['um job com comentário na linha do id', '  extra: # só o lint\n    runs-on: ubuntu-latest\n'],
    ['um job escrito numa linha só', '  extra: { runs-on: ubuntu-latest }\n'],
    ['uma chave do workflow depois dos jobs', 'env:\n  X: "1"\n'],
    ['uma linha com 3 espaços', '   steps: []\n'],
  ])('controle: falha com %s, em vez de não ver o que vem depois', (_caso, trecho) => {
    expect(() => jobsDe(`${ci}${trecho}`)).toThrow(/fora do padrão de leitura/);
  });

  it('controle: falha com um job repetido', () => {
    expect(() => jobsDe(`${ci}  tela:\n    runs-on: ubuntu-latest\n`)).toThrow(/job repetido/);
  });

  it('controle: falha com um segundo "jobs:", em vez de ler só o primeiro', () => {
    expect(() => jobsDe(`${ci}jobs:\n  outro:\n    runs-on: ubuntu-latest\n`)).toThrow(
      /mais de um "jobs:"/,
    );
  });
});

describe('jobs do CI', () => {
  it('são as verificações, a tela e o job final', () => {
    expect(Object.keys(jobsDe(ci))).toEqual(['verificar', 'tela', 'resultado']);
  });

  it('só o job final leva o nome do check obrigatório do ruleset', () => {
    expect(ci.match(/^ {4}name: .*$/gm)).toEqual([
      '    name: Verificações, unitários e builds',
      '    name: Testes de tela (${{ matrix.projeto }})',
      `    name: ${CHECK_OBRIGATORIO}`,
    ]);
    expect(job('resultado')).toMatch(new RegExp(`^ {4}name: ${CHECK_OBRIGATORIO}$`, 'm'));
  });

  it('cada job tem tempo limite, nenhum acima dos 15 minutos de antes', () => {
    const limites = Object.values(jobsDe(ci)).map((texto) =>
      Number(/^ {4}timeout-minutes: (\d+)$/m.exec(texto)?.[1]),
    );
    expect(limites).toEqual([15, 15, 5]);
  });

  it('a tela depende das verificações, que entregam os dist/ aprovados', () => {
    expect(job('tela')).toMatch(/^ {4}needs: verificar$/m);
  });

  // A instalação dos navegadores já ficou 14 minutos parada no apt e gastou o tempo do job
  // inteiro (run 51092224256). Com o tempo limite do passo, ela falha cedo, com o motivo no
  // nome do passo. Nos runs verdes, levou de 30 s a 2:41 nas verificações e de 14 s a 6:58 num
  // job de tela (run 51089207281). São 5 minutos nas verificações, onde o resto do job leva de
  // 4:30 a 6 minutos e um limite maior deixaria o job perto dos 15, e 8 na tela, onde cabe. O
  // limite já cortou uma instalação lenta, que ainda andava (run 51116821930): falha fechada.
  // https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idstepstimeout-minutes
  it.each([
    ['verificar', 'Instalar os navegadores das provas do Playwright', '5'],
    ['tela', 'Instalar o navegador deste motor', '8'],
  ])('%s: só a instalação dos navegadores tem tempo limite próprio', (id, nome, limite) => {
    const comLimite = passosDe(job(id)).flatMap((passo, i) => {
      const [, minutos] = /^ {8}timeout-minutes: (.+)$/m.exec(passo) ?? [];
      return minutos === undefined ? [] : [[nomesDosPassos(job(id))[i], minutos]];
    });
    expect(comLimite).toEqual([[nome, limite]]);
  });

  it('nenhum outro tempo limite no arquivo: os três dos jobs e os dois dos passos', () => {
    expect(ci.match(/timeout-minutes["']?\s*:/g)).toHaveLength(5);
  });
});

describe('o job final', () => {
  it('depende diretamente de todos os outros jobs, e o script espera exatamente esses', () => {
    const outros = Object.keys(jobsDe(ci)).filter((id) => id !== 'resultado');
    expect(job('resultado')).toContain(`\n    needs: [${outros.join(', ')}]\n`);
    const esperados = outros.toSorted().map((id) => `'${id}'`);
    expect(scriptDoFinal).toContain(`const ESPERADOS = [${esperados.join(', ')}];`);
  });

  it('roda sempre, mesmo com um job falho, cancelado ou pulado', () => {
    expect(job('resultado')).toMatch(/^ {4}if: always\(\)$/m);
  });

  it('não roda código do PR: um passo só, sem checkout e sem action', () => {
    expect(passosDoFinal).toHaveLength(1);
    expect(job('resultado')).not.toContain('uses:');
    expect(passosDoFinal[0]).toMatch(/^ {8}shell: node \{0\}$/m);
    expect(envDe(passosDoFinal[0] ?? '')).toEqual({ RESULTADOS: '${{ toJSON(needs) }}' });
  });
});

// O script do job final, rodado com os resultados que o GitHub passaria em toJSON(needs).
let pasta = '';
let arquivo = '';
beforeAll(() => {
  pasta = mkdtempSync(join(tmpdir(), 'job-final-'));
  arquivo = join(pasta, 'resultado');
  writeFileSync(arquivo, scriptDoFinal);
});
afterAll(() => rmSync(pasta, { recursive: true, force: true }));

function rodarOFinal(resultados: string) {
  const r = spawnSync(process.execPath, [arquivo], {
    encoding: 'utf8',
    env: { ...process.env, RESULTADOS: resultados },
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

const comResultados = (verificar: string, tela: string) =>
  JSON.stringify({
    verificar: { result: verificar, outputs: { 'soma-previa': 'a'.repeat(64) } },
    tela: { result: tela, outputs: {} },
  });

describe('a lógica do job final', () => {
  it('passa quando os dois jobs terminaram com sucesso', () => {
    const r = rodarOFinal(comResultados('success', 'success'));
    expect(r.codigo, r.saida).toBe(0);
  });

  it.each(['failure', 'cancelled', 'skipped'])('falha com a tela "%s"', (resultado) => {
    const r = rodarOFinal(comResultados('success', resultado));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`tela: ${resultado}`);
  });

  it.each(['failure', 'cancelled', 'skipped'])('falha com as verificações "%s"', (resultado) => {
    const r = rodarOFinal(comResultados(resultado, 'skipped'));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`verificar: ${resultado}`);
  });

  it('falha com um job a menos', () => {
    const r = rodarOFinal(JSON.stringify({ verificar: { result: 'success', outputs: {} } }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('esperados: tela, verificar');
  });

  it('falha com um job a mais', () => {
    const r = rodarOFinal(
      JSON.stringify({
        verificar: { result: 'success' },
        tela: { result: 'success' },
        outro: { result: 'success' },
      }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('recebidos: outro, tela, verificar');
  });

  it('falha com dois jobs, um deles com outro nome', () => {
    const r = rodarOFinal(
      JSON.stringify({ verificar: { result: 'success' }, outro: { result: 'success' } }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('recebidos: outro, verificar');
  });

  it('falha com um job sem resultado', () => {
    const r = rodarOFinal(JSON.stringify({ verificar: { result: 'success' }, tela: {} }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('tela: undefined');
  });

  it('falha com um resultado que não é texto', () => {
    const r = rodarOFinal(
      JSON.stringify({ verificar: { result: 'success' }, tela: { result: ['success'] } }),
    );
    expect(r.codigo, r.saida).toBe(1);
  });

  it.each([
    ['sem resultados', ''],
    ['com um objeto vazio', '{}'],
    ['com um JSON inválido', '{"verificar":'],
    ['com null', 'null'],
  ])('falha %s', (_caso, resultados) => {
    const r = rodarOFinal(resultados);
    expect(r.codigo, r.saida).toBe(1);
  });
});

// Os projetos do Playwright que não rodam em exatamente um job de tela, e os jobs que não são um
// projeto. O nome começa pelo motor, que é como o job sabe que navegador instalar.
function diferencasDosJobs(
  doCi: string[],
  projetos: Array<{ name?: string; use?: { browserName?: string } }>,
): string[] {
  const nomes = projetos.map(({ name = '(sem nome)' }) => name);
  return [
    ...projetos
      .filter(({ name = '', use }) => {
        const jobs = doCi.filter((projeto) => projeto === name);
        return jobs.length !== 1 || name.replace(/-[^-]*$/, '') !== use?.browserName;
      })
      .map(({ name = '(sem nome)' }) => name),
    ...doCi.filter((projeto) => !nomes.includes(projeto)),
  ];
}

const projetosDoCi = [
  ...(/^ {8}projeto:\n((?: {10}- .*\n)+)/m.exec(job('tela'))?.[1]?.matchAll(/- (.*)/g) ?? []),
].map(([, nome = '']) => nome);
const projetos = playwright.projects ?? [];

describe('projetos dos jobs de tela', () => {
  it('o CI tem um job por projeto do playwright.config.ts, os nove', () => {
    expect(projetosDoCi).toEqual([
      'chromium-celular',
      'chromium-tablet',
      'chromium-desktop',
      'firefox-celular',
      'firefox-tablet',
      'firefox-desktop',
      'webkit-celular',
      'webkit-tablet',
      'webkit-desktop',
    ]);
    expect(diferencasDosJobs(projetosDoCi, projetos)).toEqual([]);
  });

  it('controle: acusa um projeto que falta no CI', () => {
    const semUm = projetosDoCi.filter((projeto) => projeto !== 'webkit-tablet');
    expect(diferencasDosJobs(semUm, projetos)).toEqual(['webkit-tablet']);
  });

  it('controle: acusa um projeto repetido no CI', () => {
    expect(diferencasDosJobs([...projetosDoCi, 'firefox-celular'], projetos)).toEqual([
      'firefox-celular',
    ]);
  });

  it('controle: acusa um job de um projeto que a configuração não tem', () => {
    expect(diferencasDosJobs([...projetosDoCi, 'opera-celular'], projetos)).toEqual([
      'opera-celular',
    ]);
  });

  it('controle: acusa um projeto novo que o CI não roda', () => {
    const novo = { name: 'webkit-relogio', use: { browserName: 'webkit' as const } };
    expect(diferencasDosJobs(projetosDoCi, [...projetos, novo])).toEqual(['webkit-relogio']);
  });

  it('controle: acusa um projeto cujo nome não começa pelo motor', () => {
    const novo = { name: 'safari-celular', use: { browserName: 'webkit' as const } };
    expect(diferencasDosJobs([...projetosDoCi, 'safari-celular'], [...projetos, novo])).toEqual([
      'safari-celular',
    ]);
  });

  // Um exclude, um include ou um max-parallel mudaria os jobs sem mudar a lista de projetos. O
  // bloco vai até a próxima chave do job: uma linha vazia ou um comentário não o encerram,
  // como não encerram para o YAML.
  const LISTA = `        projeto:\n${projetosDoCi.map((nome) => `          - ${nome}\n`).join('')}`;
  const ESTRATEGIA = `      fail-fast: false\n      matrix:\n${LISTA}`;
  const estrategiaDe = (textoDoJob: string) =>
    /^ {4}strategy:\n((?:(?! {4}[^\s#]).*\n)*)/m.exec(textoDoJob)?.[1];

  it('um job por projeto, sem parar os outros quando um falha, e nada mais na matriz', () => {
    expect(estrategiaDe(job('tela'))).toBe(ESTRATEGIA);
  });

  it.each([
    ['um exclude', '        exclude:\n          - projeto: webkit-celular\n'],
    ['um include', '        include:\n          - projeto: chromium-celular\n'],
    ['um max-parallel', '      max-parallel: 1\n'],
    [
      'um exclude depois de uma linha vazia',
      '\n        exclude:\n          - projeto: webkit-celular\n',
    ],
    ['um max-parallel depois de uma linha vazia', '\n      max-parallel: 1\n'],
    [
      'um exclude depois de um comentário com 4 espaços',
      '    # x\n        exclude:\n          - projeto: webkit-celular\n',
    ],
    [
      'um include depois de uma linha vazia e de um comentário',
      '\n        # x\n        include:\n          - projeto: chromium-celular\n',
    ],
    [
      'um exclude depois de um comentário na coluna 0',
      '# x\n        exclude:\n          - projeto: webkit-celular\n',
    ],
  ])('controle: acusa %s na matriz', (_caso, trecho) => {
    const trocado = trocarNoJob('tela', LISTA, `${LISTA}${trecho}`);
    expect(estrategiaDe(job('tela', trocado))).toContain(trecho);
  });

  // O projeto do job vem só da matriz: nenhum passo o redefine, pelo $GITHUB_ENV ou por um env
  // próprio, com a chave escrita de qualquer jeito.
  const CHAVE_TELA_PROJETO = /TELA_PROJETO["']?[ \t]*:/g;

  it('o TELA_PROJETO vem só da matriz, no env do job de tela', () => {
    expect(ci.match(CHAVE_TELA_PROJETO)).toEqual(['TELA_PROJETO:']);
    expect(job('tela')).toMatch(/^ {6}TELA_PROJETO: \$\{\{ matrix\.projeto \}\}$/m);
    expect(job('tela')).not.toMatch(/GITHUB_ENV|GITHUB_PATH/);
  });

  it.each([
    'TELA_PROJETO: chromium-celular',
    '"TELA_PROJETO": chromium-celular',
    "'TELA_PROJETO': chromium-celular",
    'TELA_PROJETO : chromium-celular',
  ])('controle: acusa "%s" no env do passo dos testes', (linha) => {
    const env = '          TELA_DIST_PREVIA: ${{ runner.temp }}/dist-previa\n';
    const trocado = trocarNoJob('tela', env, `${env}          ${linha}\n`);
    expect(trocado.match(CHAVE_TELA_PROJETO)).toHaveLength(2);
  });

  it('cada job instala só o navegador do seu motor e roda só o seu projeto', () => {
    const blocos = passosDe(job('tela')).map(blocoRun);
    expect(blocos).toContain(
      'npx --no-install playwright install --with-deps --only-shell "${TELA_PROJETO%-*}"\n',
    );
    expect(blocos).toContain('npm run check:tela -- --project="$TELA_PROJETO"\n');
  });

  // A lista inteira: entre a conferência das somas e os testes não entra nada, nem um build.
  it('os passos de cada job de tela, na ordem', () => {
    expect(nomesDosPassos(job('tela'))).toEqual([
      'actions/checkout',
      'actions/setup-node',
      'Copiar os verificadores',
      'Baixar a prévia das fixtures aprovada',
      'Baixar a produção aprovada',
      'Instalar as dependências',
      'Gravar a soma do node_modules (pela cópia)',
      'Instalar o navegador deste motor',
      'node_modules igual ao do npm ci (pela cópia)',
      'Conferir a soma da prévia das fixtures baixada (pela cópia)',
      'node_modules igual ao do npm ci (pela cópia)',
      'Conferir a soma da produção baixada (pela cópia)',
      'Testes de tela, neste projeto',
      'Nenhum arquivo do repositório mudou',
    ]);
    expect(job('tela')).not.toContain('npm run build');
  });

  // O passo inteiro, sem os comentários: um shell próprio, uma pasta de trabalho ou uma
  // variável a mais mudariam o que roda sem mudar o comando.
  it('o passo dos testes de tela é só o comando e as duas pastas dos dist/', () => {
    const passo = passosDe(job('tela')).find((p) => p.startsWith('name: Testes de tela, '));
    expect(semComentarios(passo ?? '')).toBe(
      [
        'name: Testes de tela, neste projeto',
        '        run: |',
        '          npm run check:tela -- --project="$TELA_PROJETO"',
        '        env:',
        '          TELA_DIST_PREVIA: ${{ runner.temp }}/dist-previa',
        '          TELA_DIST_PRODUCAO: ${{ runner.temp }}/dist-producao',
      ].join('\n'),
    );
  });
});

// Um passo sem as linhas de comentário e sem as linhas vazias do fim.
function semComentarios(passo: string): string {
  return passo
    .split('\n')
    .filter((linha) => !/^\s*#/.test(linha))
    .join('\n')
    .trimEnd();
}

// O texto inteiro de cada bloco "run: |", com o shell do passo. A lista dos passos fixa o nome
// e a primeira linha; uma linha a mais (um "exit 0" antes das conferências, um chmod depois do
// a-w, uma escrita no dist/ já conferido) mudaria o que o passo faz sem mudar nenhum dos dois.
const COPIAR_OS_VERIFICADORES = [
  'cp -R scripts "$RUNNER_TEMP/verificadores"',
  'cp lighthouserc.mjs "$RUNNER_TEMP/verificadores/"',
  'chmod -R a-w "$RUNNER_TEMP/verificadores"',
  '',
].join('\n');
const GRAVAR_A_SOMA_DO_NODE_MODULES =
  'node "$RUNNER_TEMP/verificadores/node-modules.mjs" >> "$GITHUB_OUTPUT"\n';
const SOMAR_O_DIST = 'node "$RUNNER_TEMP/verificadores/soma-do-dist.mjs" >> "$GITHUB_OUTPUT"\n';
const LIGHTHOUSE = [
  'node node_modules/@lhci/cli/src/cli.js collect --config="$RUNNER_TEMP/verificadores/lighthouserc.mjs"',
  'node node_modules/@lhci/cli/src/cli.js assert --config="$RUNNER_TEMP/verificadores/lighthouserc.mjs"',
  'node "$RUNNER_TEMP/verificadores/conferir-lighthouse.mjs"',
  '',
].join('\n');
const NENHUM_ARQUIVO_MUDOU = [
  'substitutos=$(git for-each-ref refs/replace)',
  'if [ -n "$substitutos" ]; then',
  '  echo "O repositório tem refs/replace, que trocam objetos do git:"',
  '  echo "$substitutos"',
  '  exit 1',
  'fi',
  'git diff --exit-code HEAD',
  'sobra=$(git status --porcelain --untracked-files=all)',
  'if [ -n "$sobra" ]; then',
  '  echo "Arquivos novos fora do .gitignore depois das verificações:"',
  '  echo "$sobra"',
  '  exit 1',
  'fi',
  '',
].join('\n');

function blocosDe(id: string, texto = ci): string[][] {
  const nomes = nomesDosPassos(job(id, texto));
  return passosDe(job(id, texto)).flatMap((passo, i) =>
    /^ {8}run: \|$/m.test(passo)
      ? [
          [
            nomes[i] ?? '?',
            /^ {8}shell: (.+)$/m.exec(passo)?.[1] ?? '(o padrão)',
            blocoRun(passo).replace(/\n+$/, '\n'),
          ],
        ]
      : [],
  );
}

const BLOCOS_DAS_VERIFICACOES = [
  ['Copiar os verificadores', 'bash', COPIAR_OS_VERIFICADORES],
  [
    'Testes da política e dos hooks',
    'bash',
    [
      'set -o pipefail',
      `node --test --test-reporter=tap '.github/scripts/*.test.mjs' 'processo/scripts/*.test.mjs' | tee "$RUNNER_TEMP/node-test.tap"`,
      String.raw`total=$(sed -n 's/^# tests \([0-9][0-9]*\)$/\1/p' "$RUNNER_TEMP/node-test.tap")`,
      'if [ -z "$total" ] || [ "$total" -eq 0 ]; then',
      '  echo "Nenhum teste da política e dos hooks rodou."',
      '  exit 1',
      'fi',
      '',
    ].join('\n'),
  ],
  [
    'Definir a base do diff',
    'bash',
    [
      'if [ "$REF" = "refs/heads/main" ]; then base="$ANTES"; else base="origin/main"; fi',
      'sha=$(git rev-parse --verify "$base^{commit}")',
      'echo "BASE_DO_DIFF=$sha" >> "$GITHUB_ENV"',
      'echo "Base do diff: $base ($sha)"',
      '',
    ].join('\n'),
  ],
  ['Gravar a soma do node_modules (pela cópia)', 'bash', GRAVAR_A_SOMA_DO_NODE_MODULES],
  [
    'Guardar a prévia das fixtures para os testes de tela',
    'bash',
    'cp -R dist "$RUNNER_TEMP/dist-previa"\n',
  ],
  ['Somar a prévia das fixtures guardada (pela cópia)', 'bash', SOMAR_O_DIST],
  ['Lighthouse da prévia das fixtures (pela cópia)', 'bash', LIGHTHOUSE],
  [
    'Guardar a produção para os testes de tela',
    'bash',
    'cp -R dist "$RUNNER_TEMP/dist-producao"\n',
  ],
  ['Somar a produção guardada (pela cópia)', 'bash', SOMAR_O_DIST],
  ['Lighthouse da produção (pela cópia)', 'bash', LIGHTHOUSE],
  ['Nenhum arquivo do repositório mudou', 'bash', NENHUM_ARQUIVO_MUDOU],
];
const BLOCOS_DA_TELA = [
  ['Copiar os verificadores', 'bash', COPIAR_OS_VERIFICADORES],
  ['Gravar a soma do node_modules (pela cópia)', 'bash', GRAVAR_A_SOMA_DO_NODE_MODULES],
  [
    'Instalar o navegador deste motor',
    '(o padrão)',
    'npx --no-install playwright install --with-deps --only-shell "${TELA_PROJETO%-*}"\n',
  ],
  [
    'Testes de tela, neste projeto',
    '(o padrão)',
    'npm run check:tela -- --project="$TELA_PROJETO"\n',
  ],
  ['Nenhum arquivo do repositório mudou', 'bash', NENHUM_ARQUIVO_MUDOU],
];

// Cada "shell:" do arquivo, com a chave escrita de qualquer jeito.
const shellsDe = (texto: string) => [...new Set(texto.match(/shell["']?[ \t]*:.*$/gm))];

describe('os blocos de comandos', () => {
  it('das verificações são exatamente estes, com o shell de cada um', () => {
    expect(blocosDe('verificar')).toEqual(BLOCOS_DAS_VERIFICACOES);
  });

  it('da tela são exatamente estes, com o shell de cada um', () => {
    expect(blocosDe('tela')).toEqual(BLOCOS_DA_TELA);
  });

  it.each([
    [
      'uma escrita no dist/ guardado, antes da soma',
      'verificar',
      '          cp -R dist "$RUNNER_TEMP/dist-previa"\n',
      '          cp -R dist "$RUNNER_TEMP/dist-previa"\n          echo x > "$RUNNER_TEMP/dist-previa/x.html"\n',
    ],
    [
      'um exit 0 antes das conferências de "Nenhum arquivo do repositório mudou"',
      'tela',
      '        run: |\n          substitutos=$(git for-each-ref refs/replace)\n',
      '        run: |\n          exit 0\n          substitutos=$(git for-each-ref refs/replace)\n',
    ],
    [
      'a falha do git diff ignorada',
      'verificar',
      '          git diff --exit-code HEAD\n',
      '          git diff --exit-code HEAD || :\n',
    ],
    [
      'um chmod que devolve a escrita aos verificadores copiados',
      'tela',
      '          chmod -R a-w "$RUNNER_TEMP/verificadores"\n',
      '          chmod -R a-w "$RUNNER_TEMP/verificadores"\n          chmod -R a+w "$RUNNER_TEMP/verificadores"\n',
    ],
    [
      'um shell sem o -e no passo',
      'tela',
      '      - name: Nenhum arquivo do repositório mudou\n        shell: bash\n',
      '      - name: Nenhum arquivo do repositório mudou\n        shell: bash {0}\n',
    ],
  ])('controle: acusa %s', (_caso, id, de, para) => {
    const esperados = id === 'tela' ? BLOCOS_DA_TELA : BLOCOS_DAS_VERIFICACOES;
    expect(blocosDe(id, trocarNoJob(id, de, para))).not.toEqual(esperados);
  });

  // O "shell: bash" do GitHub roda com -eo pipefail; outro shell podia não rodar o comando.
  // https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idstepsshell
  it('todo shell é o bash, fora o node do job final, e nada muda o shell padrão nem a pasta', () => {
    expect(shellsDe(ci)).toEqual(['shell: bash', 'shell: node {0}']);
    expect(ci).not.toMatch(/(?:defaults|working-directory)["']?[ \t]*:/);
  });

  it.each([
    ['um shell que não roda o comando', '        shell: sh -c "exit 0" {0}\n'],
    ['o shell com a chave entre aspas', '        "shell": sh\n'],
  ])('controle: acusa %s num passo de uma linha', (_caso, linha) => {
    const passo = '      - name: Lint\n';
    expect(shellsDe(trocarNoJob('verificar', passo, `${passo}${linha}`))).toHaveLength(3);
  });

  // Um env novo num passo podia trocar o que o comando lê (NODE_OPTIONS, PATH, a base do diff).
  it('nenhum passo ganha um bloco env que não tinha', () => {
    const comEnv = (id: string) => job(id).match(/^ {8}["']?env["']?[ \t]*:/gm)?.length;
    expect([comEnv('verificar'), comEnv('tela'), comEnv('resultado')]).toEqual([29, 5, 1]);
  });

  // Com REF fixo na main, a base viraria o commit anterior ao push, e os históricos de
  // segredos e de dados pessoais e a cobertura do diff olhariam só o último push.
  it('a base do diff sai da ref e do commit anterior do push, e de nada mais', () => {
    const passo = passosDe(job('verificar')).find((p) => p.startsWith('name: Definir a base do '));
    expect(envDe(passo ?? '')).toEqual({
      REF: '${{ github.ref }}',
      ANTES: '${{ github.event.before }}',
    });
  });

  // A chave explícita do YAML ("? chave", com o valor na linha seguinte) passaria por toda
  // busca que procura "chave:".
  const CHAVE_EXPLICITA = /^\s*(?:- )?\?\s/m;

  it('nenhuma chave é escrita na forma explícita do YAML', () => {
    expect(ci).not.toMatch(CHAVE_EXPLICITA);
  });

  it.each([
    ['num job', '    ? permissions\n    : write-all\n'],
    ['num passo', '      - ? name\n        : Lint\n'],
  ])('controle: acusa a chave explícita %s', (_caso, trecho) => {
    expect(`${ci}${trecho}`).toMatch(CHAVE_EXPLICITA);
  });
});

describe('o que vale em cada job que roda código do PR', () => {
  const comCheckout = ['verificar', 'tela'];

  // O checkout inteiro: uma ref própria testaria outro commit, e não o do push.
  it('verificar: o checkout é o do commit do push, com o histórico e sem credenciais', () => {
    expect(semComentarios(passosDe(job('verificar'))[0] ?? '')).toMatch(
      /^uses: actions\/checkout@[0-9a-f]{40} # v\d+\.\d+\.\d+\n {8}with:\n {10}fetch-depth: 0\n {10}persist-credentials: false$/,
    );
  });

  it('tela: o checkout é o do commit do push, sem credenciais e sem mais nada', () => {
    expect(semComentarios(passosDe(job('tela'))[0] ?? '')).toMatch(
      /^uses: actions\/checkout@[0-9a-f]{40} # v\d+\.\d+\.\d+\n {8}with:\n {10}persist-credentials: false$/,
    );
  });

  it.each(comCheckout)(
    '%s: checkout sem credenciais e os verificadores copiados antes de tudo',
    (id) => {
      const passos = passosDe(job(id));
      expect(passos[0]).toMatch(/^uses: actions\/checkout@[0-9a-f]{40} # v/);
      expect(passos[0]).toMatch(/^ {10}persist-credentials: false$/m);
      expect(passos[1]).toMatch(/^uses: actions\/setup-node@[0-9a-f]{40} # v/);
      expect(passos[2]).toMatch(/^name: Copiar os verificadores\n/);
      expect(passos[2]).toContain('chmod -R a-w "$RUNNER_TEMP/verificadores"');
    },
  );

  it.each(comCheckout)('%s: grava a soma do node_modules logo depois do npm ci', (id) => {
    const passos = passosDe(job(id));
    const npmCi = passos.findIndex((passo) => passo.includes('run: npm ci --ignore-scripts\n'));
    expect(npmCi).toBeGreaterThan(2);
    expect(passos[npmCi + 1]).toContain(
      'node "$RUNNER_TEMP/verificadores/node-modules.mjs" >> "$GITHUB_OUTPUT"',
    );
    expect(passos[npmCi + 1]).toMatch(/^ {8}id: node-modules$/m);
  });

  it.each(comCheckout)(
    '%s: "Nenhum arquivo do repositório mudou" depois do último comando que não é pela cópia',
    (id) => {
      const passos = passosDe(job(id));
      // Depois dele, só rodam os verificadores copiados antes do código do PR.
      const comandos = passos.flatMap((passo, i) =>
        /^ {8}run: /m.test(passo) && !/^name: .*\(pela cópia\)$/m.test(passo) ? [i] : [],
      );
      const ultimo = passos[comandos.at(-1) ?? -1] ?? '';
      expect(ultimo).toMatch(/^name: Nenhum arquivo do repositório mudou\n/);
      expect(ultimo).toContain('git diff --exit-code HEAD');
      expect(ultimo).toContain('git for-each-ref refs/replace');
      expect(ultimo).toContain('git status --porcelain --untracked-files=all');
    },
  );

  it('toda action é fixada pelo SHA', () => {
    const usos = [...ci.matchAll(/uses: (.+)$/gm)].map((m) => m[1]);
    expect(usos.length).toBeGreaterThan(0);
    for (const uso of usos) expect(uso).toMatch(/^actions\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
  });

  // A chave escrita de qualquer jeito: "permissions": num job passaria por /permissions:/.
  const CHAVE_PERMISSIONS = /permissions["']?[ \t]*:/g;

  it('só lê o repositório: nenhuma permissão a mais e nenhum segredo', () => {
    expect(ci).toMatch(/^permissions:\n {2}contents: read\n\n/m);
    expect(ci.match(CHAVE_PERMISSIONS)).toHaveLength(1);
    expect(ci).not.toContain('secrets.');
    expect(ci).not.toContain('github-token');
  });

  it.each(['permissions: write-all', '"permissions": write-all', 'permissions : write-all'])(
    'controle: acusa "%s" no job de tela',
    (linha) => {
      const chave = '    runs-on: ubuntu-latest\n';
      const trocado = trocarNoJob('tela', chave, `${chave}    ${linha}\n`);
      expect(trocado.match(CHAVE_PERMISSIONS)).toHaveLength(2);
    },
  );
});

describe('os dist/ que passam das verificações à tela', () => {
  const passosDaVerificacao = passosDe(job('verificar'));
  const envios = passosDaVerificacao.filter((passo) =>
    passo.includes('uses: actions/upload-artifact@'),
  );

  it('só os dois builds com as fixtures, com um dia de retenção e os escondidos incluídos', () => {
    expect(envios.map((passo) => /^ {10}path: (.+)$/m.exec(passo)?.[1])).toEqual([
      '${{ runner.temp }}/dist-previa',
      '${{ runner.temp }}/dist-producao',
    ]);
    for (const envio of envios) {
      expect(envio).toMatch(/^ {10}retention-days: 1$/m);
      expect(envio).toMatch(/^ {10}include-hidden-files: true$/m);
      expect(envio).toMatch(/^ {10}if-no-files-found: error$/m);
      expect(envio).toMatch(/^ {10}name: dist-[a-z]+-\$\{\{ github\.run_attempt \}\}$/m);
    }
  });

  // Depois de "Nenhum arquivo do repositório mudou", só a conferência das somas e o envio: a
  // soma confere, logo antes, que o código do PR não mexeu nos dist/ guardados.
  it('são enviados só depois de todas as verificações, com a soma conferida logo antes', () => {
    expect(nomesDosPassos(job('verificar')).slice(-7)).toEqual([
      'Nenhum arquivo do repositório mudou',
      'node_modules igual ao do npm ci (pela cópia)',
      'Conferir a prévia das fixtures guardada, antes do envio (pela cópia)',
      'node_modules igual ao do npm ci (pela cópia)',
      'Conferir a produção guardada, antes do envio (pela cópia)',
      'Enviar a prévia das fixtures aos testes de tela',
      'Enviar a produção aos testes de tela',
    ]);
    const conferencias = passosDaVerificacao.slice(-5, -2).filter((_, i) => i !== 1);
    expect(conferencias.map((passo) => /^ {8}run: (.+)$/m.exec(passo)?.[1])).toEqual([
      'node "$RUNNER_TEMP/verificadores/soma-do-dist.mjs" conferir',
      'node "$RUNNER_TEMP/verificadores/soma-do-dist.mjs" conferir',
    ]);
    expect(conferencias.map(envDe)).toEqual([
      {
        PASTA_DO_DIST: '${{ runner.temp }}/dist-previa',
        SOMA_DO_DIST: '${{ steps.soma-previa.outputs.soma }}',
      },
      {
        PASTA_DO_DIST: '${{ runner.temp }}/dist-producao',
        SOMA_DO_DIST: '${{ steps.soma-producao.outputs.soma }}',
      },
    ]);
  });

  it('a soma de cada um é gravada logo depois de guardá-lo, e vai na saída do job', () => {
    for (const build of ['previa', 'producao']) {
      const guardar = passosDaVerificacao.findIndex((passo) =>
        passo.includes(`cp -R dist "$RUNNER_TEMP/dist-${build}"`),
      );
      const somar = passosDaVerificacao[guardar + 2] ?? '';
      expect(passosDaVerificacao[guardar + 1]).toContain('node-modules.mjs" conferir');
      expect(somar).toMatch(new RegExp(`^ {8}id: soma-${build}$`, 'm'));
      expect(blocoRun(somar)).toBe(
        'node "$RUNNER_TEMP/verificadores/soma-do-dist.mjs" >> "$GITHUB_OUTPUT"\n',
      );
      expect(envDe(somar)).toEqual({ PASTA_DO_DIST: `\${{ runner.temp }}/dist-${build}` });
      expect(job('verificar')).toContain(
        `      soma-${build}: \${{ steps.soma-${build}.outputs.soma }}\n`,
      );
      expect(job('verificar')).toContain(
        `      artefato-${build}: \${{ steps.artefato-${build}.outputs.artifact-id }}\n`,
      );
    }
  });

  it('cada job de tela baixa os dois pelo id e confere a soma antes de servir', () => {
    const passos = passosDe(job('tela'));
    const baixar = passos.filter((passo) => passo.includes('uses: actions/download-artifact@'));
    expect(baixar.map((passo) => /^ {10}artifact-ids: (.+)$/m.exec(passo)?.[1])).toEqual([
      '${{ needs.verificar.outputs.artefato-previa }}',
      '${{ needs.verificar.outputs.artefato-producao }}',
    ]);
    const conferencias = passos.filter((passo) =>
      passo.includes('run: node "$RUNNER_TEMP/verificadores/soma-do-dist.mjs" conferir\n'),
    );
    expect(conferencias.map(envDe)).toEqual([
      {
        PASTA_DO_DIST: '${{ runner.temp }}/dist-previa',
        SOMA_DO_DIST: '${{ needs.verificar.outputs.soma-previa }}',
      },
      {
        PASTA_DO_DIST: '${{ runner.temp }}/dist-producao',
        SOMA_DO_DIST: '${{ needs.verificar.outputs.soma-producao }}',
      },
    ]);
    const tela = passos.findIndex((passo) => blocoRun(passo).startsWith('npm run check:tela'));
    const ultimaConferencia = passos.lastIndexOf(conferencias.at(-1) ?? '');
    expect(ultimaConferencia).toBeGreaterThan(0);
    expect(tela).toBeGreaterThan(ultimaConferencia);
    expect(envDe(passos[tela] ?? '')).toEqual({
      TELA_DIST_PREVIA: '${{ runner.temp }}/dist-previa',
      TELA_DIST_PRODUCAO: '${{ runner.temp }}/dist-producao',
    });
  });
});

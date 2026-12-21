// Prova das linhas "Carregamento", "Estabilidade", "Resposta" e "JavaScript na abertura" do
// CONSTRAINTS.md:
// - o "lhci assert" de verdade, com o lighthouserc.mjs, barra cada número acima do limite;
// - o scripts/conferir-lighthouse.mjs barra uma medição que não vale (nenhum relatório,
//   endereço faltando, perfil errado, script sem compressão, medição sem carregar) e mostra
//   os números da medição que o "lhci assert" afirmou;
// - o Lighthouse de verdade, numa página ruim de propósito, acusa as quatro metas, numa porta
//   livre, para duas cópias do projeto medirem ao mesmo tempo;
// - a coleta só mede depois do "Ready on" do servidor: se ele sai antes, com qualquer código,
//   ou não fica pronto a tempo, a coleta falha.
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  closeSync,
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import configuracao from '../../lighthouserc.mjs';
import { copiarProjeto, PREVIA, PRODUCAO, type Projeto } from '../apoio/projeto';

const LHCI = resolve('node_modules/@lhci/cli/src/cli.js');
const CONFERIR = resolve('scripts/conferir-lighthouse.mjs');
const CONFIG = resolve('lighthouserc.mjs');
const SERVIDOR = resolve('scripts/servidor-do-lighthouse.mjs');
// O endereço dos relatórios montados aqui; a coleta de verdade usa uma porta livre.
const SITE = 'http://127.0.0.1:8917';
// A raiz só salta para o idioma do navegador (R-02) e não é medida: o Lighthouse terminaria
// nela em /en/. O CONSTRAINTS.md manda medir /pt/ e /en/.
const PAGINAS = ['/pt/', '/en/'];
const MEDICAO = 'https://static.cloudflareinsights.com/beacon.min.js';
const pastas: string[] = [];
const projetos: Projeto[] = [];

interface Pedido {
  url: string;
  statusCode: number;
  transferSize: number;
  resourceSize: number;
  resourceType: string;
}

const DO_SITE: Pedido = {
  url: `${SITE}/assets/ilhas.js`,
  statusCode: 200,
  transferSize: 70_000,
  resourceSize: 210_000,
  resourceType: 'Script',
};
const DA_MEDICAO: Pedido = {
  url: MEDICAO,
  statusCode: 200,
  transferSize: 10_000,
  resourceSize: 30_000,
  resourceType: 'Script',
};

interface Medida {
  caminho?: string;
  final?: string;
  fcp?: number;
  interactive?: number;
  lcp?: number;
  cls?: number;
  tbt?: number;
  scripts?: Pedido[];
  somaDosScripts?: number;
  formFactor?: string;
  throttlingMethod?: string;
  runtimeError?: { code: string; message: string };
}

// Um relatório do Lighthouse só com o que o "lhci assert" e o verificador leem.
function relatorio({
  caminho = '/pt/',
  final = caminho,
  fcp = 700,
  interactive = 900,
  lcp = 800,
  cls = 0,
  tbt = 0,
  scripts = [DO_SITE],
  somaDosScripts = scripts.reduce((soma, { transferSize }) => soma + transferSize, 0),
  formFactor = 'mobile',
  throttlingMethod = 'simulate',
  runtimeError,
}: Medida = {}) {
  const medida = (numericValue: number) => ({
    score: 1,
    scoreDisplayMode: 'numeric',
    numericValue,
  });
  return {
    lighthouseVersion: '13.8.0',
    requestedUrl: `${SITE}${caminho}`,
    finalUrl: `${SITE}${final}`,
    finalDisplayedUrl: `${SITE}${final}`,
    configSettings: { formFactor, throttlingMethod },
    ...(runtimeError ? { runtimeError } : {}),
    categories: {},
    audits: {
      'first-contentful-paint': medida(fcp),
      interactive: medida(interactive),
      'largest-contentful-paint': medida(lcp),
      'cumulative-layout-shift': medida(cls),
      'total-blocking-time': medida(tbt),
      'network-requests': { score: 1, details: { items: scripts } },
      'resource-summary': {
        score: null,
        scoreDisplayMode: 'informative',
        details: {
          items: [
            { resourceType: 'script', requestCount: scripts.length, transferSize: somaDosScripts },
            { resourceType: 'total', requestCount: scripts.length, transferSize: somaDosScripts },
          ],
        },
      },
    },
  };
}

type Relatorio = ReturnType<typeof relatorio>;

// Três medições de cada endereço, como a coleta de verdade faz.
function seisMedidas(medida: Medida = {}): Relatorio[] {
  return PAGINAS.flatMap((caminho) => [1, 2, 3].map(() => relatorio({ caminho, ...medida })));
}

// As três medições de um endereço, com os números de cada uma.
function medidasDe(caminho: string, medidas: Medida[]): Relatorio[] {
  return medidas.map((medida) => relatorio({ caminho, ...medida }));
}

// Uma porta livre agora, achada por outro processo, como a configuração faz.
function portaLivre(): number {
  return Number(
    execFileSync(process.execPath, [
      '-e',
      "const s = require('node:net').createServer().listen(0, '127.0.0.1', () => { console.log(s.address().port); s.close(); });",
    ]).toString(),
  );
}

// A configuração lida por outro processo, como o lhci lê, com as variáveis pedidas.
function configuracaoCom(env: Record<string, string>) {
  const saida = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import c from ${JSON.stringify(CONFIG)}; console.log(JSON.stringify(c.ci.collect));`,
    ],
    { env: { ...process.env, PORTA_DO_LIGHTHOUSE: '', ...env } },
  ).toString();
  return JSON.parse(saida) as { url: string[]; startServerCommand: string };
}

function pastaCom(relatorios: unknown[]): string {
  const raiz = mkdtempSync(join(tmpdir(), 'lighthouse-'));
  pastas.push(raiz);
  mkdirSync(join(raiz, '.lighthouseci'));
  // O verificador carrega o lhci do projeto, a pasta onde roda.
  symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
  relatorios.forEach((r, i) =>
    writeFileSync(join(raiz, '.lighthouseci', `lhr-${1000 + i}.json`), JSON.stringify(r)),
  );
  return raiz;
}

function rodar(cwd: string, args: string[], env: Record<string, string> = {}) {
  // Com prazo: um processo que não sai falha o teste em vez de travar a suíte.
  const r = spawnSync(process.execPath, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, CI: '', ...env },
    timeout: 120_000,
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

function afirmarMetas(relatorios: Relatorio[]) {
  return rodar(pastaCom(relatorios), [LHCI, 'assert', `--config=${CONFIG}`]);
}

function conferir(relatorios: unknown[], variaveis: Record<string, string> = PREVIA) {
  return rodar(pastaCom(relatorios), [CONFERIR], variaveis);
}

afterEach(() => {
  for (const projeto of projetos.splice(0)) projeto.remover();
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('lighthouserc.mjs', () => {
  it('tem os limites do CONSTRAINTS.md, todos como erro e na medição mediana', () => {
    const limite = (maxNumericValue: number) => [
      'error',
      { maxNumericValue, aggregationMethod: 'median-run' },
    ];
    expect(configuracao.ci.assert).toEqual({
      assertions: {
        'largest-contentful-paint': limite(2500),
        'cumulative-layout-shift': limite(0.1),
        'total-blocking-time': limite(200),
        'resource-summary:script:size': limite(102_400),
      },
    });
  });

  it('mede exatamente /pt/ e /en/ três vezes, no celular simulado, sem enviar a medição de visitas', () => {
    const { url, numberOfRuns, settings } = configuracao.ci.collect;
    const { origin } = new URL(url[0] ?? '');
    expect(url).toEqual([`${origin}/pt/`, `${origin}/en/`]);
    expect(numberOfRuns).toBe(3);
    expect(settings).toEqual({
      formFactor: 'mobile',
      throttlingMethod: 'simulate',
      onlyCategories: ['performance'],
      blockedUrlPatterns: ['https://cloudflareinsights.com/*'],
    });
  });
});

describe('lighthouserc.mjs: a porta', () => {
  it('sem PORTA_DO_LIGHTHOUSE, serve e mede numa porta livre, a mesma no servidor e nos endereços', () => {
    const { url, startServerCommand } = configuracaoCom({});
    const porta = Number(new URL(url[0] ?? '').port);
    expect(porta).toBeGreaterThan(1023);
    expect(url).toEqual(PAGINAS.map((pagina) => `http://127.0.0.1:${porta}${pagina}`));
    expect(startServerCommand).toBe(`"${process.execPath}" "${SERVIDOR}" ${porta}`);
  });

  it('com PORTA_DO_LIGHTHOUSE, usa a porta pedida', () => {
    const { url, startServerCommand } = configuracaoCom({ PORTA_DO_LIGHTHOUSE: '18917' });
    expect(url[0]).toBe('http://127.0.0.1:18917/pt/');
    expect(startServerCommand).toMatch(/ 18917$/);
  });

  it('com PORTA_DO_LIGHTHOUSE que não é porta, falha', () => {
    expect(() => configuracaoCom({ PORTA_DO_LIGHTHOUSE: '8917; rm' })).toThrow();
  });
});

describe('a coleta espera o servidor', () => {
  // Uma cópia do projeto em que o "npm run servir" é o comando pedido, e nenhum dist/.
  function projetoComServir(servir: string) {
    const projeto = copiarProjeto();
    projetos.push(projeto);
    const pacote = JSON.parse(readFileSync(join(projeto.raiz, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    pacote.scripts.servir = servir;
    projeto.escrever('package.json', JSON.stringify(pacote));
    cpSync(CONFIG, join(projeto.raiz, 'lighthouserc.mjs'));
    mkdirSync(join(projeto.raiz, 'scripts'), { recursive: true });
    cpSync(SERVIDOR, join(projeto.raiz, 'scripts/servidor-do-lighthouse.mjs'));
    return projeto;
  }

  // O "--" no fim leva as opções do npm run servir ao script, e não ao node.
  const SAI_COM_ZERO = 'node -e "process.exit(0)" --';
  const SAI_COM_TRES = 'node -e "process.exit(3)" --';
  const NUNCA_FICA_PRONTO = 'node -e "setInterval(() => {}, 1000)" --';

  // A coleta de verdade com o servidor que sai com zero, o caso que o lhci aceitava; o que
  // sai com erro o lhci já recusa, e o código dos dois está no teste seguinte.
  it('falha, sem medir, quando o servidor sai com zero antes do "Ready on"', () => {
    const projeto = projetoComServir(SAI_COM_ZERO);
    const r = rodar(projeto.raiz, [
      LHCI,
      'collect',
      '--config=lighthouserc.mjs',
      '--numberOfRuns=1',
    ]);
    expect(r.codigo, r.saida).not.toBe(0);
    // O lhci não repassa a saída do servidor que falha: mostra só o código dele.
    expect(r.saida).toContain('Command exited with code 2');
    expect(globSync('.lighthouseci/lhr-*.json', { cwd: projeto.raiz })).toEqual([]);
  }, 60_000);

  it.each([
    ['com zero', SAI_COM_ZERO, 'código 0'],
    ['com erro', SAI_COM_TRES, 'código 3'],
  ])('o servidor que sai antes do "Ready on" %s dá o código 2', (_caso, servir, codigo) => {
    const projeto = projetoComServir(servir);
    const r = rodar(projeto.raiz, [SERVIDOR, '18917']);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain(`o servidor saiu antes de ficar pronto (${codigo})`);
  });

  it('falha, sem medir, quando o servidor não fica pronto a tempo', () => {
    const projeto = projetoComServir(NUNCA_FICA_PRONTO);
    const r = rodar(projeto.raiz, [SERVIDOR, '18917'], { ESPERA_DO_SERVIDOR: '1000' });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o servidor não ficou pronto em 1 s');
  }, 30_000);

  it('no prazo, encerra o servidor inteiro, inclusive o que ele abriu, e sai', () => {
    // Um servidor que abre outro processo com a mesma saída: encerrar só o primeiro deixaria
    // o segundo vivo, segurando a saída (assim travou o CI no Linux).
    const projeto = projetoComServir('node teimoso.cjs --');
    projeto.escrever(
      'teimoso.cjs',
      [
        "const { spawn } = require('node:child_process');",
        "const neto = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'inherit' });",
        "require('node:fs').writeFileSync('neto.pid', String(neto.pid));",
        'setInterval(() => {}, 1000);',
      ].join('\n'),
    );
    // A saída num arquivo: com pipes, o spawnSync esperaria o processo que sobrou.
    const saida = openSync(join(projeto.raiz, 'saida.txt'), 'w');
    const r = spawnSync(process.execPath, [SERVIDOR, '18917'], {
      cwd: projeto.raiz,
      env: { ...process.env, ESPERA_DO_SERVIDOR: '2000' },
      stdio: ['ignore', saida, saida],
      timeout: 15_000,
      killSignal: 'SIGKILL',
    });
    closeSync(saida);
    const neto = Number(readFileSync(join(projeto.raiz, 'neto.pid'), 'utf8'));
    // O sinal leva um instante; um processo encerrado e ainda não recolhido (zumbi, "Z" no
    // /proc do Linux) conta como encerrado.
    const estaVivo = () => {
      try {
        process.kill(neto, 0);
      } catch {
        return false;
      }
      const estado = join('/proc', String(neto), 'stat');
      return !(existsSync(estado) && / Z /.test(readFileSync(estado, 'utf8')));
    };
    const limite = Date.now() + 5_000;
    while (estaVivo() && Date.now() < limite) spawnSync('sleep', ['0.1']);
    const vivo = estaVivo();
    if (vivo) process.kill(neto, 'SIGKILL');
    expect(r.status, readFileSync(join(projeto.raiz, 'saida.txt'), 'utf8')).toBe(2);
    expect(vivo).toBe(false);
  }, 30_000);

  it('a espera nunca passa da do lhci', () => {
    const projeto = projetoComServir(SAI_COM_ZERO);
    const r = rodar(projeto.raiz, [SERVIDOR, '18917'], { ESPERA_DO_SERVIDOR: '999999' });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('espera até 25 s');
  });

  it('repassa o "Ready on" e segue com o servidor', () => {
    const projeto = projetoComServir(
      'node -e "console.log(\'Ready on http://x\'); setTimeout(() => {}, 1000)" --',
    );
    const r = rodar(projeto.raiz, [SERVIDOR, '18917']);
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('Ready on http://x');
  });
});

describe('lhci assert, com o lighthouserc.mjs', () => {
  it('passa nos limites exatos', () => {
    const r = afirmarMetas(seisMedidas({ lcp: 2500, cls: 0.1, tbt: 200, somaDosScripts: 102_400 }));
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('2 URL(s), 6 total run(s)');
  });

  it.each([
    ['largest-contentful-paint', { lcp: 2501 }],
    ['cumulative-layout-shift', { cls: 0.11 }],
    ['total-blocking-time', { tbt: 201 }],
    ['resource-summary', { somaDosScripts: 102_401 }],
  ])('barra %s acima do limite', (auditoria, medida) => {
    const r = afirmarMetas(seisMedidas(medida));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(auditoria);
  });

  it('barra quando só o /en/ passa do limite', () => {
    const r = afirmarMetas([
      ...seisMedidas().slice(0, 3),
      ...seisMedidas({ caminho: '/en/', lcp: 2501 }).slice(3),
    ]);
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${SITE}/en/`);
  });
});

describe('conferir-lighthouse: medições que valem', () => {
  it('na prévia, com o script do site', () => {
    const r = conferir(seisMedidas());
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('/pt/');
    expect(r.saida).toContain('/en/');
  });

  it('na produção, com o script da medição contando nos 100 KB', () => {
    const r = conferir(seisMedidas({ scripts: [DO_SITE, DA_MEDICAO] }), PRODUCAO);
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('80000 bytes');
  });

  it('com um script pequeno, em que os cabeçalhos pesam mais que a compressão economiza', () => {
    const pequeno = {
      ...DO_SITE,
      url: `${SITE}/assets/a.js`,
      transferSize: 450,
      resourceSize: 300,
    };
    const r = conferir(seisMedidas({ scripts: [DO_SITE, pequeno] }));
    expect(r.codigo, r.saida).toBe(0);
  });
});

// O "lhci assert" afirma os limites na medição representativa de cada endereço: a mais
// perto da mediana do FCP e do tempo até a interação. A saída mostra os números dela, e não
// a mediana de cada número, que pode vir de medições diferentes.
describe('conferir-lighthouse: os números mostrados', () => {
  const TRES = [
    { fcp: 600, interactive: 800, lcp: 2400, cls: 0, tbt: 150 },
    { fcp: 700, interactive: 900, lcp: 800, cls: 0.09, tbt: 10 },
    { fcp: 800, interactive: 1000, lcp: 1000, cls: 0.02, tbt: 190 },
  ];

  it('são os da medição que o lhci assert afirmou', () => {
    const relatorios = PAGINAS.flatMap((pagina) => medidasDe(pagina, TRES));
    const r = conferir(relatorios);
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('LCP 800 ms · CLS 0.090 · TBT 10 ms');
    expect(r.saida).not.toContain('LCP 1000 ms');
  });

  it('controle: o lhci assert barra pela medição representativa, não pela mediana de cada número', () => {
    // A mediana do CLS é 0,02, mas a medição representativa tem 0,11.
    const ruins = TRES.map((medida, i) => ({ ...medida, cls: [0, 0.11, 0.02][i] ?? 0 }));
    const r = afirmarMetas(PAGINAS.flatMap((pagina) => medidasDe(pagina, ruins)));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('cumulative-layout-shift');
  });
});

describe('conferir-lighthouse: medições que não valem', () => {
  it.each([
    ['nenhum relatório', [], 'esperava 3 medições de /pt/ e veio 0'],
    ['só /pt/', seisMedidas().slice(0, 3), 'esperava 3 medições de /en/ e veio 0'],
    ['sem /pt/', seisMedidas().slice(3), 'esperava 3 medições de /pt/ e veio 0'],
    ['duas medições de /en/', seisMedidas().slice(0, 5), 'esperava 3 medições de /en/ e veio 2'],
    [
      'quatro medições de /pt/',
      [...seisMedidas(), relatorio({ caminho: '/pt/' })],
      'esperava 3 medições de /pt/ e veio 4',
    ],
    [
      'uma página a mais',
      [...seisMedidas(), relatorio({ caminho: '/outra/' })],
      'página inesperada: /outra/',
    ],
    [
      'a raiz, que só salta para o idioma (R-02)',
      [...seisMedidas(), relatorio({ caminho: '/' })],
      'página inesperada: /',
    ],
    [
      'uma medição que o Lighthouse não terminou',
      [
        ...seisMedidas().slice(0, 5),
        relatorio({
          caminho: '/en/',
          runtimeError: { code: 'NO_FCP', message: 'a página não pintou nada' },
        }),
      ],
      '/en/: o Lighthouse não terminou: a página não pintou nada',
    ],
    ['um endereço que levou a outro', seisMedidas({ final: '/outra/' }), 'terminou em /outra/'],
    ['o perfil de desktop', seisMedidas({ formFactor: 'desktop' }), 'perfil desktop'],
    ['sem rede simulada', seisMedidas({ throttlingMethod: 'provided' }), 'provided'],
    ['nenhum script do site', seisMedidas({ scripts: [] }), 'nenhum script do site'],
    [
      'o script do site com erro',
      seisMedidas({ scripts: [{ ...DO_SITE, statusCode: 404 }] }),
      'não carregou (código 404)',
    ],
    [
      'o script do site sem compressão',
      seisMedidas({ scripts: [{ ...DO_SITE, transferSize: 210_300 }] }),
      'sem compressão',
    ],
    [
      'o script do site com o tamanho transferido igual ao do arquivo',
      seisMedidas({ scripts: [{ ...DO_SITE, transferSize: 210_000 }] }),
      'sem compressão',
    ],
    [
      'a soma do Lighthouse diferente dos scripts que carregaram',
      seisMedidas({ somaDosScripts: 10 }),
      'a soma dos scripts',
    ],
    ['um arquivo que não é um relatório', [{}], 'não é um relatório'],
  ])('%s', (_caso, relatorios, motivo) => {
    const r = conferir(relatorios);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain(motivo);
  });

  it.each([
    ['ausente', [DO_SITE], 'sem o script da medição'],
    ['com erro', [DO_SITE, { ...DA_MEDICAO, statusCode: 503 }], 'não carregou (código 503)'],
    ['bloqueado', [DO_SITE, { ...DA_MEDICAO, statusCode: -1 }], 'não carregou (código -1)'],
    ['com tamanho zero', [DO_SITE, { ...DA_MEDICAO, transferSize: 0 }], 'veio com zero bytes'],
  ])('na produção, o script da medição %s', (_caso, scripts, motivo) => {
    const r = conferir(seisMedidas({ scripts }), PRODUCAO);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain(motivo);
  });

  it('na produção, o script da medição ausente numa só medição', () => {
    const boas = seisMedidas({ scripts: [DO_SITE, DA_MEDICAO] });
    const r = conferir([...boas.slice(0, 5), relatorio({ caminho: '/en/' })], PRODUCAO);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('sem o script da medição');
  });

  it('na prévia, um script de fora do site', () => {
    const r = conferir(seisMedidas({ scripts: [DO_SITE, DA_MEDICAO] }));
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain(`script de fora do site: ${MEDICAO}`);
  });

  it('sem o AMBIENTE', () => {
    const r = conferir(seisMedidas(), { AMBIENTE: '' });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('AMBIENTE');
  });
});

it('o npm run lhci coleta, afirma os limites e confere as medições, nesta ordem', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>;
  };
  expect(scripts.lhci).toBe(
    'lhci collect --config=lighthouserc.mjs && lhci assert --config=lighthouserc.mjs && node scripts/conferir-lighthouse.mjs',
  );
});

// Uma página que erra as quatro metas: JavaScript demais, que segura a primeira pintura, um
// laço que trava a página depois dela e blocos que chegam tarde e empurram o resto. São
// nove empurrões, a cada 100 ms no primeiro segundo depois do load, que o Lighthouse sempre
// grava: o CLS não depende de um só cair dentro da gravação (no CI, um empurrão único já
// ficou de fora).
const SCRIPT_RUIM = `
addEventListener('load', () => {
  const empurrar = () => {
    const bloco = document.createElement('div');
    bloco.textContent = 'Chegou depois e empurrou o resto da página para baixo. '.repeat(60);
    document.body.prepend(bloco);
  };
  for (let espera = 50; espera < 900; espera += 100) setTimeout(empurrar, espera);
  setTimeout(() => {
    const inicio = performance.now();
    while (performance.now() - inicio < 400);
  }, 300);
});
`;

it('o Lighthouse de verdade acusa as quatro metas numa página ruim', () => {
  const projeto = copiarProjeto();
  projetos.push(projeto);
  const dist = join(projeto.raiz, 'dist');
  mkdirSync(join(dist, 'pt'), { recursive: true });
  cpSync(CONFIG, join(projeto.raiz, 'lighthouserc.mjs'));
  writeFileSync(
    join(dist, 'ruim.js'),
    `${SCRIPT_RUIM}\n// ${randomBytes(900_000).toString('base64')}\n`,
  );
  writeFileSync(
    join(dist, 'pt/index.html'),
    '<!doctype html><html lang="pt-BR"><head><title>Ruim</title><meta name="viewport" content="width=device-width"><script src="/ruim.js"></script></head><body><main><h1>Página ruim</h1><p>Texto da página.</p></main></body></html>',
  );

  const porta = String(portaLivre());
  const coleta = rodar(
    projeto.raiz,
    [
      LHCI,
      'collect',
      '--config=lighthouserc.mjs',
      '--numberOfRuns=1',
      `--url=http://127.0.0.1:${porta}/pt/`,
    ],
    { PORTA_DO_LIGHTHOUSE: porta },
  );
  expect(coleta.codigo, coleta.saida).toBe(0);

  const r = rodar(projeto.raiz, [LHCI, 'assert', '--config=lighthouserc.mjs']);
  expect(r.codigo, r.saida).toBe(1);
  // O "lhci assert" guarda aqui só as afirmações que falharam.
  const falhas = JSON.parse(
    readFileSync(join(projeto.raiz, '.lighthouseci/assertion-results.json'), 'utf8'),
  ) as Array<{ auditId: string }>;
  expect(falhas.map(({ auditId }) => auditId).sort()).toEqual([
    'cumulative-layout-shift',
    'largest-contentful-paint',
    'resource-summary',
    'total-blocking-time',
  ]);
}, 90_000);

// Prova das linhas "Carregamento", "Estabilidade", "Resposta" e "JavaScript na abertura" do
// CONSTRAINTS.md:
// - o "lhci assert" de verdade, com o lighthouserc.mjs, barra cada número acima do limite;
// - o scripts/conferir-lighthouse.mjs barra uma medição que não vale (nenhum relatório,
//   endereço faltando, perfil errado, script sem compressão, medição sem carregar);
// - o Lighthouse de verdade, numa página ruim de propósito, acusa as quatro metas.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import configuracao from '../../lighthouserc.mjs';
import { copiarProjeto, PREVIA, PRODUCAO, type Projeto } from '../apoio/projeto';

const LHCI = resolve('node_modules/@lhci/cli/src/cli.js');
const CONFERIR = resolve('scripts/conferir-lighthouse.mjs');
const CONFIG = resolve('lighthouserc.mjs');
const SITE = 'http://127.0.0.1:8917';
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
  lcp?: number;
  cls?: number;
  tbt?: number;
  scripts?: Pedido[];
  somaDosScripts?: number;
  formFactor?: string;
  throttlingMethod?: string;
}

// Um relatório do Lighthouse só com o que o "lhci assert" e o verificador leem.
function relatorio({
  caminho = '/pt/',
  final = caminho,
  lcp = 800,
  cls = 0,
  tbt = 0,
  scripts = [DO_SITE],
  somaDosScripts = scripts.reduce((soma, { transferSize }) => soma + transferSize, 0),
  formFactor = 'mobile',
  throttlingMethod = 'simulate',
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
    categories: {},
    audits: {
      'first-contentful-paint': medida(700),
      interactive: medida(900),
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
  return ['/pt/', '/pt/', '/pt/', '/en/', '/en/', '/en/'].map((caminho) =>
    relatorio({ caminho, ...medida }),
  );
}

function pastaCom(relatorios: unknown[]): string {
  const raiz = mkdtempSync(join(tmpdir(), 'lighthouse-'));
  pastas.push(raiz);
  mkdirSync(join(raiz, '.lighthouseci'));
  relatorios.forEach((r, i) =>
    writeFileSync(join(raiz, '.lighthouseci', `lhr-${1000 + i}.json`), JSON.stringify(r)),
  );
  return raiz;
}

function rodar(cwd: string, args: string[], env: Record<string, string> = {}) {
  const r = spawnSync(process.execPath, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, CI: '', ...env },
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

  it('mede /pt/ e /en/ três vezes, no celular simulado, sem enviar a medição de visitas', () => {
    const { url, numberOfRuns, settings } = configuracao.ci.collect;
    expect(url).toEqual([`${SITE}/pt/`, `${SITE}/en/`]);
    expect(numberOfRuns).toBe(3);
    expect(settings).toEqual({
      formFactor: 'mobile',
      throttlingMethod: 'simulate',
      onlyCategories: ['performance'],
      blockedUrlPatterns: ['https://cloudflareinsights.com/*'],
    });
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
});

describe('conferir-lighthouse: medições que não valem', () => {
  it.each([
    ['nenhum relatório', [], 'esperava 3 medições de /pt/ e veio 0'],
    ['só /pt/', seisMedidas().slice(0, 3), 'esperava 3 medições de /en/ e veio 0'],
    ['duas medições de /en/', seisMedidas().slice(0, 5), 'esperava 3 medições de /en/ e veio 2'],
    ['uma página a mais', [...seisMedidas(), relatorio({ caminho: '/' })], 'página inesperada: /'],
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
// quatro empurrões, em momentos diferentes: o CLS não depende de um só cair dentro do que o
// Lighthouse grava (no CI, um empurrão único já ficou de fora).
const SCRIPT_RUIM = `
addEventListener('load', () => {
  const empurrar = () => {
    const bloco = document.createElement('div');
    bloco.textContent = 'Chegou depois e empurrou o resto da página para baixo. '.repeat(60);
    document.body.prepend(bloco);
  };
  for (const espera of [50, 150, 300, 600]) setTimeout(empurrar, espera);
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

  const coleta = rodar(projeto.raiz, [
    LHCI,
    'collect',
    '--config=lighthouserc.mjs',
    '--numberOfRuns=1',
    `--url=${SITE}/pt/`,
  ]);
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

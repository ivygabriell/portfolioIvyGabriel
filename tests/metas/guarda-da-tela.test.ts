// Prova de que os testes de tela falham quando devem (CONSTRAINTS.md, "Testes de tela" e o
// piso): cada caso roda o Playwright de verdade, com a configuração do projeto, sobre um
// teste escrito aqui numa pasta temporária em test-results/. Os testes de tela não podem
// marcar a própria falha como esperada (test.fail é proibido), então a prova fica aqui.
// O navegador é sempre o Chromium sem janela, e a página é respondida pelo próprio teste:
// nada vai à rede.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const CLI = resolve('node_modules/@playwright/test/cli.js');
const pastas: string[] = [];

afterEach(() => {
  for (const pasta of pastas.splice(0)) rmSync(pasta, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

interface Caso {
  teste: string;
  // O caminho do teste dentro da pasta temporária, que faz de pasta dos testes. O relator só
  // exige a marca da guarda em tela/ e em seguranca/ (os testes de tela).
  arquivo?: string;
  // Outros arquivos da pasta temporária, pelo caminho: apoios que o teste importa.
  apoios?: Record<string, string>;
  // Os projetos do playwright.config.ts que entram, pelo nome; o resto sai.
  projetos?: string[];
  // Um projeto a mais, que não acha nenhum teste.
  projetoVazio?: boolean;
  // Os arquivos que o relator exige em cada projeto (o padrão é o próprio caso).
  obrigatorios?: string[];
  // Argumentos a mais na linha de comando do Playwright.
  argumentos?: string[];
  variaveis?: Record<string, string>;
}

// Roda o Playwright com a configuração do projeto, trocando só a pasta dos testes, a
// preparação global (estes casos não usam os builds: fica só a que exige o relator) e os
// projetos.
function rodar({
  teste,
  arquivo = 'caso.spec.ts',
  apoios = {},
  projetos = ['chromium-celular'],
  projetoVazio = false,
  obrigatorios = [arquivo],
  argumentos = [],
  variaveis = {},
}: Caso) {
  mkdirSync('test-results', { recursive: true });
  const pasta = mkdtempSync(resolve('test-results/meta-tela-'));
  pastas.push(pasta);
  for (const [caminho, conteudo] of Object.entries({ ...apoios, [arquivo]: teste })) {
    mkdirSync(dirname(join(pasta, caminho)), { recursive: true });
    writeFileSync(join(pasta, caminho), conteudo);
  }
  writeFileSync(
    join(pasta, 'playwright.config.ts'),
    `import base from '${resolve('playwright.config.ts')}';
const escolhidos = (base.projects ?? []).filter((p) => ${JSON.stringify(projetos)}.includes(p.name));
export default {
  ...base,
  testDir: '.',
  testMatch: '**/caso.spec.ts',
  globalSetup: '${resolve('tests/apoio/relator-presente.ts')}',
  outputDir: './saida',
  reporter: [['list'], ['${resolve('tests/apoio/relator-da-tela.ts')}', { obrigatorios: ${JSON.stringify(obrigatorios)} }]],
  projects: ${projetoVazio} ? [...escolhidos, { name: 'vazio', testMatch: 'nenhum.spec.ts' }] : escolhidos,
};
`,
  );
  const r = spawnSync(
    process.execPath,
    [CLI, 'test', '-c', join(pasta, 'playwright.config.ts'), ...argumentos],
    {
      encoding: 'utf8',
      env: { ...process.env, CI: '1', FORCE_COLOR: '0', ...variaveis },
    },
  );
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

const TELA = `import { test } from '${resolve('tests/apoio/tela.ts')}';`;
const PLAYWRIGHT = `import { test } from '@playwright/test';`;

// Uma página com a CSP do site, respondida pelo route; o corpo varia por caso.
function pagina(corpo: string): string {
  return `${TELA}
test('abre a página', async ({ page }) => {
  await page.route('http://site.test/', (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'text/html',
      headers: { 'content-security-policy': "default-src 'none'" },
      body: '<!doctype html><html lang="pt-BR"><title>caso</title>${corpo}</html>',
    }),
  );
  await page.goto('http://site.test/');
});
`;
}

// Uma página limpa com a CSP do site e, depois dela, a última ação do teste.
function paginaEDepois(acao: string): string {
  return `${TELA}
test('abre a página e age', async ({ page }) => {
  await page.route('http://site.test/', (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'text/html',
      headers: { 'content-security-policy': "default-src 'none'" },
      body: '<!doctype html><html lang="pt-BR"><title>caso</title><main>limpa</main></html>',
    }),
  );
  await page.goto('http://site.test/');
  ${acao}
});
`;
}

// O Firefox não abre fora do CI nesta máquina (issue #54): fora dele, a meta roda nos outros dois.
const MOTORES_DA_META = process.env.CI
  ? ['chromium-celular', 'firefox-celular', 'webkit-celular']
  : ['chromium-celular', 'webkit-celular'];

describe('a guarda da tela', () => {
  it('controle: passa numa página limpa', () => {
    const r = rodar({ teste: pagina('<main>limpa</main>') });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });

  it('faz o teste falhar com uma violação da CSP que ninguém consumiu', () => {
    const r = rodar({ teste: pagina('<script>document.title = 1</script>') });

    expect(r.codigo, r.saida).toBe(1);
    // A mensagem exata do erro: o trecho de código que o Playwright imprime também tem a frase.
    expect(r.saida).toContain('Error: violações da CSP');
    expect(r.saida).toContain('1 failed');
  });

  it('faz o teste falhar com uma violação da CSP na última ação, sem espera', () => {
    const r = rodar({
      teste: paginaEDepois(`await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'document.title = 2';
    document.body.append(script);
  });`),
      projetos: MOTORES_DA_META,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: violações da CSP');
    expect(r.saida).toContain(`${MOTORES_DA_META.length} failed`);
  });

  it('faz o teste falhar com uma violação da CSP num setTimeout(0) da última ação', () => {
    const r = rodar({
      teste: paginaEDepois(`await page.evaluate(() => {
    setTimeout(() => {
      const script = document.createElement('script');
      script.textContent = 'document.title = 3';
      document.body.append(script);
    }, 0);
  });`),
      projetos: MOTORES_DA_META,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: violações da CSP');
    expect(r.saida).toContain(`${MOTORES_DA_META.length} failed`);
  });

  it('faz o teste falhar com um erro no console', () => {
    const r = rodar({
      teste: `${TELA}
test('abre a página', async ({ page }) => {
  await page.evaluate(() => console.error('erro de prova'));
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: erros no console');
  });

  it('não dá outra chance ao teste que falhou, no CI', () => {
    const r = rodar({ teste: pagina('<script>document.title = 1</script>') });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).not.toMatch(/retry #1/i);
  });
});

// Um erro no console, que chega à guarda antes da linha seguinte, e depois uma forma de tirar
// o erro da guarda por dentro. O caso roda sem lint e sem tsc, como um teste que passasse por
// eles: prova a execução.
function erroNoConsoleEDepois(saida: string): string {
  return `${TELA}
test('esconde o erro', async ({ page, context, guarda }) => {
  await Promise.all([
    context.waitForEvent('console'),
    page.evaluate(() => console.error('erro escondido')),
  ]);
  ${saida}
  void guarda;
});
`;
}

describe('a guarda da tela, contra as saídas na execução', () => {
  it.each([
    ['esvaziar a lista por guarda["avisos"]', "guarda['avisos'].console.length = 0;"],
    ['trocar o método na instância', 'guarda.errosNoConsole = () => [];'],
    ['trocar o método no protótipo', 'Object.getPrototypeOf(guarda).errosNoConsole = () => [];'],
    [
      'trocar o método com defineProperty',
      "Object.defineProperty(guarda, 'errosNoConsole', { value: () => [] });",
    ],
  ])('o erro no console fica na guarda depois de %s', (_forma, saida) => {
    const r = rodar({ teste: erroNoConsoleEDepois(saida) });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: erros no console');
  });

  it('faz o teste falhar quando o teste tira o ouvinte do console', () => {
    const r = rodar({
      teste: `${TELA}
test('tira o ouvinte', async ({ page, context }) => {
  context.removeAllListeners('console');
  await page.evaluate(() => console.error('erro sem ouvinte'));
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: ouvinte da guarda em console');
  });

  it('faz o teste falhar quando o teste tira o ouvinte dos erros da página', () => {
    const r = rodar({
      teste: `${TELA}
test('tira o ouvinte', async ({ page, context }) => {
  for (const ouvinte of context.listeners('weberror')) context.off('weberror', ouvinte);
  await page.evaluate(() => setTimeout(() => { throw new Error('erro sem ouvinte'); }));
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: ouvinte da guarda em weberror');
  });

  it('a violação da CSP chega à guarda mesmo quando um script para o evento', () => {
    const r = rodar({
      teste: `${TELA}
test('para o evento', async ({ page, context }) => {
  await context.addInitScript(() => {
    window.addEventListener('securitypolicyviolation', (evento) => evento.stopImmediatePropagation(), { capture: true });
  });
  await page.route('http://site.test/', (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'text/html',
      headers: { 'content-security-policy': "default-src 'none'" },
      body: '<!doctype html><html lang="pt-BR"><title>caso</title><script>document.title = 1</script></html>',
    }),
  );
  await page.goto('http://site.test/');
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: violações da CSP');
  });
});

describe('o relator da tela', () => {
  it('controle: passa quando todos os projetos rodam', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}\ntest('roda', () => {});\n`,
      projetos: ['chromium-celular', 'chromium-tablet'],
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('2 passed');
  });

  it('falha a execução quando um projeto roda zero testes', () => {
    const r = rodar({ teste: `${PLAYWRIGHT}\ntest('roda', () => {});\n`, projetoVazio: true });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('projeto sem nenhum teste rodado: vazio');
  });

  it('falha a execução quando um teste é pulado pelo contexto', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}\ntest('pula', ({}, info) => { info.skip(); });\n`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('teste que não rodou: chromium-celular › caso.spec.ts › pula');
  });
});

// Cada teste de tela termina com exatamente uma marca da guarda, que o fim do fixture anota
// depois das três afirmações. Sem ela, a guarda foi trocada ou não rodou.
describe('o relator da tela e a marca da guarda', () => {
  it('controle: passa quando a guarda conferiu o teste de tela', () => {
    const r = rodar({ teste: pagina('<main>limpa</main>'), arquivo: 'tela/caso.spec.ts' });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });

  it('falha a execução quando o teste troca a guarda no test.use', () => {
    const r = rodar({
      teste: `${TELA}
test.use({ guarda: [async ({}, use) => use({}), { auto: true }] });
test('troca a guarda', async ({ page }) => {
  await page.evaluate(() => console.error('erro sem guarda'));
});
`,
      arquivo: 'tela/caso.spec.ts',
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(
      'teste sem exatamente uma marca da guarda (0): chromium-celular › tela/caso.spec.ts › troca a guarda',
    );
  });

  it.each(['tela/caso.spec.ts', 'seguranca/caso.spec.ts', 'seguranca/pasta/caso.spec.ts'])(
    'falha a execução com o test de @playwright/test em %s',
    (arquivo) => {
      const r = rodar({ teste: `${PLAYWRIGHT}\ntest('sem guarda', () => {});\n`, arquivo });

      expect(r.codigo, r.saida).toBe(1);
      expect(r.saida).toContain(
        `teste sem exatamente uma marca da guarda (0): chromium-celular › ${arquivo} › sem guarda`,
      );
    },
  );

  it('falha a execução quando o teste anota uma marca a mais', () => {
    const r = rodar({
      teste: `${TELA}
test('forja a marca', async ({}, info) => {
  info.annotations.push({ type: 'guarda-da-tela', description: 'conferida' });
});
`,
      arquivo: 'tela/caso.spec.ts',
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(
      'teste sem exatamente uma marca da guarda (2): chromium-celular › tela/caso.spec.ts › forja a marca',
    );
  });

  it('não exige a marca fora dos testes de tela', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}\ntest('sem guarda', () => {});\n`,
      arquivo: 'outra/caso.spec.ts',
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });
});

// Ciclo 2 das revisões do PR #91: as formas que ainda tiravam um teste da guarda, ou
// derrubavam o relator, na execução. Cada caso passava no 6e49849.
const SEM_A_GUARDA = 'test.use({ guarda: [async ({}, use) => use({}), { auto: true }] });';
const ERRO_NO_CONSOLE = "await page.evaluate(() => console.error('erro escondido'));";

// Uma página do site (o endereço que a preparação global daria), respondida pelo route.
function paginaDoSite(cabecalhos: string, corpo = '<main>limpa</main>'): string {
  return `await page.route('http://site.test/**', (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'text/html',
      headers: ${cabecalhos},
      body: '<!doctype html><html lang="pt-BR"><title>caso</title>${corpo}</html>',
    }),
  );`;
}
const COM_CSP = `{ 'content-security-policy': "default-src 'none'" }`;
const SITE = { TELA_ENDERECO_PREVIA: 'http://site.test' };

describe('o relator da tela, contra a marca na declaração', () => {
  it('reprova o teste declarado num apoio, pelo arquivo do spec', () => {
    const r = rodar({
      teste: "import { declarar } from '../fixtures/casos-fora';\ndeclarar();\n",
      arquivo: 'tela/caso.spec.ts',
      apoios: {
        'fixtures/casos-fora.ts': `${PLAYWRIGHT}
export function declarar(): void {
  test('declarado num apoio', async ({ page }) => {
    ${ERRO_NO_CONSOLE}
  });
}
`,
      },
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(
      'teste sem exatamente uma marca da guarda (0): chromium-celular › tela/caso.spec.ts › declarado num apoio',
    );
  });

  it.each([
    [
      'no test(), com o texto montado',
      `test('troca a guarda', { annotation: { type: 'guarda-' + 'da-tela', description: 'conferida' } }, async ({ page }) => {\n  ${ERRO_NO_CONSOLE}\n});`,
      'troca a guarda',
    ],
    [
      'no describe()',
      `test.describe('grupo', { annotation: { type: 'guarda-da-tela', description: 'conferida' } }, () => {\n  test('troca a guarda', async ({ page }) => {\n    ${ERRO_NO_CONSOLE}\n  });\n});`,
      'grupo › troca a guarda',
    ],
    [
      'pela constante importada',
      `import { MARCA_DA_GUARDA } from '${resolve('tests/apoio/relator-da-tela.ts')}';\ntest('troca a guarda', { annotation: MARCA_DA_GUARDA }, async ({ page }) => {\n  ${ERRO_NO_CONSOLE}\n});`,
      'troca a guarda',
    ],
  ])('reprova a marca escrita na declaração, %s', (_forma, corpo, titulo) => {
    const r = rodar({
      teste: `${TELA}\n${SEM_A_GUARDA}\n${corpo}\n`,
      arquivo: 'tela/caso.spec.ts',
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(
      `teste com a marca da guarda na declaração: chromium-celular › tela/caso.spec.ts › ${titulo}`,
    );
  });
});

describe('a guarda da tela, contra o ciclo 2 das revisões', () => {
  // As afirmações do fim da guarda não passam pelo expect do teste: um expect.extend que
  // troca as afirmações dele não cala a guarda.
  it.each([
    ['o toEqual', 'toEqual', 'Error: erros no console'],
    ['o toBe', 'toBe', 'Error: erros no console'],
    ['o toContain', 'toContain', 'Error: erros no console'],
  ])('não se cala com um expect.extend que troca %s', (_forma, afirmacao, erro) => {
    const r = rodar({
      teste: `import { expect, test } from '${resolve('tests/apoio/tela.ts')}';
expect.extend({
  ${afirmacao}() {
    return { pass: true, message: () => '' };
  },
});
test('troca a afirmação', async ({ page }) => {
  ${ERRO_NO_CONSOLE}
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(erro);
  });

  it.each([
    [
      'pelo browser com outro nome',
      'browser: navegador',
      'const pagina = await navegador.newPage();',
      '',
    ],
    [
      'pelo browser() do contexto da página',
      'page',
      "const navegador = page.context().browser();\n  if (!navegador) throw new Error('sem navegador');\n  const pagina = await navegador.newPage();",
      '',
    ],
    [
      'por um apoio',
      'browser',
      'const contexto = await abrir(browser);\n  const pagina = await contexto.newPage();',
      "import { abrir } from '../apoio/outro';\n",
    ],
  ])('falha com uma página em outro contexto, %s', (_forma, fixture, abrirAPagina, importar) => {
    const r = rodar({
      teste: `${importar}${TELA}
test('outra página', async ({ ${fixture} }) => {
  ${abrirAPagina}
  await pagina.evaluate(() => console.error('erro fora da guarda'));
  await pagina.close();
});
`,
      arquivo: 'tela/caso.spec.ts',
      apoios: {
        'apoio/outro.ts':
          "import type { Browser } from '@playwright/test';\nexport const abrir = (navegador: Browser) => navegador.newContext();\n",
      },
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: contextos fora da guarda');
  });

  it.each([
    [
      'o console.error trocado pela página',
      "await page.addInitScript(() => { console.error = () => undefined; });\n  await page.goto('http://site.test/');\n  " +
        ERRO_NO_CONSOLE,
      'Error: erros no console',
    ],
    [
      'o evento error cancelado pela página',
      "await page.addInitScript(() => window.addEventListener('error', (evento) => evento.preventDefault()));\n  await page.goto('http://site.test/');\n  await page.evaluate(() => { setTimeout(() => { throw new Error('erro cancelado'); }); });",
      'Error: erros da página',
    ],
    [
      'a rejeição cancelada pela página',
      "await page.addInitScript(() => window.addEventListener('unhandledrejection', (evento) => evento.preventDefault()));\n  await page.goto('http://site.test/');\n  await page.evaluate(() => { void Promise.reject(new Error('rejeição cancelada')); });",
      'Error: erros da página',
    ],
    [
      'o aviso da guarda apagado antes da página',
      "await page.addInitScript(() => { Reflect.set(window, '__guardaDaTelaViolacao', undefined); });\n  await page.goto('http://site.test/');\n  await page.evaluate(() => {\n    const script = document.createElement('script');\n    script.textContent = 'document.title = 2';\n    document.body.append(script);\n  });",
      'Error: violações da CSP',
    ],
    [
      'o aviso da guarda trocado depois da página',
      "await page.goto('http://site.test/');\n  await page.evaluate(() => {\n    Reflect.set(window, '__guardaDaTelaViolacao', () => undefined);\n    const script = document.createElement('script');\n    script.textContent = 'document.title = 2';\n    document.body.append(script);\n  });",
      'Error: violações da CSP',
    ],
  ])('acusa %s', (_forma, acao, erro) => {
    const r = rodar({
      teste: `${TELA}
test('cala a página', async ({ page }) => {
  ${paginaDoSite(COM_CSP)}
  ${acao}
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(erro);
  });

  it('falha com uma página do site sem o cabeçalho da CSP', () => {
    const r = rodar({
      teste: `${TELA}
test('tira a CSP', async ({ page }) => {
  ${paginaDoSite('{}')}
  await page.goto('http://site.test/');
});
`,
      variaveis: SITE,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: páginas do site sem a CSP');
  });

  it('controle: passa com a página do site com o cabeçalho da CSP', () => {
    const r = rodar({
      teste: `${TELA}
test('com a CSP', async ({ page }) => {
  ${paginaDoSite(COM_CSP)}
  await page.goto('http://site.test/');
});
`,
      variaveis: SITE,
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });

  it('o consumir falha fora dos controles da guarda', () => {
    const r = rodar({
      teste: `import { consumir } from '${resolve('tests/apoio/consumir.ts')}';
${TELA}
test('consome por fora', async ({ page, guarda }) => {
  ${ERRO_NO_CONSOLE}
  await guarda.esperarAvisos();
  consumir(guarda, 'console', /./);
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: o consumir é só dos controles da guarda');
  });

  it('o paginaNaoEncontrada recusa uma resposta que não é a navegação de uma página', () => {
    const r = rodar({
      teste: `${TELA}
test('resposta falsa', async ({ page, guarda }) => {
  await page.route('http://site.test/**', (rota) =>
    rota.request().url().endsWith('.png')
      ? rota.fulfill({ status: 404, body: '' })
      : rota.fulfill({
          status: 200,
          contentType: 'text/html',
          headers: { 'content-security-policy': "default-src 'self'" },
          body: '<!doctype html><html lang="pt-BR"><title>caso</title><img alt="" src="/falta.png"></html>',
        }),
  );
  guarda.paginaNaoEncontrada({ status: () => 404, url: () => 'http://site.test/falta.png' });
  await page.goto('http://site.test/');
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('a resposta é a navegação de uma página do contexto');
  });

  it('o aviso do 404 liberado vale só para a página daquela navegação', () => {
    const r = rodar({
      teste: `${TELA}
test('outra página', async ({ page, context, guarda }) => {
  await context.route('http://site.test/**', (rota) =>
    rota.request().url().endsWith('/nao-existe')
      ? rota.fulfill({ status: 404, contentType: 'text/html', headers: { 'content-security-policy': "default-src 'self'" }, body: '<!doctype html><html lang="pt-BR"><title>404</title></html>' })
      : rota.fulfill({
          status: 200,
          contentType: 'text/html',
          headers: { 'content-security-policy': "default-src 'self'" },
          body: '<!doctype html><html lang="pt-BR"><title>caso</title><img alt="" src="/nao-existe"></html>',
        }),
  );
  guarda.paginaNaoEncontrada(await page.goto('http://site.test/nao-existe'));
  const outra = await context.newPage();
  await outra.goto('http://site.test/');
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: erros no console');
  });
});

describe('o relator da tela, contra as saídas', () => {
  it('falha a execução quando um teste só passa na nova tentativa pedida no arquivo', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}
test.describe.configure({ retries: 1 });
test('passa na segunda', ({}, info) => {
  if (info.retry === 0) throw new Error('primeira tentativa');
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('1 flaky');
    expect(r.saida).toContain(
      'teste com nova tentativa: chromium-celular › caso.spec.ts › passa na segunda',
    );
  });

  it('falha a execução quando um teste é marcado para falhar', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}\ntest('marcado', () => { test.fail(); throw new Error('falha esperada'); });\n`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(
      'teste que não espera passar: chromium-celular › caso.spec.ts › marcado',
    );
  });

  it('falha a execução quando um projeto não roda um arquivo obrigatório', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}\ntest('roda', () => {});\n`,
      projetos: ['chromium-celular', 'firefox-celular'],
      obrigatorios: ['caso.spec.ts'],
      // O --project deixa o firefox-celular de fora, e o motor nem chega a abrir.
      argumentos: ['--project', 'chromium-celular'],
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('projeto que não rodou caso.spec.ts: firefox-celular');
  });

  it('controle: passa quando cada projeto roda os arquivos obrigatórios', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}\ntest('roda', () => {});\n`,
      projetos: ['chromium-celular', 'chromium-tablet'],
      obrigatorios: ['caso.spec.ts'],
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('2 passed');
  });

  it('o relator posto pela linha de comando, sem opções, exige os obrigatórios do projeto', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}\ntest('roda', () => {});\n`,
      argumentos: [`--reporter=list,${resolve('tests/apoio/relator-da-tela.ts')}`],
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('projeto que não rodou tela/guarda.spec.ts: chromium-celular');
  });

  it('a execução não começa com a lista de obrigatórios vazia', () => {
    const r = rodar({ teste: `${PLAYWRIGHT}\ntest('roda', () => {});\n`, obrigatorios: [] });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('a lista de arquivos obrigatórios do relator da tela está vazia');
    expect(r.saida).not.toContain('1 passed');
  });

  it('a execução não começa quando a linha de comando tira o relator', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}\ntest('roda', () => {});\n`,
      argumentos: ['--reporter=list'],
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('o relator da tela não está nesta execução');
    expect(r.saida).not.toContain('1 passed');
  });
});

describe('a configuração no CI', () => {
  it('recusa um teste isolado esquecido', () => {
    const r = rodar({
      teste: `${PLAYWRIGHT}\ntest.only('isolado', () => {});\ntest('outro', () => {});\n`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain("'.only' is not allowed");
  });
});

describe('erros da ferramenta', () => {
  it('o sem rastro falha, com o motivo, quando o script da medição não carrega', () => {
    const r = rodar({
      teste: `import { afirmarQueAMedicaoRodou, SCRIPT_DA_MEDICAO } from '${resolve('tests/apoio/medicao.ts')}';
${TELA}
test('mede', async ({ page }) => {
  await page.route('http://site.test/', (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'text/html',
      body: \`<!doctype html><html lang="pt-BR"><title>caso</title><script src="\${SCRIPT_DA_MEDICAO}"></script></html>\`,
    }),
  );
  await page.route(SCRIPT_DA_MEDICAO, (rota) => rota.abort('failed'));
  const carga = page.waitForRequest(SCRIPT_DA_MEDICAO);
  await page.goto('http://site.test/');
  await afirmarQueAMedicaoRodou(carga, []);
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: o script da medição não carregou da rede: net::ERR_FAILED');
  });

  it('falha quando o navegador não abre', () => {
    const vazia = mkdtempSync(resolve('test-results/meta-sem-navegador-'));
    pastas.push(vazia);

    const r = rodar({
      teste: pagina('<main>limpa</main>'),
      variaveis: { PLAYWRIGHT_BROWSERS_PATH: vazia },
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain("Executable doesn't exist");
  });
});

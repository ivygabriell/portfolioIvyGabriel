// Ciclo 2 das revisões do PR #91 (issue #82): as formas que ainda tiravam um teste da guarda
// da tela, ou derrubavam o relator, na execução. Como em guarda-da-tela.test.ts, cada caso roda
// o Playwright de verdade sobre um teste escrito numa pasta temporária; nada vai à rede.
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apagarPastas, PLAYWRIGHT, rodar, TELA } from './rodar-a-guarda';

afterEach(() => {
  apagarPastas();
  vi.unstubAllEnvs();
});

// Cada caso passava no 6e49849.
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

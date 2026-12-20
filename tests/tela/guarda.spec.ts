// Controles positivos da guarda de tests/apoio/tela.ts, nos nove projetos: cada tipo de
// problema é acusado em cada motor. Cada teste consome só o aviso que afirmou; o
// tests/metas/guarda-da-tela.test.ts prova que a guarda faz o teste falhar quando ninguém
// o consome.
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test, type Guarda } from '../apoio/tela';

// Os três motores também escrevem no console o bloqueio da CSP de um código rodado pelo
// teste; a guarda vigia o evento e o console.
function consumirOBloqueioNoConsole(guarda: Guarda): void {
  guarda.consumir('console', /Content[- ]Security[- ]Policy/);
}

function inserirScriptEmLinha(texto: string): void {
  const script = document.createElement('script');
  script.textContent = texto;
  document.body.append(script);
}

test.beforeEach(async ({ page }) => {
  await page.goto(`${enderecoDe('previa')}/pt/`);
  await expect(page.getByRole('button', { name: 'Ilha de prova' })).toBeVisible();
});

test('acusa uma imagem de outro domínio, que a CSP bloqueia', async ({ page, guarda }) => {
  await page.evaluate(() => {
    const imagem = document.createElement('img');
    imagem.src = 'https://rastro.test/pixel.png';
    imagem.alt = '';
    document.body.append(imagem);
  });

  await expect.poll(() => guarda.violacoes).toEqual([expect.stringMatching(/^img-src /)]);
  guarda.consumir('violacoes', /^img-src /);
  consumirOBloqueioNoConsole(guarda);
});

test('acusa um script em linha, que a CSP bloqueia', async ({ page, guarda }) => {
  await page.evaluate(inserirScriptEmLinha, 'document.title = "em linha"');

  await expect.poll(() => guarda.violacoes).toEqual([expect.stringMatching(/^script-src/)]);
  await expect(page).not.toHaveTitle('em linha');
  guarda.consumir('violacoes', /^script-src/);
  consumirOBloqueioNoConsole(guarda);
});

test('a ida e volta pega, sem espera, a violação de um setTimeout(0) da última ação', async ({
  page,
  guarda,
}) => {
  await page.evaluate(() => {
    setTimeout(() => {
      const script = document.createElement('script');
      script.textContent = 'document.title = "tarde"';
      document.body.append(script);
    }, 0);
  });

  await guarda.esperarAvisos();

  expect(guarda.violacoes).toEqual([expect.stringMatching(/^script-src/)]);
  guarda.consumir('violacoes', /^script-src/);
  consumirOBloqueioNoConsole(guarda);
});

test('acusa um erro no console', async ({ page, guarda }) => {
  await page.evaluate(() => console.error('erro de prova no console'));

  await expect
    .poll(() => guarda.errosNoConsole())
    .toEqual([expect.stringContaining('erro de prova no console')]);
  guarda.consumir('console', /^erro de prova no console /);
});

test('acusa um erro não tratado da página', async ({ page, guarda }) => {
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error('erro de prova da página');
    });
  });

  await expect
    .poll(() => guarda.errosDaPagina)
    .toEqual([expect.stringContaining('erro de prova da página')]);
  guarda.consumir('errosDaPagina', /erro de prova da página/);
});

// Quantos avisos do 404 cada motor escreve no console ao abrir a página não encontrada.
// Observado no CI, run 50659964954 (commit 8d3ae05), nos três tamanhos: o Chromium e o WebKit
// escrevem um; o Firefox não escreve nenhum. Por isso o filtro fica provado no Chromium, no
// WebKit e em tests/metas/aviso-do-404.test.ts, e no Firefox o teste afirma que não há aviso.
// Se um motor mudar, o teste acusa.
const AVISOS_DO_404_POR_MOTOR: Record<string, number> = { chromium: 1, webkit: 1, firefox: 0 };

test('aceita o aviso do 404 da página afirmada como não encontrada', async ({
  page,
  guarda,
  browserName,
}) => {
  expect(Object.keys(AVISOS_DO_404_POR_MOTOR), 'motores da tabela do aviso do 404').toContain(
    browserName,
  );
  const naoEncontrada = `${enderecoDe('previa')}/nao-existe`;
  guarda.paginaNaoEncontrada(await page.goto(naoEncontrada));
  await guarda.esperarAvisos();

  // O que chegou ao console antes do filtro: sem o aviso, o filtro não teria o que retirar,
  // e o teste passaria sem provar nada.
  const aviso = {
    texto: expect.stringMatching(/^Failed to load resource: .*\b404\b/),
    endereco: naoEncontrada,
  };
  expect(guarda.console).toEqual(
    Array.from({ length: AVISOS_DO_404_POR_MOTOR[browserName] ?? 0 }, () => aviso),
  );
  expect(guarda.errosNoConsole()).toEqual([]);
});

test('consumir retira só o que casa com o padrão e falha se nada casar', async ({
  page,
  guarda,
}) => {
  await page.evaluate(() => {
    const imagem = document.createElement('img');
    imagem.src = 'https://rastro.test/pixel.png';
    imagem.alt = '';
    document.body.append(imagem);
  });
  await page.evaluate(inserirScriptEmLinha, 'document.title = "em linha"');
  await expect
    .poll(() => guarda.violacoes)
    .toEqual([expect.stringMatching(/^img-src /), expect.stringMatching(/^script-src/)]);

  expect(() => guarda.consumir('violacoes', /^font-src /)).toThrow(/casam com/);
  guarda.consumir('violacoes', /^img-src /);

  expect(guarda.violacoes).toEqual([expect.stringMatching(/^script-src/)]);
  guarda.consumir('violacoes', /^script-src/);
  consumirOBloqueioNoConsole(guarda);
});

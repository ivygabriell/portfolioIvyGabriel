// Controles positivos da guarda de tests/apoio/tela.ts, nos nove projetos: cada tipo de
// problema é acusado em cada motor. Cada teste consome só o aviso que afirmou; o
// tests/metas/guarda-da-tela.test.ts prova que a guarda faz o teste falhar quando ninguém
// o consome.
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, semOAvisoDo404, test, type Guarda } from '../apoio/tela';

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

test('aceita o aviso do 404 da página afirmada como não encontrada', async ({ page, guarda }) => {
  guarda.paginaNaoEncontrada(await page.goto(`${enderecoDe('previa')}/nao-existe`));
  await guarda.esperarAvisos();

  expect(guarda.errosNoConsole()).toEqual([]);
});

test('o aviso do 404 só sai da página afirmada, e só com o texto do navegador', () => {
  const aviso = 'Failed to load resource: the server responded with a status of 404 (Not Found)';
  const naoEncontrada = 'http://site.test/nao-existe';
  const outroArquivo = 'http://site.test/assets/sumiu.js';

  const erros = semOAvisoDo404(
    [
      { texto: aviso, endereco: naoEncontrada },
      { texto: 'Erro qualquer com 404 no meio', endereco: naoEncontrada },
      { texto: aviso, endereco: outroArquivo },
    ],
    new Set([naoEncontrada]),
  );

  expect(erros).toEqual([
    `Erro qualquer com 404 no meio (${naoEncontrada})`,
    `${aviso} (${outroArquivo})`,
  ]);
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

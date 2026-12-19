// Controles positivos da guarda de tests/apoio/tela.ts, nos nove projetos: cada tipo de
// problema é acusado em cada motor. Cada teste consome só o aviso que afirmou; o
// tests/metas/guarda-da-tela.test.ts prova que a guarda faz o teste falhar quando ninguém
// o consome.
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test, type Guarda } from '../apoio/tela';

// O Chromium e o WebKit também escrevem o bloqueio da CSP no console; o Firefox só dispara
// o evento, que é o que a guarda vigia em todos.
function consumirOBloqueioNoConsole(guarda: Guarda, motor: string): void {
  if (motor !== 'firefox') guarda.consumir('console', /Content Security Policy/);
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

test('acusa uma imagem de outro domínio, que a CSP bloqueia', async ({
  page,
  guarda,
  browserName,
}) => {
  await page.evaluate(() => {
    const imagem = document.createElement('img');
    imagem.src = 'https://rastro.test/pixel.png';
    imagem.alt = '';
    document.body.append(imagem);
  });

  await expect.poll(() => guarda.violacoes).toEqual([expect.stringMatching(/^img-src /)]);
  guarda.consumir('violacoes', /^img-src /);
  consumirOBloqueioNoConsole(guarda, browserName);
});

test('acusa um script em linha, que a CSP bloqueia', async ({ page, guarda, browserName }) => {
  await page.evaluate(inserirScriptEmLinha, 'document.title = "em linha"');

  await expect.poll(() => guarda.violacoes).toEqual([expect.stringMatching(/^script-src/)]);
  await expect(page).not.toHaveTitle('em linha');
  guarda.consumir('violacoes', /^script-src/);
  consumirOBloqueioNoConsole(guarda, browserName);
});

test('a ida e volta pega, sem espera, a violação de um setTimeout(0) da última ação', async ({
  page,
  guarda,
  browserName,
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
  consumirOBloqueioNoConsole(guarda, browserName);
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

test('só aceita o aviso do 404 da página afirmada como não encontrada', async ({
  page,
  guarda,
}) => {
  const aviso = 'Failed to load resource: the server responded with a status of 404 (Not Found)';
  const naoEncontrada = `${enderecoDe('previa')}/nao-existe`;
  const outroArquivo = `${enderecoDe('previa')}/assets/sumiu.js`;
  guarda.console.push({ texto: `${aviso} 404`, endereco: naoEncontrada });
  guarda.console.push({ texto: `Erro qualquer com 404 no meio`, endereco: naoEncontrada });
  guarda.console.push({ texto: aviso, endereco: outroArquivo });

  guarda.paginaNaoEncontrada(await page.goto(naoEncontrada));

  expect(guarda.errosNoConsole()).toEqual([
    `Erro qualquer com 404 no meio (${naoEncontrada})`,
    `${aviso} (${outroArquivo})`,
  ]);
  guarda.consumir('console', /^Erro qualquer com 404 no meio /);
  guarda.consumir('console', /^Failed to load resource: .*\/assets\/sumiu\.js\)$/);
  guarda.consumir('console', /^Failed to load resource: .*\/nao-existe\)$/);
});

test('consumir retira só o que casa com o padrão e falha se nada casar', ({ guarda }) => {
  guarda.violacoes.push('img-src bloqueou a', 'script-src bloqueou b');

  expect(() => guarda.consumir('violacoes', /^font-src /)).toThrow(/casam com/);
  guarda.consumir('violacoes', /^img-src /);

  expect(guarda.violacoes).toEqual(['script-src bloqueou b']);
  guarda.consumir('violacoes', /^script-src /);
});

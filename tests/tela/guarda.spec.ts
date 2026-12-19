// Controles positivos da guarda de tests/apoio/tela.ts, nos nove projetos: cada tipo de
// problema é acusado em cada motor. O tests/metas/guarda-da-tela.test.ts prova que a guarda
// faz o teste falhar quando ninguém a esvazia.
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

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
  guarda.esvaziar();
});

test('acusa um script em linha, que a CSP bloqueia', async ({ page, guarda }) => {
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'document.title = "em linha"';
    document.body.append(script);
  });

  await expect.poll(() => guarda.violacoes).toEqual([expect.stringMatching(/^script-src/)]);
  await expect(page).not.toHaveTitle('em linha');
  guarda.esvaziar();
});

test('acusa um erro no console', async ({ page, guarda }) => {
  await page.evaluate(() => console.error('erro de prova no console'));

  await expect
    .poll(() => guarda.errosNoConsole())
    .toEqual([expect.stringContaining('erro de prova no console')]);
  guarda.esvaziar();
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
  guarda.esvaziar();
});

test('só aceita o aviso do 404 da página afirmada como não encontrada', async ({
  page,
  guarda,
}) => {
  const aviso = 'Failed to load resource: the server responded with a status of 404 (Not Found)';
  const naoEncontrada = `${enderecoDe('previa')}/nao-existe`;
  guarda.console.push({ texto: aviso, endereco: naoEncontrada });
  guarda.console.push({ texto: aviso, endereco: `${enderecoDe('previa')}/assets/sumiu.js` });

  guarda.paginaNaoEncontrada(await page.goto(naoEncontrada));

  expect(guarda.errosNoConsole()).toEqual([`${aviso} (${enderecoDe('previa')}/assets/sumiu.js)`]);
  guarda.esvaziar();
});

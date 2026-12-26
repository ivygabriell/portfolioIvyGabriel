// Os olhos dos bots na passagem de uma seção para outra (R-38): quando uma sai, a outra continua a
// seguir o ponteiro (#233), e a que entra pelo foco do teclado olha para ele (#240). Os outros casos
// são conferidos em src/bots/olhos.test.tsx, e os olhos de cada seção, no arquivo dela.
import type { Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

// Certificações é a seção logo antes do Contato. O data-anima diz se ela está na tela.
const CONTATO = 'section[aria-labelledby="contato"]';
const certificacoesNaTela = (pagina: Page) => pagina.locator('.certificacoes[data-anima]');

// Quanto o meio dos dois olhos do Contato está à direita do meio da seção: piscar não muda isso.
const paraADireita = (pagina: Page) =>
  pagina.locator(CONTATO).evaluate((raiz) => {
    const meio = (item: Element) => {
      const { x, width } = item.getBoundingClientRect();
      return x + width / 2;
    };
    const dosOlhos = [...raiz.querySelectorAll('[data-olho]')].map(meio);
    return dosOlhos.reduce((soma, um) => soma + um, 0) / dosOlhos.length - meio(raiz);
  });

test('quando a seção de cima sai da tela, os olhos do Contato continuam a seguir o ponteiro', async ({
  page,
}) => {
  // Numa tela mais alta que o Contato, a seção de cima não sai sem o rodapé entrar.
  const largura = page.viewportSize()?.width ?? 0;
  await page.setViewportSize({ width: largura, height: 640 });
  await page.goto(`${enderecoDe('previa')}/pt/`);
  const contato = page.locator(CONTATO);

  // 1. O alto das opções do Contato a 100 px do fim da tela: os olhos das duas seções se movem. Para a
  // direita, porque sem ponteiro nenhum eles já olham a primeira opção, à esquerda.
  await contato.scrollIntoViewIfNeeded();
  await expect(contato.getByRole('button')).toBeVisible();
  const opcoes = contato.locator('.contato-rosto');
  await opcoes.evaluate((rosto) => {
    const { top } = rosto.getBoundingClientRect();
    scrollBy({ top: top - innerHeight + 100, behavior: 'instant' });
  });
  await expect(certificacoesNaTela(page), 'controle: as duas estão na tela').toHaveCount(1);
  await page.mouse.move(largura - 5, 5);
  await expect.poll(() => paraADireita(page), 'olham para a direita').toBeGreaterThan(5);
  // A entrada do Contato desloca a seção: só depois dela as posições valem.
  await expect(opcoes, 'a subida acabou').not.toHaveAttribute('data-sobe');

  // 2. O Contato perto do alto da tela: a de cima sai. O bot do rodapé não pode ter entrado, porque
  // ele ligaria os ouvintes de novo e esconderia o defeito.
  await contato.evaluate((secao) => {
    scrollBy({ top: secao.getBoundingClientRect().top - 60, behavior: 'instant' });
  });
  await expect(certificacoesNaTela(page), 'controle: a de cima saiu').toHaveCount(0);
  await expect(
    page.locator('.rodape-topo[data-pulando="true"]'),
    'controle: o bot do rodapé está fora',
  ).toHaveCount(0);

  // 3. O ponteiro vai para a esquerda, e os olhos vão com ele.
  await page.mouse.move(5, 5);
  await expect.poll(() => paraADireita(page), 'olham para a esquerda').toBeLessThan(-5);
});

// Quanto os olhos de Quem constrói estão abaixo do meio dos bots, em partes do tamanho deles.
const paraBaixo = (pagina: Page) =>
  pagina.locator('section[aria-labelledby="quem-constroi"]').evaluate((raiz) => {
    const bots = [...raiz.querySelectorAll('[data-bot]')].map((bot) => {
      const { y, height } = bot.getBoundingClientRect();
      const olhos = [...bot.querySelectorAll('[data-olho]')].map((olho) => {
        const caixa = olho.getBoundingClientRect();
        return caixa.y + caixa.height / 2;
      });
      return (olhos.reduce((soma, um) => soma + um, 0) / olhos.length - y) / height - 0.5;
    });
    return bots.reduce((soma, um) => soma + um, 0) / bots.length;
  });

test('a seção que entra na tela pelo foco do teclado olha para ele, e não para o ponteiro antigo', async ({
  page,
  browserName,
}) => {
  // Baixa o bastante para o Ecossistema, que não tem bots, ocupar a tela sozinho.
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 400 });
  await page.goto(`${enderecoDe('previa')}/pt/`);
  const ecossistema = page.locator('section[aria-labelledby="ecossistema"]');
  const obra = page.locator('section[aria-labelledby="quem-constroi"]');
  const derrubar = obra.getByRole('button');

  // 1. O ponteiro no alto da tela, com os bots nela: os olhos vão para cima.
  // O botão só existe depois que o código da seção chega.
  await obra.evaluate((secao) => secao.scrollIntoView({ behavior: 'instant' }));
  await expect(derrubar).toBeVisible();
  await derrubar.evaluate((botao) => botao.scrollIntoView({ block: 'end', behavior: 'instant' }));
  // Antes ele passa por baixo: sem ponteiro nenhum, os bots já olham para cima, para a letra.
  await page.mouse.move(9, 390);
  await page.mouse.move(5, 395);
  await expect.poll(() => paraBaixo(page), 'olham para baixo').toBeGreaterThan(0.01);
  await page.mouse.move(5, 5);
  await expect.poll(() => paraBaixo(page), 'olham para o ponteiro').toBeLessThan(-0.05);

  await expect(
    ecossistema.locator('[data-bot]'),
    'controle: o Ecossistema não tem bots, e este teste depende disso',
  ).toHaveCount(0);

  // 2. No Ecossistema, nenhuma seção com bots está na tela: a de cima está fora, e os olhos da de baixo
  // param, de frente. Quando a rolagem acaba, Projetos pode fechar e mudar tudo de lugar: rola de novo.
  await expect(async () => {
    await ecossistema.evaluate((secao) => {
      const { top, height } = secao.getBoundingClientRect();
      scrollBy({ top: top + (height - innerHeight) / 2, behavior: 'instant' });
    });
    expect(await page.locator('.projetos-lista[data-anima]').count(), 'Projetos na tela').toBe(0);
    expect(Math.abs(await paraBaixo(page)), 'olhos de frente').toBeLessThan(0.01);
  }).toPass({ timeout: 10_000 });
  // O foco no título, que não aparece, diz de onde o Tab sai.
  await ecossistema.locator('h2').evaluate((titulo) => titulo.focus({ preventScroll: true }));

  // 3. O Tab leva ao botão da seção, que fica embaixo dos bots. No Safari, é com Option que ele passa
  // pelos links e botões.
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(derrubar).toBeFocused();
  await expect.poll(() => paraBaixo(page), 'olham para o botão com foco').toBeGreaterThan(0.04);
});

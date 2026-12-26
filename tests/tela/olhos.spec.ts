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

test('a seção que entra na tela pelo foco do teclado olha para ele, e não para o ponteiro antigo', async ({
  page,
  browserName,
}) => {
  // Baixa o bastante para o vão entre Certificações e as opções do Contato ocupar a tela.
  const largura = page.viewportSize()?.width ?? 0;
  await page.setViewportSize({ width: largura, height: 280 });
  await page.goto(`${enderecoDe('previa')}/pt/`);
  const contato = page.locator(CONTATO);
  const opcoes = contato.locator('.contato-rosto');
  const copiar = contato.getByRole('button');

  // 1. O ponteiro à direita, com os olhos do Contato na tela. Ele se mexe a cada leitura, porque só
  // conta depois que a seção começa a ouvir.
  await contato.scrollIntoViewIfNeeded();
  await expect(copiar).toBeVisible();
  await opcoes.evaluate((rosto) => rosto.scrollIntoView({ behavior: 'instant' }));
  await expect
    .poll(async () => {
      await page.mouse.move(largura - 9, 9);
      await page.mouse.move(largura - 5, 5);
      return paraADireita(page);
    }, 'olham para o ponteiro')
    .toBeGreaterThan(5);
  await expect(opcoes, 'a subida acabou').not.toHaveAttribute('data-sobe');
  // Depois de um clique, o foco só conta com uma tecla: é a do passo 3 que precisa chegar.
  await page.mouse.click(largura - 5, 5);

  // 2. No e-mail, nenhuma seção com bots está na tela: a de cima está parada, e os olhos do Contato,
  // de frente. O que está acima pode mudar de altura quando a rolagem acaba: aí, rola de novo.
  await expect(async () => {
    await opcoes.evaluate((rosto) => {
      const fimDaDeCima = document.querySelector('.certificacoes')?.getBoundingClientRect().bottom;
      if (fimDaDeCima === undefined) throw new Error('sem Certificações');
      const meio = (fimDaDeCima + rosto.getBoundingClientRect().top) / 2;
      scrollBy({ top: meio - innerHeight / 2, behavior: 'instant' });
    });
    expect(await certificacoesNaTela(page).count(), 'Certificações na tela').toBe(0);
    expect(Math.abs(await paraADireita(page)), 'Contato de frente').toBeLessThan(1);
  }).toPass({ timeout: 10_000 });
  await contato.locator('.contato-email').evaluate((link: HTMLElement) => {
    link.focus({ preventScroll: true });
  });

  // 3. O Tab leva à primeira opção, à esquerda. No Safari, é com Option que ele passa pelos links e
  // botões.
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(copiar).toBeFocused();
  await expect.poll(() => paraADireita(page), 'olham para o botão com foco').toBeLessThan(-5);
});

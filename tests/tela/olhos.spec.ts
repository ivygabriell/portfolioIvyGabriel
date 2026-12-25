// Os olhos dos bots com duas seções na tela (R-38): quando uma sai, a outra continua a seguir o
// ponteiro (#233). O toque e o foco, e a cena sem ouvinte nenhum, são conferidos em
// src/bots/olhos.test.tsx, e os olhos de cada seção, no arquivo dela.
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
  // ele traria um ouvinte novo e esconderia o defeito.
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

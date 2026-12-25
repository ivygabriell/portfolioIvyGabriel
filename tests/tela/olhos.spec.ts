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

  // 1. O começo do Contato no meio da tela: as duas seções aparecem, e os olhos das duas se movem.
  await contato.scrollIntoViewIfNeeded();
  await expect(contato.getByRole('button')).toBeVisible();
  await contato.evaluate((secao) => {
    const { top } = secao.getBoundingClientRect();
    scrollBy({ top: top - innerHeight / 2, behavior: 'instant' });
  });
  await expect(certificacoesNaTela(page), 'controle: as duas estão na tela').toHaveCount(1);
  await page.mouse.move(5, 5);
  await expect.poll(() => paraADireita(page), 'olham para a esquerda').toBeLessThan(-5);

  // 2. O fim do Contato no fim da tela: a de cima sai.
  await contato.evaluate((secao) => secao.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await expect(certificacoesNaTela(page), 'controle: a de cima saiu').toHaveCount(0);

  // 3. O ponteiro vai para a direita, e os olhos vão com ele.
  await page.mouse.move(largura - 5, 5);
  await expect.poll(() => paraADireita(page), 'olham para a direita').toBeGreaterThan(5);
});

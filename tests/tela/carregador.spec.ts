// O carregador das seções no navegador (R-36), com a única seção que já tem ilha: o arquivo dela só
// é pedido quando ela chega a uma tela de distância, também com movimento reduzido, e sem ele a
// seção continua completa. As regras de cada caso estão em src/ilhas/carregador.test.tsx.
import type { Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
const ARQUIVO = /\/assets\/Contato\.ilha-[\w-]+\.js$/;
const contato = (pagina: Page) => pagina.locator('section[aria-labelledby="contato"]');

function anotarPedidos(pagina: Page): string[] {
  const pedidos: string[] = [];
  pagina.on('request', (pedido) => {
    if (ARQUIVO.test(pedido.url())) pedidos.push(pedido.url());
  });
  return pedidos;
}

// Numa janela baixa, o contato começa a mais de uma tela do topo em qualquer largura.
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 360, height: 500 });
});

for (const reducedMotion of ['no-preference', 'reduce'] as const)
  test(`com movimento ${reducedMotion}, o arquivo só é pedido perto da seção, e ela responde`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    const pedidos = anotarPedidos(page);
    await page.goto(`${site()}/pt/`, { waitUntil: 'load' });
    // As ilhas da abertura já montaram: o carregador já olhou a distância de cada seção.
    await expect(page.locator('.menu[data-estado]')).toBeVisible();
    await page.evaluate(
      () => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))),
    );
    expect(pedidos, 'longe da seção').toEqual([]);

    await contato(page).scrollIntoViewIfNeeded();
    await contato(page).getByRole('button', { name: 'Copiar e-mail' }).click();

    await expect(contato(page).getByRole('status')).toHaveAttribute('data-resultado', /copiado$/);
    expect(pedidos, 'uma vez só').toHaveLength(1);
  });

test('controle: a página que abre no contato pede o arquivo logo', async ({ page }) => {
  const pedidos = anotarPedidos(page);
  await page.goto(`${site()}/pt/#contato`);

  await expect.poll(() => pedidos.length).toBe(1);
});

test('se o arquivo não chega, a seção continua completa', async ({ page }) => {
  let pedidos = 0;
  // Sem resposta: a seção espera, e nada quebra.
  await page.route(ARQUIVO, () => {
    pedidos += 1;
  });
  // Sem esperar o load: no Firefox, um import() sem resposta que começa antes dele o segura.
  await page.goto(`${site()}/pt/#contato`, { waitUntil: 'domcontentloaded' });

  await expect.poll(() => pedidos).toBe(1);
  await expect(contato(page).getByRole('link', { name: 'contato@exemplo.test' })).toBeVisible();
  await expect(contato(page).getByRole('link', { name: 'LinkedIn' })).toBeVisible();
  await expect(contato(page).getByRole('button')).toHaveCount(0);
});

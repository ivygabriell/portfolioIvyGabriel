// A medida da página no navegador (design-system.md, "Medida da página"): a unidade do desenho em
// cada largura e o menor texto. A rolagem de lado, o cabeçalho e os alvos estão em
// tests/tela/estrutura.spec.ts, e o que cada seção faz com a unidade, no arquivo dela.
import type { Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

// As larguras de cada projeto: cada motor confere todas, uma vez só.
type Tamanho = 'celular' | 'tablet' | 'desktop';
function doProjeto<T>(casos: Record<Tamanho, T>): T {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return casos[tamanho];
}

// Parada: tudo o que o HTML do build traz está à vista.
async function abrirParada(pagina: Page): Promise<void> {
  await pagina.emulateMedia({ reducedMotion: 'reduce' });
  await pagina.goto(`${enderecoDe('previa')}/pt/`);
  await pagina.evaluate(() => document.fonts.ready);
}

test('a unidade é 1% da largura até 999 px e, dali em diante, 15% menor, até 1440 (#236)', async ({
  page,
}) => {
  await abrirParada(page);

  for (const [width, unidade] of doProjeto<readonly (readonly [number, number])[]>({
    celular: [
      [320, 3.2],
      [360, 3.6],
      [999, 9.99],
    ],
    tablet: [
      [768, 7.68],
      [1000, 8.5],
      [1001, 8.5085],
    ],
    desktop: [
      [1280, 10.88],
      [1440, 12.24],
      [1920, 12.24],
    ],
  })) {
    await page.setViewportSize({ width, height: 800 });
    const medida = await page.evaluate(() => {
      const regua = document.createElement('div');
      Object.assign(regua.style, { position: 'fixed', width: 'calc(100 * var(--u))' });
      document.body.append(regua);
      const cem = regua.getBoundingClientRect().width;
      regua.remove();
      return cem / 100;
    });

    // O Firefox arredonda a unidade a 1/60 de px antes da conta.
    expect(Math.abs(medida - unidade), `${width} px: ${medida}`).toBeLessThan(1 / 60);
  }
});

test.describe('o menor texto tem 12 px', () => {
  // Só o que se lê: o texto dentro das ilustrações é enfeite.
  const menores = (pagina: Page) =>
    pagina.evaluate(() => {
      const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const tamanhos: Record<string, number> = {};
      let lidos = 0;
      while (textos.nextNode()) {
        const texto = textos.currentNode.textContent?.trim();
        const dono = textos.currentNode.parentElement;
        if (!texto || !dono?.checkVisibility() || dono.closest('[aria-hidden="true"], script'))
          continue;
        lidos += 1;
        const tamanho = parseFloat(getComputedStyle(dono).fontSize);
        if (tamanho < 12) tamanhos[texto] = tamanho;
      }
      return { lidos: lidos > 50, tamanhos };
    });

  test('em toda largura', async ({ page }) => {
    await abrirParada(page);
    for (const width of doProjeto({
      celular: [320, 360, 999],
      tablet: [768, 1000, 1001],
      desktop: [1280, 1440, 1920],
    })) {
      await page.setViewportSize({ width, height: 800 });
      expect(await menores(page), `${width} px`).toEqual({ lidos: true, tamanhos: {} });
    }
  });

  test('controle: acusa um texto de 11 px', async ({ page }) => {
    await abrirParada(page);
    await page
      .locator('.secao-frase')
      .first()
      .evaluate((frase: HTMLElement) => {
        frase.style.fontSize = '11px';
      });

    expect(Object.values((await menores(page)).tamanhos)).toEqual([11]);
  });
});

// design-system.md, "Alvo de toque": 44 px ou mais, também onde a unidade é a menor do
// desktop.
test('as opções do Contato têm 44 px de altura', async ({ page }) => {
  await page.setViewportSize({
    width: doProjeto({ celular: 360, tablet: 1000, desktop: 1280 }),
    height: 800,
  });
  await abrirParada(page);
  const altos = await page
    .locator('.contato-botao')
    .filter({ visible: true })
    .evaluateAll((opcoes) => opcoes.map((opcao) => opcao.getBoundingClientRect().height));

  expect(altos.length, 'há o que conferir').toBeGreaterThan(1);
  for (const alto of altos) expect(alto).toBeGreaterThanOrEqual(44);
});

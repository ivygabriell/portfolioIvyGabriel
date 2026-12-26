// A página não encontrada no navegador (R-30): o desenho do catálogo ("404"), parado, e o texto que
// cabe na tela com o espaçamento da WCAG 1.4.12. O código 404, o idioma e a volta ao início, com e
// sem JavaScript, estão em idiomas.spec.ts; o axe, em acessibilidade.spec.ts; os alvos de toque e a
// letra grande, em estrutura.spec.ts.
import type { Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test, type Guarda } from '../apoio/tela';

const site = () => enderecoDe('previa');

// Cada projeto roda um caso diferente, como em tests/tela/estrutura.spec.ts.
type Tamanho = 'celular' | 'tablet' | 'desktop';
function doProjeto<T>(casos: Record<Tamanho, T>): T {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return casos[tamanho];
}

async function abrir(pagina: Page, guarda: Guarda, caminho = '/pt/nao-existe'): Promise<void> {
  guarda.paginaNaoEncontrada(await pagina.goto(`${site()}${caminho}`));
  await pagina.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(
    await pagina.evaluate(() => document.fonts.check('900 16px Figtree')),
    'a letra do site carregou',
  ).toBe(true);
}

// Uma regra a mais na folha do site, pelo CSSOM: um <style> novo a CSP bloquearia.
async function acrescentarRegra(pagina: Page, regra: string): Promise<void> {
  await pagina.evaluate((texto) => {
    const folha = document.styleSheets[0];
    if (!folha) throw new Error('a página não tem a folha do site');
    folha.insertRule(texto, folha.cssRules.length);
  }, regra);
}

/** O lugar de cada parte do desenho e do texto na tela. */
function medir(pagina: Page) {
  return pagina.evaluate(() => {
    const caixa = (seletor: string, qual = 0) => {
      const elemento = document.querySelectorAll(seletor)[qual];
      if (!elemento) throw new Error(`não há ${seletor}`);
      const { left, right, top, bottom, width, height } = elemento.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      return { left, right, top, bottom, width, height, x, y };
    };
    return {
      primeiro: caixa('.nao-encontrada-numero > span', 0),
      bot: caixa('.nao-encontrada-numero svg'),
      ultimo: caixa('.nao-encontrada-numero > span', 1),
      olhoEsquerdo: caixa('.nao-encontrada-numero path', 0),
      olhoDireito: caixa('.nao-encontrada-numero path', 1),
      frase: caixa('h1'),
      voltar: caixa('.nao-encontrada-voltar'),
      projetos: caixa('.nao-encontrada-projetos'),
    };
  });
}

/** Os quatros são do tamanho do bot, com até um décimo a mais: juntos, leem-se como um número. */
function afirmarOMesmoTamanho({ primeiro, bot, ultimo }: Awaited<ReturnType<typeof medir>>): void {
  for (const quatro of [primeiro, ultimo]) {
    expect(quatro.height).toBeGreaterThanOrEqual(bot.height);
    expect(quatro.height).toBeLessThanOrEqual(bot.height * 1.1);
  }
}

test.describe('o desenho', () => {
  test('o bot fica no meio dos quatros, do tamanho do catálogo', async ({ page, guarda }) => {
    await abrir(page, guarda);
    const medidas = await medir(page);
    const { primeiro, bot, ultimo } = medidas;

    // 33% da largura da tela no celular; no desktop, 31 unidades do desenho.
    expect(bot.width).toBeCloseTo(doProjeto({ celular: 118.8, tablet: 253.4, desktop: 337.3 }), 0);
    expect(primeiro.right).toBeLessThanOrEqual(bot.left + 1);
    expect(bot.right).toBeLessThanOrEqual(ultimo.left + 1);
    expect(Math.abs(bot.y - primeiro.y)).toBeLessThanOrEqual(bot.height * 0.05);
    afirmarOMesmoTamanho(medidas);
  });

  // O contorno do bot é da cor da página: com ele, o zero ficaria menor que os quatros.
  test('o bot não tem contorno', async ({ page, guarda }) => {
    await abrir(page, guarda);

    await expect(page.locator('.nao-encontrada-numero circle')).toHaveCSS(
      'stroke',
      'rgba(0, 0, 0, 0)',
    );
  });

  // Quem ouve não recebe os quatros, e o axe não os confere.
  test('os quatros têm o traço grosso e não são da cor do fundo', async ({ page, guarda }) => {
    await abrir(page, guarda);
    const fundo = await page
      .locator('body')
      .evaluate((corpo) => getComputedStyle(corpo).backgroundColor);
    const quatros = page.locator('.nao-encontrada-numero > span');

    expect(fundo).toMatch(/^rgb\(/);
    await expect(quatros).toHaveCount(2);
    await expect(quatros.first()).toHaveCSS('font-weight', '900');
    await expect(quatros.last()).toHaveCSS('font-weight', '900');
    await expect(quatros.first()).not.toHaveCSS('color', fundo);
    await expect(quatros.last()).not.toHaveCSS('color', fundo);
  });

  test('o bot olha para o texto, que fica embaixo e à esquerda', async ({ page, guarda }) => {
    await abrir(page, guarda);
    const { bot, olhoEsquerdo, olhoDireito, frase } = await medir(page);

    expect(frase.top).toBeGreaterThan(bot.bottom);
    expect(olhoEsquerdo.y).toBeGreaterThan(bot.y);
    expect((olhoEsquerdo.x + olhoDireito.x) / 2).toBeLessThan(bot.x);
  });

  test('os links ficam ao lado da frase no desktop, e embaixo no celular', async ({
    page,
    guarda,
  }) => {
    await abrir(page, guarda);
    const { frase, voltar, projetos } = await medir(page);

    expect(voltar.left > frase.right).toBe(
      doProjeto({ celular: false, tablet: false, desktop: true }),
    );
    expect(voltar.top > frase.bottom).toBe(
      doProjeto({ celular: true, tablet: true, desktop: false }),
    );
    // Os dois na mesma linha, com o respiro do anel de foco entre eles.
    expect(Math.abs(voltar.y - projetos.y)).toBeLessThanOrEqual(3);
    expect(projetos.left - voltar.right).toBeGreaterThanOrEqual(14);
  });

  // O celular deitado, 1280 x 800 com o zoom em 200% e um notebook com as barras do navegador.
  for (const [width, height] of [
    [844, 390],
    [640, 400],
    [1366, 625],
    [1366, 575],
  ] as const)
    for (const caminho of ['/pt/nao-existe', '/en/nao-existe'])
      test(`em ${width} x ${height}, ${caminho} mostra a frase e a volta sem rolar`, async ({
        page,
        guarda,
      }) => {
        await page.setViewportSize({ width, height });
        await abrir(page, guarda, caminho);
        const medidas = await medir(page);
        const { primeiro, bot, ultimo, frase, voltar } = medidas;

        expect(frase.top).toBeGreaterThan(bot.bottom);
        expect(voltar.bottom).toBeLessThanOrEqual(height);
        // Os três continuam do mesmo tamanho e juntos, como um número só.
        afirmarOMesmoTamanho(medidas);
        expect(bot.left - primeiro.right).toBeLessThan(bot.width);
        expect(ultimo.left - bot.right).toBeLessThan(bot.width);
      });

  test('"Ver os projetos" leva à seção no início do idioma', async ({ page, guarda }) => {
    await abrir(page, guarda, '/en/nao-existe');
    await page.getByRole('link', { name: 'See the projects' }).click();

    await expect(page).toHaveURL(`${site()}/en/#projetos`);
  });
});

test.describe('não se move', () => {
  const olhos = (pagina: Page) =>
    pagina
      .locator('.nao-encontrada-numero path')
      .evaluateAll((partes) => partes.map((parte) => parte.getAttribute('d')));
  const animacoes = (pagina: Page) => pagina.evaluate(() => document.getAnimations().length);

  test('nem com o ponteiro na página: os olhos ficam no texto', async ({ page, guarda }) => {
    await abrir(page, guarda);
    const antes = await olhos(page);

    await page.mouse.move(300, 20);
    await page.mouse.move(10, 200);
    // Tempo de sobra para um quadro: quem move os olhos desenha a cada um.
    await page.evaluate(
      () => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))),
    );

    expect(antes).toHaveLength(2);
    expect(await olhos(page)).toEqual(antes);
    expect(await animacoes(page)).toBe(0);
  });

  test('controle: acusa uma animação do bot', async ({ page, guarda }) => {
    await abrir(page, guarda);
    await acrescentarRegra(page, '@keyframes teste { to { opacity: 0.5 } }');
    await acrescentarRegra(
      page,
      '.nao-encontrada-numero svg { animation: teste 9s infinite !important }',
    );

    expect(await animacoes(page)).toBe(1);
  });
});

// https://www.w3.org/TR/WCAG22/#text-spacing: quem aumenta o espaço do texto não perde nada.
test.describe('espaçamento de texto (WCAG 1.4.12)', () => {
  const LARGURAS = {
    celular: [320, 340, 349, 360],
    tablet: [350, 768, 999],
    desktop: [1000, 1280, 1920],
  } as const;

  /** O que passa da tela, ou da própria caixa. O texto só para quem ouve fica recortado de propósito. */
  const passam = (pagina: Page) =>
    pagina.evaluate(() => {
      const { clientWidth, scrollWidth } = document.documentElement;
      const textos = [...document.querySelectorAll('header a, main h1, main p, main a')]
        .filter((elemento) => {
          const { left, right } = elemento.getBoundingClientRect();
          return left < 0 || right > clientWidth || elemento.scrollWidth > elemento.clientWidth + 1;
        })
        .map((elemento) => elemento.textContent);
      return scrollWidth > clientWidth ? ['a página', ...textos] : textos;
    });

  async function espacar(pagina: Page): Promise<void> {
    await acrescentarRegra(
      pagina,
      '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }',
    );
    await acrescentarRegra(pagina, 'p { margin-bottom: 2em !important }');
  }

  for (const caminho of ['/pt/nao-existe', '/en/nao-existe'])
    test(`em ${caminho}, nada passa da tela`, async ({ page, guarda }) => {
      await abrir(page, guarda, caminho);
      await espacar(page);
      // O espaçamento valeu mesmo: a frase tem 0,12em entre as letras.
      const [letra, espaco] = await page
        .locator('h1')
        .evaluate((h1) => [getComputedStyle(h1).fontSize, getComputedStyle(h1).letterSpacing]);
      expect(Number.parseFloat(espaco ?? '')).toBeCloseTo(Number.parseFloat(letra ?? '') * 0.12, 1);

      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });
        expect(await passam(page), `${width} px`).toEqual([]);
      }
    });

  test('controle: acusa a frase que não quebra', async ({ page, guarda }) => {
    await abrir(page, guarda);
    await page.setViewportSize({ width: 320, height: 720 });
    await acrescentarRegra(page, 'h1 { white-space: nowrap }');

    // A frase alarga a coluna, e o parágrafo dela passa junto.
    expect(await passam(page)).toEqual(
      expect.arrayContaining(['a página', 'Esta página não existe.']),
    );
  });
});

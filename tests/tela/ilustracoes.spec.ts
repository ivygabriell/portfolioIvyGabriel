// As ilustrações paradas no navegador, nos nove projetos (T09): a estação do rodapé (5A), o
// trilho que desce até ela e a peça Tela da 404. O balão não cobre bot, nenhum desenho cobre
// texto, link ou o anel do foco, e o trilho é uma linha só. O HTML (enfeite, sem foco, "Até
// logo!" no idioma) é conferido em src/idiomas/paginas.test.tsx. O movimento é da issue #131.
import type { Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;
// A letra do navegador nos três tamanhos do aceite.
const LETRAS = ['16px', '20px', '32px'] as const;

interface Caixa {
  nome: string;
  x: number;
  y: number;
  largura: number;
  altura: number;
}

// Os scripts do site chegam vazios, como em tests/tela/estrutura.spec.ts.
async function semJavaScript(pagina: Page): Promise<void> {
  await pagina.route(`${site()}/**`, (rota) =>
    rota.request().resourceType() === 'script'
      ? rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
      : rota.fallback(),
  );
}

// Uma regra a mais na folha do site, pelo CSSOM: um <style> novo a CSP bloquearia.
async function acrescentarRegra(pagina: Page, regra: string): Promise<void> {
  await pagina.evaluate((texto) => {
    const folha = document.styleSheets[0];
    if (!folha) throw new Error('a página não tem a folha do site');
    folha.insertRule(texto, folha.cssRules.length);
  }, regra);
}

async function mudarALetra(pagina: Page, raiz: string): Promise<void> {
  await pagina.evaluate(async (tamanho) => {
    document.documentElement.style.fontSize = tamanho;
    await document.fonts.ready;
  }, raiz);
}

// Cada projeto confere larguras diferentes, como em tests/tela/estrutura.spec.ts: a do
// projeto e as bordas das quebras do CSS perto dela, de 320 a 1920 px.
const LARGURAS = {
  celular: [320, 360, 767],
  tablet: [768, 1023],
  desktop: [1024, 1280, 1920],
} as const;
function larguras(): readonly number[] {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return LARGURAS[tamanho];
}

/** Os pares de caixas que se cruzam, com `folga` px a mais em volta das de `b`. */
function cruzamentos(a: Caixa[], b: Caixa[], folga = 0): string[] {
  return a.flatMap((uma) =>
    b
      .filter(
        (outra) =>
          uma.x < outra.x + outra.largura + folga &&
          outra.x - folga < uma.x + uma.largura &&
          uma.y < outra.y + outra.altura + folga &&
          outra.y - folga < uma.y + uma.altura,
      )
      .map((outra) => `${uma.nome} × ${outra.nome}`),
  );
}

// O balão, os bots e o resto dos desenhos da estação, onde estão agora.
async function desenhosDaEstacao(pagina: Page) {
  return pagina.evaluate(() => {
    const caixa = (elemento: Element, nome: string) => {
      const { x, y, width, height } = elemento.getBoundingClientRect();
      return { nome, x, y, largura: width, altura: height };
    };
    const estacao = document.querySelector('footer [aria-hidden="true"]');
    const balao = [...(estacao?.querySelectorAll('*') ?? [])].find(
      (elemento) => elemento.children.length === 0 && elemento.textContent?.trim(),
    );
    const desenhos = [...(estacao?.querySelectorAll('svg') ?? [])];
    return {
      balao: balao ? caixa(balao, `balão "${balao.textContent}"`) : null,
      bots: desenhos
        .filter((desenho) => desenho.matches('[data-bot]'))
        .map((bot) => caixa(bot, `bot ${bot.getAttribute('data-bot')}`)),
      outros: desenhos
        .filter((desenho) => !desenho.matches('[data-bot]'))
        .map((desenho, indice) => caixa(desenho, `desenho ${indice}`)),
    };
  });
}

// Tudo o que o desenho ocupa no rodapé: o bloco da estação e o que sai dele, como o fio
// tracejado da vagoneta até "Voltar ao topo", que é um ::after.
async function areaDosDesenhos(pagina: Page): Promise<Caixa[]> {
  return pagina.evaluate(() => {
    const estacao = document.querySelector('footer [aria-hidden="true"]');
    if (!estacao) return [];
    const blocos = [estacao, ...estacao.querySelectorAll('*')];
    return blocos.flatMap((bloco, indice) => {
      const { x, y, width, height } = bloco.getBoundingClientRect();
      const caixas = [{ nome: `enfeite ${indice}`, x, y, largura: width, altura: height }];
      const depois = getComputedStyle(bloco, '::after');
      if (depois.content !== 'none' && depois.position === 'absolute') {
        const direita = x + width - parseFloat(depois.right);
        const largura = parseFloat(depois.borderLeftWidth);
        caixas.push({
          nome: `fio de ${indice}`,
          x: direita - largura,
          y: y + parseFloat(depois.top),
          largura,
          altura: parseFloat(depois.height),
        });
      }
      return caixas;
    });
  });
}

// O texto, os links e os botões do rodapé.
async function textosELinks(pagina: Page): Promise<Caixa[]> {
  return pagina
    .getByRole('contentinfo')
    .locator(':is(p, a, button):not([aria-hidden="true"] *)')
    .evaluateAll((elementos) =>
      elementos.map((elemento) => {
        const { x, y, width, height } = elemento.getBoundingClientRect();
        return { nome: elemento.textContent ?? '', x, y, largura: width, altura: height };
      }),
    );
}

test.describe('estação do rodapé (5A)', () => {
  test('o balão aparece e não cobre bot, nem a vagoneta a estação, com a letra em 16, 20 e 32 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 720 });
        const { balao, bots, outros } = await desenhosDaEstacao(page);

        expect(balao?.largura, `o balão à vista em ${width} px, letra ${raiz}`).toBeGreaterThan(0);
        expect(cruzamentos(balao ? [balao, ...outros] : outros, bots)).toEqual([]);
      }
    }
  });

  test('o balão abre do lado livre: em cima do Lead no celular, à direita dele a partir de 768 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    for (const width of larguras()) {
      await page.setViewportSize({ width, height: 720 });
      const { balao, bots } = await desenhosDaEstacao(page);
      const lead = bots.find(({ nome }) => nome === 'bot lead');
      if (!balao || !lead) throw new Error(`sem o balão ou o Lead em ${width} px`);

      if (width < 768) {
        expect(balao.y + balao.altura, `em cima do Lead em ${width} px`).toBeLessThanOrEqual(
          lead.y,
        );
        expect(balao.x + balao.largura, `sobre o Lead em ${width} px`).toBeGreaterThan(lead.x);
      } else {
        expect(balao.x, `à direita do Lead em ${width} px`).toBeGreaterThanOrEqual(
          lead.x + lead.largura,
        );
      }
    }
  });

  test('nenhum desenho cobre texto, link ou o anel do foco, com a letra em 16, 20 e 32 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 720 });
        const desenhos = await areaDosDesenhos(page);

        expect(desenhos.length, 'há desenhos para conferir').toBeGreaterThan(6);
        expect(cruzamentos(desenhos, await textosELinks(page), ANEL)).toEqual([]);
      }
    }
  });

  test('o trilho é uma linha só, do início até a curva do rodapé', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    for (const width of larguras()) {
      await page.setViewportSize({ width, height: 720 });
      const [doInicio, doRodape] = await page.locator('[data-trilho]').evaluateAll((trilhos) =>
        trilhos.map((trilho) => {
          const { right, top, bottom } = trilho.getBoundingClientRect();
          return { direita: right, alto: top, pe: bottom };
        }),
      );

      expect(doRodape?.direita, `a mesma direita em ${width} px`).toBeCloseTo(
        doInicio?.direita ?? NaN,
        0,
      );
      expect(doRodape?.alto, `sem buraco em ${width} px`).toBeCloseTo(doInicio?.pe ?? NaN, 0);
    }
  });

  for (const [caminho, despedida] of [
    ['/pt/', 'Até logo!'],
    ['/en/', 'See you!'],
  ] as const)
    test(`sem JavaScript, em ${caminho}, a estação fica parada com "${despedida}" à vista`, async ({
      page,
    }) => {
      await semJavaScript(page);
      await page.goto(`${site()}${caminho}`);

      await expect(page.getByRole('contentinfo').getByText(despedida)).toBeVisible();
    });

  test('controle: acusa o balão em cima de um bot', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => {
      const bot = document.querySelector('[data-bot="builder"]')?.getBoundingClientRect();
      const balao = [...document.querySelectorAll('footer [aria-hidden="true"] *')].find(
        (elemento) => elemento.children.length === 0 && elemento.textContent?.trim(),
      );
      if (!bot || !(balao instanceof HTMLElement)) throw new Error('sem o bot ou o balão');
      Object.assign(balao.style, {
        position: 'fixed',
        left: `${bot.x}px`,
        top: `${bot.y}px`,
        margin: '0',
      });
    });
    const { balao, bots } = await desenhosDaEstacao(page);

    expect(cruzamentos(balao ? [balao] : [], bots)).toContain('balão "Até logo!" × bot builder');
  });

  test('controle: acusa o fio da vagoneta perto demais de "Voltar ao topo"', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${site()}/pt/`);
    const sem = cruzamentos(await areaDosDesenhos(page), await textosELinks(page), ANEL);
    await acrescentarRegra(page, 'footer [aria-hidden="true"]::after { height: 44px !important }');
    const com = cruzamentos(await areaDosDesenhos(page), await textosELinks(page), ANEL);

    expect(sem).toEqual([]);
    expect(com.some((par) => par.startsWith('fio de') && par.endsWith('Voltar ao topo'))).toBe(
      true,
    );
  });

  test('controle: acusa o trilho do início fora da linha do rodapé', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, 'main [data-trilho] { margin-right: 5px }');
    const [doInicio, doRodape] = await page
      .locator('[data-trilho]')
      .evaluateAll((trilhos) => trilhos.map((trilho) => trilho.getBoundingClientRect().right));

    expect(Math.abs((doInicio ?? 0) - (doRodape ?? 0))).toBeGreaterThan(1);
  });
});

// A peça Tela desligada da 404 (design-system.md, "Estados"), com o selo ✕ 404 e o cabo solto.
test.describe('peça da 404', () => {
  const peca = (pagina: Page) => pagina.getByRole('main').locator('[aria-hidden="true"]:has(svg)');

  // O número 404 também é enfeite, mas é texto: a peça não pode cobri-lo.
  async function textosELinksDaPagina(pagina: Page): Promise<Caixa[]> {
    return pagina.locator(':is(h1, p, a):not([aria-hidden="true"] *)').evaluateAll((elementos) =>
      elementos.map((elemento) => {
        const { x, y, width, height } = elemento.getBoundingClientRect();
        return { nome: elemento.textContent ?? '', x, y, largura: width, altura: height };
      }),
    );
  }

  async function caixaDaPeca(pagina: Page): Promise<Caixa[]> {
    const caixa = await peca(pagina).boundingBox();
    return caixa
      ? [{ nome: 'peça', x: caixa.x, y: caixa.y, largura: caixa.width, altura: caixa.height }]
      : [];
  }

  test('a peça aparece e não cobre texto, link ou o anel do foco, com a letra em 16, 20 e 32 px', async ({
    page,
    guarda,
  }) => {
    guarda.paginaNaoEncontrada(await page.goto(`${site()}/nao-existe`));
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 720 });
        const pecas = await caixaDaPeca(page);

        expect(pecas[0]?.largura, `a peça à vista em ${width} px, letra ${raiz}`).toBeGreaterThan(
          0,
        );
        expect(cruzamentos(pecas, await textosELinksDaPagina(page), ANEL)).toEqual([]);
      }
    }
  });

  test('controle: acusa a peça em cima do título', async ({ page, guarda }) => {
    guarda.paginaNaoEncontrada(await page.goto(`${site()}/nao-existe`));
    await acrescentarRegra(page, 'main [aria-hidden="true"]:has(svg) { grid-area: texto }');

    expect(cruzamentos(await caixaDaPeca(page), await textosELinksDaPagina(page), ANEL)).toContain(
      'peça × Esta página não existe.',
    );
  });
});

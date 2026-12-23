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
type Tamanho = keyof typeof LARGURAS;
function doProjeto<T>(casos: Record<Tamanho, T>): T {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return casos[tamanho];
}
const larguras = (): readonly number[] => doProjeto<readonly number[]>(LARGURAS);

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

// As caixas dos elementos que o seletor acha, com o texto como nome (o trilho, que é vazio,
// se chama "trilho").
async function caixasDe(pagina: Page, seletor: string): Promise<Caixa[]> {
  return pagina.locator(seletor).evaluateAll((elementos) =>
    elementos.map((elemento) => {
      const { x, y, width, height } = elemento.getBoundingClientRect();
      const nome = elemento.textContent?.trim() || 'trilho';
      return { nome, x, y, largura: width, altura: height };
    }),
  );
}

// A parte vertical de cada trilho, o do início e o do rodapé: a borda direita, com a
// espessura e a cor dela.
async function trilhos(pagina: Page) {
  return pagina.locator('[data-trilho]').evaluateAll((todos) =>
    todos.map((trilho) => {
      const { right, top, bottom } = trilho.getBoundingClientRect();
      const { borderRightWidth, borderRightColor } = getComputedStyle(trilho);
      return {
        direita: right,
        esquerda: right - parseFloat(borderRightWidth),
        alto: top,
        pe: bottom,
        cor: borderRightColor,
      };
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
        expect(bots).toHaveLength(4);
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

  for (const caminho of ['/pt/', '/en/'])
    test(`em ${caminho}, nenhum desenho do rodapé cobre texto, link ou o anel do foco, com a letra em 16, 20 e 32 px`, async ({
      page,
    }) => {
      await page.goto(`${site()}${caminho}`);
      for (const raiz of LETRAS) {
        await mudarALetra(page, raiz);
        for (const width of larguras()) {
          await page.setViewportSize({ width, height: 720 });
          const desenhos = await areaDosDesenhos(page);
          const textos = await textosELinks(page);

          expect(desenhos.length, 'há desenhos para conferir').toBeGreaterThan(6);
          // O nome, o título, os três links, os dois idiomas e a volta ao topo, ao menos.
          expect(textos.length, 'há texto para conferir').toBeGreaterThan(7);
          expect(cruzamentos(desenhos, textos, ANEL)).toEqual([]);
        }
      }
    });

  // O trilho do início corre à direita do conteúdo: o anel do h1 e dos h2, que vão de uma
  // margem à outra, não pode encostar nele.
  test('o trilho do início não cobre texto, link nem o anel do foco, com a letra em 16, 20 e 32 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 720 });
        const trilho = await caixasDe(page, 'main [data-trilho]');
        const textos = await caixasDe(
          page,
          'main :is(h1, h2, h3, p, li, a, button):not([aria-hidden="true"] *)',
        );

        expect(trilho).toHaveLength(1);
        expect(textos.length, 'há texto para conferir').toBeGreaterThan(3);
        expect(cruzamentos(trilho, textos, ANEL), `${width} px, letra ${raiz}`).toEqual([]);
      }
    }
  });

  test('o trilho é uma linha só, do início até a curva do rodapé', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 720 });
        const lista = await trilhos(page);
        const [doInicio, doRodape] = lista;

        expect(lista).toHaveLength(2);
        expect(doRodape?.direita, `a mesma direita em ${width} px`).toBeCloseTo(
          doInicio?.direita ?? NaN,
          0,
        );
        expect(doRodape?.esquerda, `a mesma espessura em ${width} px`).toBeCloseTo(
          doInicio?.esquerda ?? NaN,
          0,
        );
        expect(doRodape?.alto, `sem buraco em ${width} px`).toBeCloseTo(doInicio?.pe ?? NaN, 0);
        expect(doRodape?.cor, `a mesma cor em ${width} px`).toBe(doInicio?.cor);
      }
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
    // O fio só existe a partir de 768 px. O 1200, que nenhum projeto tem, fica no celular.
    await page.setViewportSize({
      width: doProjeto({ celular: 1200, tablet: 768, desktop: 1280 }),
      height: 720,
    });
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
    const [doInicio, doRodape] = await trilhos(page);

    expect(Math.abs((doInicio?.direita ?? 0) - (doRodape?.direita ?? 0))).toBeGreaterThan(1);
  });

  test('controle: acusa a linha do rodapé mais fina, de outra cor e com um buraco', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      'footer [data-trilho] { top: 12px; border-right-width: 1px; border-color: currentcolor }',
    );
    const [doInicio, doRodape] = await trilhos(page);

    expect(Math.abs((doInicio?.esquerda ?? 0) - (doRodape?.esquerda ?? 0))).toBeGreaterThan(1);
    expect(doRodape?.cor).not.toBe(doInicio?.cor);
    expect((doRodape?.alto ?? 0) - (doInicio?.pe ?? 0)).toBeGreaterThan(1);
  });

  test('controle: acusa o trilho do início sobre o anel de um título', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, 'main [data-trilho] { margin-right: var(--ate-o-trilho) }');
    // Na abertura com peça, o título divide a linha com ela: aqui ele volta a ir até a margem.
    await acrescentarRegra(page, '.inicio-abertura { display: block }');
    const textos = await caixasDe(page, 'main h2');

    expect(cruzamentos(await caixasDe(page, 'main [data-trilho]'), textos, ANEL)).toContain(
      'trilho × Projetos',
    );
  });
});

// O navegador não troca as cores do SVG no alto contraste. Num tema escuro, o traço claro do
// sistema sobre o corpo claro do site apagaria o desenho: o fundo e o que está escrito passam
// também às cores do sistema. Vale para toda peça da página, também as que ainda vierem.
test.describe('peças no alto contraste', () => {
  // As partes de cada peça que somem ou guardam a cor do site: todo desenho tem o traço em
  // CanvasText, e o fundo em Canvas; o texto, CanvasText. As portas e o botão guardam o laranja,
  // dentro do traço. Ficam de fora o cabo e o selo vermelho da 404, que se leem nos dois temas.
  async function foraDoSistema(pagina: Page): Promise<string[]> {
    return pagina.locator('main').evaluate((main) => {
      const amostra = document.createElement('span');
      main.append(amostra);
      const cor = (nome: string) => {
        amostra.style.color = nome;
        return getComputedStyle(amostra).color;
      };
      const [fundo, tinta] = [cor('Canvas'), cor('CanvasText')];
      amostra.remove();
      // Toda peça é desenhada neste quadro (design-system.md, "Peças do sistema").
      const pecas = main.querySelectorAll('svg[viewBox="0 0 170 170"]');
      return [...pecas].flatMap((peca) =>
        [...peca.querySelectorAll('rect, circle, path, text')]
          .filter(
            (parte) =>
              !parte.matches('.nao-encontrada-cabo') && !parte.closest('.nao-encontrada-selo'),
          )
          .filter((parte) => {
            const { fill, stroke, strokeWidth } = getComputedStyle(parte);
            if (parte.matches('text')) return fill !== tinta;
            // Sem traço, a parte some no fundo do sistema.
            if (stroke !== tinta || parseFloat(strokeWidth) === 0) return true;
            if (parte.matches('[class*="-porta"], .peca-tela-sinal')) return false;
            // Só estes dois são cheios de tinta: outro fundo assim apagaria o que está nele.
            return parte.matches('.autenticacao-fechadura, .conteiner-cantos')
              ? fill !== tinta
              : !['none', fundo].includes(fill);
          })
          .map((parte) => parte.getAttribute('class') ?? parte.tagName),
      );
    });
  }

  const alternarOTema = (pagina: Page) =>
    pagina.emulateMedia({
      forcedColors: 'active',
      colorScheme: doProjeto({ celular: 'dark', tablet: 'light', desktop: 'dark' } as const),
    });

  test('no início, cada peça usa as cores do sistema', async ({ page }) => {
    await alternarOTema(page);
    await page.goto(`${site()}/pt/`);

    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    await expect(page.locator('main svg.api')).toBeVisible();
    expect(await foraDoSistema(page)).toEqual([]);
  });

  test('na página não encontrada, a peça Tela também', async ({ page, guarda }) => {
    await alternarOTema(page);
    guarda.paginaNaoEncontrada(await page.goto(`${site()}/nao-existe`));

    await expect(page.locator('main svg.peca-tela')).toBeVisible();
    expect(await foraDoSistema(page)).toEqual([]);
  });

  test('controle: acusa o corpo, o traço e o texto com as cores do site', async ({ page }) => {
    await alternarOTema(page);
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.api-corpo { fill: #f1ece1 !important }');
    await acrescentarRegra(page, '.ci-marca { stroke: #fcf8f3 !important }');
    await acrescentarRegra(page, '.conteiner-texto { fill: #1b1512 !important }');

    expect((await foraDoSistema(page)).sort()).toEqual([
      'api-corpo',
      'ci-marca',
      'conteiner-texto',
    ]);
  });

  test('controle: acusa o traço que some e o fundo da cor do que está escrito nele', async ({
    page,
  }) => {
    await alternarOTema(page);
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.conteiner-nervuras { stroke: none !important }');
    await acrescentarRegra(page, '.requisicao-selo { fill: CanvasText !important }');
    await acrescentarRegra(page, '.api-texto { fill: none !important }');

    expect((await foraDoSistema(page)).sort()).toEqual([
      'api-texto',
      'conteiner-nervuras',
      'requisicao-selo',
    ]);
  });
});

// A peça Tela desligada da 404 (design-system.md, "Estados"), com o selo ✕ 404 e o cabo solto.
test.describe('peça da 404', () => {
  // O que a peça pinta, parte por parte: o SVG tem overflow visible, e o cabo e o selo saem
  // da caixa dele. A caixa de cada parte é a geometria (getBBox) levada à tela, mais meio traço.
  // O getBoundingClientRect não serve: no SVG, o Chromium e o WebKit não contam o traço, e o
  // Firefox conta um traço inflado pelo limite do miter, que põe o cabo para fora da tela.
  async function partesDaPeca(pagina: Page): Promise<Caixa[]> {
    return pagina.evaluate(() =>
      [...document.querySelectorAll('main [aria-hidden="true"] svg *')].flatMap((parte) => {
        const visivel = parte.getBoundingClientRect();
        const matriz = parte instanceof SVGGraphicsElement ? parte.getScreenCTM() : null;
        if ((visivel.width === 0 && visivel.height === 0) || !matriz) return [];
        const geometria = (parte as SVGGraphicsElement).getBBox();
        const cantos = [
          [geometria.x, geometria.y],
          [geometria.x + geometria.width, geometria.y],
          [geometria.x, geometria.y + geometria.height],
          [geometria.x + geometria.width, geometria.y + geometria.height],
        ].map(([px = 0, py = 0]) => new DOMPoint(px, py).matrixTransform(matriz));
        const estilo = getComputedStyle(parte);
        const traco = estilo.stroke === 'none' ? 0 : parseFloat(estilo.strokeWidth) || 0;
        const meioTraco = (traco / 2) * Math.hypot(matriz.a, matriz.b);
        const xs = cantos.map(({ x }) => x);
        const ys = cantos.map(({ y }) => y);
        const x = Math.min(...xs) - meioTraco;
        const y = Math.min(...ys) - meioTraco;
        return [
          {
            nome: `peça ${parte.getAttribute('class') ?? parte.tagName}`,
            x,
            y,
            largura: Math.max(...xs) + meioTraco - x,
            altura: Math.max(...ys) + meioTraco - y,
          },
        ];
      }),
    );
  }

  // O texto pela caixa das letras (Range), sem folga: a caixa do bloco do número 404 vai até a
  // peça. O número também é enfeite, mas é texto, e a peça não pode cobri-lo.
  async function letrasDaPagina(pagina: Page): Promise<Caixa[]> {
    return pagina.locator(':is(h1, p):not([aria-hidden="true"] *)').evaluateAll((elementos) =>
      elementos.map((elemento) => {
        const faixa = document.createRange();
        faixa.selectNodeContents(elemento);
        const { x, y, width, height } = faixa.getBoundingClientRect();
        return { nome: elemento.textContent ?? '', x, y, largura: width, altura: height };
      }),
    );
  }

  test('a peça aparece inteira e não cobre letra, link ou o anel do foco, com a letra em 16, 20 e 32 px', async ({
    page,
    guarda,
  }) => {
    guarda.paginaNaoEncontrada(await page.goto(`${site()}/nao-existe`));
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 720 });
        const partes = await partesDaPeca(page);
        const tela = await page.evaluate(() => document.documentElement.clientWidth);
        const foraDaTela = partes.filter(({ x, largura }) => x < 0 || x + largura > tela);

        expect(partes.length, `a peça à vista em ${width} px, letra ${raiz}`).toBeGreaterThan(8);
        expect(
          foraDaTela.map(({ nome }) => nome),
          `dentro da tela em ${width} px`,
        ).toEqual([]);
        expect([
          ...cruzamentos(partes, await letrasDaPagina(page)),
          ...cruzamentos(partes, await caixasDe(page, 'main a'), ANEL),
        ]).toEqual([]);
      }
    }
  });

  test('controle: acusa a peça em cima do título', async ({ page, guarda }) => {
    guarda.paginaNaoEncontrada(await page.goto(`${site()}/nao-existe`));
    await acrescentarRegra(page, 'main [aria-hidden="true"]:has(svg) { grid-area: texto }');
    const pares = cruzamentos(await partesDaPeca(page), await letrasDaPagina(page));

    expect(pares.some((par) => par.endsWith('× Esta página não existe.'))).toBe(true);
  });

  test('controle: acusa o cabo da peça para fora da tela', async ({ page, guarda }) => {
    guarda.paginaNaoEncontrada(await page.goto(`${site()}/nao-existe`));
    await acrescentarRegra(
      page,
      'main [aria-hidden="true"] svg { overflow: visible; translate: 100vw }',
    );
    const tela = await page.evaluate(() => document.documentElement.clientWidth);
    const partes = await partesDaPeca(page);

    expect(partes.filter(({ x, largura }) => x + largura > tela).length).toBeGreaterThan(0);
  });
});

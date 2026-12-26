// A seção de quem constrói no navegador (R-38), com as fixtures: completa e parada sem JavaScript e
// com movimento reduzido; a queda, uma vez, quando a obra entra na tela; o botão com mouse, toque e
// teclado; o pulo do bot; nada que se cobre, com a letra em 16, 20 e 32 px e o espaçamento da WCAG
// 1.4.12; e o axe com as letras no chão. As contas são conferidas em
// src/secoes/quem-constroi/conserto.test.ts, e o HTML, em QuemConstroi.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 4 px.
const ANEL = 7;
// Do tamanho das frases que a seção vai ter: a das fixtures é curta demais para medir.
const DECIDE_COMPRIDA = 'Uma frase fictícia, do tamanho da de verdade.';

// Cada projeto roda um caso diferente, como em tests/tela/estrutura.spec.ts.
type Tamanho = 'celular' | 'tablet' | 'desktop';
function doProjeto<T>(casos: Record<Tamanho, T>): T {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return casos[tamanho];
}
// A largura do projeto e as bordas das quebras do CSS perto dela, de 320 a 1920 px.
const LARGURAS = {
  celular: [320, 360, 767],
  tablet: [768, 999],
  desktop: [1000, 1280, 1920],
} as const;
const LETRAS = ['16px', '20px', '32px'] as const;

const secao = (pagina: Page) => pagina.locator('section.quem-constroi');
const obra = (pagina: Page) => pagina.locator('.quem-constroi-obra');
const botao = (pagina: Page) => secao(pagina).getByRole('button', { name: 'Derrubar letras' });
const titulo = (pagina: Page) => pagina.getByRole('heading', { level: 2, name: 'Quem constrói' });

// Quem está fora do lugar: as letras, pelo texto, e os bots, pela cor.
const foraDoLugar = (pagina: Page) =>
  secao(pagina).evaluate((raiz) =>
    [...raiz.querySelectorAll<HTMLElement>('[data-letra], [data-bot-da-obra]')]
      .filter(
        (quem) => !['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(quem).transform),
      )
      .map((quem) => quem.dataset.letra ?? quem.dataset.botDaObra),
  );
const caidas = async (pagina: Page) =>
  (await foraDoLugar(pagina)).filter((quem) => quem?.length === 1).join('');
const esperarAQueda = (pagina: Page) =>
  expect.poll(() => caidas(pagina), { intervals: [50] }).toBe('OSRI');
const esperarOConserto = (pagina: Page) =>
  expect.poll(() => foraDoLugar(pagina), { timeout: 15_000 }).toEqual([]);

// Os quadros da página durante um tempo: quantos deles tinham algo fora do lugar ou um olho virado.
const quadrosComMovimento = (pagina: Page, ms: number) =>
  secao(pagina).evaluate(async (raiz, duracao) => {
    const retrato = () =>
      [...raiz.querySelectorAll('[data-letra], [data-bot-da-obra], svg path')]
        .map((quem) => `${getComputedStyle(quem).transform} ${quem.getAttribute('d') ?? ''}`)
        .join();
    const parado = retrato();
    let mexeram = 0;
    for (const fim = performance.now() + duracao; performance.now() < fim;) {
      await new Promise(requestAnimationFrame);
      if (retrato() !== parado) mexeram += 1;
    }
    return mexeram;
  }, ms);

// Rola até a obra e acompanha, quadro a quadro, da chegada ao fim do conserto: as letras que deitaram;
// o máximo que a página passou da tela e andou de lado, com uma tentativa de rolar em cada quadro; e o
// máximo que a tinta de uma letra passou da borda, porque o corte da seção a esconderia.
const acompanharAQueda = (pagina: Page) =>
  secao(pagina).evaluate(async (raiz) => {
    await document.fonts.ready;
    const documento = document.documentElement;
    const lapis = document.createElement('canvas').getContext('2d');
    if (!lapis) throw new Error('sem canvas');
    const letras = [...raiz.querySelectorAll<HTMLElement>('[data-conserta]')].map((letra) => {
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(letra);
      lapis.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const tinta = lapis.measureText(letra.dataset.letra ?? '');
      const linha = (tinta.fontBoundingBoxAscent - tinta.fontBoundingBoxDescent) / 2;
      // Os quatro cantos da tinta, a partir do centro da letra, que não muda quando ela gira.
      const cantos = [-tinta.actualBoundingBoxLeft, tinta.actualBoundingBoxRight].flatMap((x) =>
        [linha - tinta.actualBoundingBoxAscent, linha + tinta.actualBoundingBoxDescent].map(
          (y) => ({ x: x - tinta.width / 2, y }),
        ),
      );
      return { letra, cantos };
    });
    const noAr = () => letras.some(({ letra }) => letra.style.transform);

    const deitadas = new Set<HTMLElement>();
    let sobra = 0;
    let rolou = 0;
    let cortada = -Infinity;
    let caiu = false;
    // Direto: suave, a rolagem seria interrompida pela tentativa de rolar de lado.
    raiz
      .querySelector('.quem-constroi-obra')
      ?.scrollIntoView({ block: 'center', behavior: 'instant' });
    // Sem a queda, ou se ela não acaba, o laço para, e quem chama diz o que faltou.
    for (const fim = performance.now() + 10_000; performance.now() < fim && (!caiu || noAr());) {
      await new Promise(requestAnimationFrame);
      caiu ||= noAr();
      for (const { letra, cantos } of letras) {
        if (letra.style.transform.includes('rotate(90deg)')) deitadas.add(letra);
        const caixa = letra.getBoundingClientRect();
        const centro = caixa.x + caixa.width / 2;
        // Só o giro: o deslocamento já está no centro.
        const { a, c } = new DOMMatrix(getComputedStyle(letra).transform);
        for (const canto of cantos) {
          const x = centro + a * canto.x + c * canto.y;
          cortada = Math.max(cortada, -x, x - documento.clientWidth);
        }
      }
      sobra = Math.max(sobra, documento.scrollWidth - documento.clientWidth);
      scrollTo({ left: 1000, behavior: 'instant' });
      rolou = Math.max(rolou, scrollX);
      scrollTo({ left: 0, behavior: 'instant' });
    }
    const deitaram = letras.filter(({ letra }) => deitadas.has(letra));
    return {
      deitaram: deitaram.map(({ letra }) => letra.dataset.letra).join(''),
      acabou: !noAr(),
      sobra,
      rolou,
      cortada,
    };
  });

async function mudarALetra(pagina: Page, raiz: string): Promise<void> {
  await pagina.evaluate(async (tamanho) => {
    document.documentElement.style.fontSize = tamanho;
    await document.fonts.ready;
  }, raiz);
}

// Uma regra a mais na folha do site, pelo CSSOM: um <style> novo a CSP bloquearia.
async function acrescentarRegra(pagina: Page, regra: string): Promise<void> {
  await pagina.evaluate((texto) => {
    const folha = document.styleSheets[0];
    if (!folha) throw new Error('a página não tem a folha do site');
    folha.insertRule(texto, folha.cssRules.length);
  }, regra);
}

// A abertura do Topo (#192) cobre a tela na chegada, e o ponteiro não passaria dela.
async function abrirNoAlto(pagina: Page, caminho = '/pt/'): Promise<void> {
  await pagina.goto(`${site()}${caminho}`);
  await expect(pagina.locator('.topo-abertura')).toBeHidden();
}

// O botão só chega quando a seção está perto (src/ilhas/carregador.ts).
async function abrirNaObra(pagina: Page, caminho = '/pt/'): Promise<void> {
  await abrirNoAlto(pagina, caminho);
  await obra(pagina).scrollIntoViewIfNeeded();
}

async function semScripts(pagina: Page): Promise<string[]> {
  const bloqueados: string[] = [];
  await pagina.route(`${site()}/**`, (rota) => {
    if (rota.request().resourceType() !== 'script') return rota.fallback();
    bloqueados.push(rota.request().url());
    return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });
  return bloqueados;
}

test.describe('parada', () => {
  test('sem JavaScript, está completa, com as letras no lugar e sem botão', async ({ page }) => {
    const bloqueados = await semScripts(page);
    await abrirNaObra(page);

    expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
    await expect(titulo(page)).toBeVisible();
    await expect(secao(page).getByText('Quem decide sou eu.')).toBeVisible();
    await expect(secao(page).getByRole('listitem')).toHaveCount(4);
    await expect(secao(page).getByRole('button')).toHaveCount(0);
    expect(await foraDoLugar(page)).toEqual([]);
    // Quem desenha a letra é o CSS, pelo data-letra: a caixa tem de ter a largura dela.
    const sobras = await secao(page).evaluate(async (raiz) => {
      await document.fonts.ready;
      const lapis = document.createElement('canvas').getContext('2d');
      if (!lapis) throw new Error('sem canvas');
      return [...raiz.querySelectorAll<HTMLElement>('[data-letra]')].map((letra) => {
        const { fontWeight, fontSize, fontFamily } = getComputedStyle(letra);
        lapis.font = `${fontWeight} ${fontSize} ${fontFamily}`;
        const largura = lapis.measureText(letra.dataset.letra ?? '').width;
        return Math.abs(letra.getBoundingClientRect().width - largura);
      });
    });
    expect(sobras).toHaveLength(12);
    expect(Math.max(...sobras), 'cada letra está desenhada').toBeLessThan(1);
  });

  test('com movimento reduzido, nada se mexe e não há botão', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrirNaObra(page);
    await expect(obra(page).locator('button')).toHaveCount(1);

    await expect(botao(page)).toBeHidden();
    await obra(page).hover();
    await page.locator('[data-bot-da-obra="lead"]').click();
    expect(await quadrosComMovimento(page, 1500)).toBe(0);
  });

  test('controle: sem o pedido, o mesmo olhar acusa o movimento', async ({ page }) => {
    await abrirNaObra(page);
    await expect(botao(page)).toBeVisible();

    expect(await quadrosComMovimento(page, 1500)).toBeGreaterThan(0);
  });

  test('o pedido de menos movimento no meio da queda põe tudo no lugar', async ({ page }) => {
    await abrirNaObra(page);
    await esperarAQueda(page);

    await page.emulateMedia({ reducedMotion: 'reduce' });

    expect(await foraDoLugar(page)).toEqual([]);
    await expect(botao(page)).toBeHidden();
  });

  test('a ilha monta sem mudar a altura da seção', async ({ page }) => {
    // O arquivo da ilha fica preso até a seção parada ser medida.
    const arquivo = '**/QuemConstroi.ilha-*.js';
    let soltar = () => {};
    const solto = new Promise<void>((resolver) => {
      soltar = resolver;
    });
    await page.route(arquivo, async (rota) => {
      await solto;
      await rota.continue();
    });
    const pedido = page.waitForRequest(arquivo);
    // Com um arquivo preso, o Firefox segura o load.
    await page.goto(`${site()}/pt/`, { waitUntil: 'domcontentloaded' });
    // Sem a folha do site, a rolagem pararia longe da seção (#248).
    await expect(page.getByRole('banner')).toHaveCSS('display', 'flex');
    await obra(page).scrollIntoViewIfNeeded();
    await pedido;
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(secao(page).getByRole('button')).toHaveCount(0);
    const parada = await secao(page).boundingBox();

    soltar();
    await expect(botao(page)).toBeVisible();

    expect((await secao(page).boundingBox())?.height).toBe(parada?.height);
  });
});

test('a caixa do título não fica com o ponteiro da mensagem', async ({ page }) => {
  await abrirNaObra(page);
  const mensagem = secao(page).locator('.quem-constroi-mensagem');
  await mensagem.scrollIntoViewIfNeeded();
  const noPonto = await mensagem.evaluate((frase) => {
    const { x, y, height } = frase.getBoundingClientRect();
    return document.elementFromPoint(x + 10, y + height / 2)?.closest('h2, p')?.className;
  });

  expect(noPonto).toBe('quem-constroi-mensagem');
});

test('numa janela baixa, o foco no título mostra o começo dele', async ({ page }) => {
  await page.setViewportSize({
    width: doProjeto({ celular: 360, tablet: 1000, desktop: 1280 }),
    height: 300,
  });
  await page.goto(`${site()}/pt/`);
  await expect(titulo(page)).toHaveCount(1);
  // De baixo para cima e de cima para baixo: o navegador rola pelo lado de onde vem.
  for (const deOnde of [100_000, 0]) {
    // Quem já tem o foco não o recebe de novo, e a página não rolaria.
    await titulo(page).blur();
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), deOnde);
    await expect(titulo(page)).not.toBeInViewport();
    await titulo(page).focus();

    await expect(async () => {
      const palavra = await titulo(page).locator('.quem-constroi-palavra').first().boundingBox();
      if (!palavra) throw new Error('o título não tem a primeira palavra');
      expect(palavra.y, `de ${deOnde} px`).toBeGreaterThanOrEqual(ANEL - 0.5);
      expect(palavra.y + palavra.height / 2, `de ${deOnde} px: metade à vista`).toBeLessThan(300);
    }).toPass({ timeout: 5000 });
  }
});

test.describe('a queda', () => {
  test('acontece uma vez, quando a obra entra, e o título continua inteiro para quem ouve', async ({
    page,
  }) => {
    await abrirNaObra(page);
    await esperarAQueda(page);
    await expect(titulo(page)).toBeVisible();

    await esperarOConserto(page);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(obra(page)).not.toBeInViewport();
    await obra(page).scrollIntoViewIfNeeded();
    await expect(obra(page)).toBeInViewport();
    // A queda da entrada começaria em 450 ms.
    await page.waitForTimeout(1200);
    expect(await caidas(page)).toBe('');
  });

  test('as letras deitam no chão, sem o passar nem sair da tela', async ({ page }) => {
    await abrirNaObra(page);
    const deitadas = await secao(page).evaluate(async (raiz) => {
      const letras = [...raiz.querySelectorAll<HTMLElement>('[data-conserta]')];
      const bots = [...raiz.querySelectorAll('[data-bot-da-obra]')];
      const chao = Math.max(...bots.map((bot) => bot.getBoundingClientRect().bottom));
      // Até todas estarem deitadas e quietas, que é a hora do desenho.
      const quietas = () =>
        letras.every((letra) => letra.style.transform.includes('rotate(90deg)'));
      while (!quietas()) await new Promise(requestAnimationFrame);
      let onde = letras.map((letra) => letra.style.transform).join();
      for (let iguais = 0; iguais < 3;) {
        await new Promise(requestAnimationFrame);
        if (!quietas())
          throw new Error('o conserto começou antes da medida: quadros lentos demais');
        const agora = letras.map((letra) => letra.style.transform).join();
        iguais = agora === onde ? iguais + 1 : 0;
        onde = agora;
      }
      return letras.map((letra) => {
        // Deitada para a direita, o lado direito da tinta fica embaixo.
        const estilo = getComputedStyle(letra);
        const lapis = document.createElement('canvas').getContext('2d');
        if (!lapis) throw new Error('sem canvas');
        lapis.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
        const tinta = lapis.measureText(letra.dataset.letra ?? '');
        const caixa = letra.getBoundingClientRect();
        const meio = caixa.y + caixa.height / 2;
        return {
          doChao: meio + tinta.actualBoundingBoxRight - tinta.width / 2 - chao,
          passa: Math.max(-caixa.left, caixa.right - document.documentElement.clientWidth),
        };
      });
    });

    expect(deitadas).toHaveLength(4);
    for (const { doChao, passa } of deitadas) {
      expect(Math.abs(doChao), 'a tinta encosta no chão').toBeLessThan(3);
      expect(passa, 'dentro da tela').toBeLessThanOrEqual(0);
    }
  });

  test('do primeiro ao último quadro, a página não rola de lado, e nenhuma letra é cortada', async ({
    page,
  }) => {
    // Cada volta dura a queda inteira: as larguras se dividem entre os projetos.
    const [emPortugues, emIngles] = doProjeto({
      celular: [360, 1000],
      tablet: [768, 1440],
      desktop: [1280, 1100],
    } as const);
    for (const [caminho, width, caem] of [
      ['/pt/', emPortugues, 'OSRI'],
      ['/en/', emIngles, 'BILS'],
    ] as const) {
      await page.setViewportSize({ width, height: 720 });
      await abrirNoAlto(page, caminho);

      const { deitaram, acabou, sobra, rolou, cortada } = await acompanharAQueda(page);

      expect(deitaram, `${width} px: as letras que deitaram no chão`).toBe(caem);
      expect(acabou, `${width} px: as letras voltaram ao lugar`).toBe(true);
      expect.soft(sobra, `${width} px: o que passa da largura da tela`).toBe(0);
      expect.soft(rolou, `${width} px: o quanto a página andou de lado`).toBe(0);
      expect.soft(cortada, `${width} px: a tinta fora da tela`).toBeLessThanOrEqual(0);
    }
  });

  // A caixa da última letra é maior que a tinta dela: com a obra a 2,2 unidades da borda da direita,
  // em vez da margem inteira, a caixa passa da tela.
  const LARGURA_DO_CONTROLE = { celular: 1000, tablet: 1440, desktop: 1280 };

  test('controle: sem o corte, a página rola de lado, mas a tinta não sai da tela', async ({
    page,
  }) => {
    await page.setViewportSize({ width: doProjeto(LARGURA_DO_CONTROLE), height: 720 });
    await abrirNoAlto(page);
    await acrescentarRegra(page, '.quem-constroi { overflow-x: visible !important }');
    await acrescentarRegra(
      page,
      '.quem-constroi { padding-inline: calc(100% - 95.95 * var(--u)) calc(2.2 * var(--u)) !important }',
    );

    const { deitaram, sobra, rolou, cortada } = await acompanharAQueda(page);

    expect(deitaram).toBe('OSRI');
    expect(sobra).toBeGreaterThan(0);
    expect(rolou).toBeGreaterThan(0);
    expect(cortada).toBeLessThanOrEqual(0);
  });

  test('controle: a letra que o corte esconde é acusada, mesmo sem a página rolar', async ({
    page,
  }) => {
    await page.setViewportSize({ width: doProjeto(LARGURA_DO_CONTROLE), height: 720 });
    await abrirNoAlto(page);
    await acrescentarRegra(page, '.quem-constroi > h2 { left: calc(50vw - 44 * var(--u)) }');

    const { deitaram, sobra, cortada } = await acompanharAQueda(page);

    expect(deitaram).toBe('OSRI');
    expect(sobra).toBe(0);
    expect(cortada).toBeGreaterThan(0);
  });
});

test.describe('"Derrubar letras"', () => {
  test.use({ hasTouch: true });

  test('derruba de novo, com toque, teclado e mouse', async ({ page }) => {
    await abrirNaObra(page);
    await esperarAQueda(page);
    await esperarOConserto(page);

    await doProjeto({
      celular: () => botao(page).tap(),
      tablet: () => botao(page).press('Enter'),
      desktop: () => botao(page).click(),
    })();

    await esperarAQueda(page);
    await esperarOConserto(page);
  });

  test('o bot clicado pula, e só ele', async ({ page }) => {
    await abrirNaObra(page);
    await esperarAQueda(page);
    await esperarOConserto(page);

    await page.locator('[data-bot-da-obra="builder"]').click();

    await expect.poll(() => foraDoLugar(page), { intervals: [20] }).toEqual(['builder']);
    await esperarOConserto(page);
  });
});

type Caixa = { nome: string; x: number; y: number; largura: number; altura: number };

// A caixa de cada coisa da seção: as letras do título, pela tinta; os bots parados; os textos, pelas
// letras deles; e o botão, pela borda, com o anel do foco.
async function caixasDaSecao(pagina: Page): Promise<Caixa[]> {
  return secao(pagina).evaluate((raiz, anel) => {
    const lapis = document.createElement('canvas').getContext('2d');
    if (!lapis) throw new Error('sem canvas');
    const daLetra = (letra: HTMLElement) => {
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(letra);
      lapis.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const medida = lapis.measureText(letra.dataset.letra ?? '');
      const { x, y, height } = letra.getBoundingClientRect();
      const linha = y + (height + medida.fontBoundingBoxAscent - medida.fontBoundingBoxDescent) / 2;
      return {
        nome: `letra ${letra.dataset.letra}`,
        x: x - medida.actualBoundingBoxLeft,
        y: linha - medida.actualBoundingBoxAscent,
        largura: medida.actualBoundingBoxLeft + medida.actualBoundingBoxRight,
        altura: medida.actualBoundingBoxAscent + medida.actualBoundingBoxDescent,
      };
    };
    const doTexto = (item: Element) => {
      const letras = document.createRange();
      letras.selectNodeContents(item);
      const { x, width } = letras.getBoundingClientRect();
      const { y, height } = item.getBoundingClientRect();
      return { nome: item.textContent ?? '', x, y, largura: width, altura: height };
    };
    const doBotao = (item: Element) => {
      const { x, y, width, height } = item.getBoundingClientRect();
      return {
        nome: item.textContent ?? '',
        x: x - anel,
        y: y - anel,
        largura: width + 2 * anel,
        altura: height + 2 * anel,
      };
    };
    const doBot = (item: HTMLElement) => {
      const { x, y, width, height } = item.getBoundingClientRect();
      return { nome: `bot ${item.dataset.botDaObra}`, x, y, largura: width, altura: height };
    };
    return [
      ...[...raiz.querySelectorAll<HTMLElement>('[data-letra]')].map(daLetra),
      ...[...raiz.querySelectorAll<HTMLElement>('[data-bot-da-obra]')].map(doBot),
      ...[...raiz.querySelectorAll('p, h3')].map(doTexto),
      ...[...raiz.querySelectorAll('button')].map(doBotao),
    ];
  }, ANEL);
}

// Menos de meio pixel é a conta quebrada de duas caixas que só se encostam.
const seCruzam = (uma: Caixa, outra: Caixa) =>
  Math.min(uma.x + uma.largura, outra.x + outra.largura) - Math.max(uma.x, outra.x) > 0.5 &&
  Math.min(uma.y + uma.altura, outra.y + outra.altura) - Math.max(uma.y, outra.y) > 0.5;

// Os pares que se cobrem e o que passa da tela. As letras do título encostam umas nas outras: é o
// desenho.
async function defeitos(pagina: Page): Promise<string[]> {
  const caixas = await caixasDaSecao(pagina);
  const largura = await pagina.evaluate(() => document.documentElement.clientWidth);
  const ehLetra = ({ nome }: Caixa) => nome.startsWith('letra ');
  return [
    ...caixas.flatMap((uma, i) =>
      caixas
        .slice(i + 1)
        .filter((outra) => !(ehLetra(uma) && ehLetra(outra)) && seCruzam(uma, outra))
        .map((outra) => `${uma.nome} × ${outra.nome}`),
    ),
    ...caixas
      .filter((uma) => uma.x < 0 || uma.x + uma.largura > largura)
      .map((uma) => `${uma.nome} fora`),
  ];
}

// Com o botão, que o movimento reduzido esconde, e com as letras quietas para medir.
async function abrirQuieta(pagina: Page, caminho: string): Promise<void> {
  await abrirNaObra(pagina, caminho);
  await acrescentarRegra(pagina, '[data-letra], [data-bot-da-obra] { transform: none !important }');
  await expect(obra(pagina).getByRole('button')).toBeVisible();
  await secao(pagina)
    .locator('.quem-constroi-decide')
    .evaluate((frase, texto) => {
      frase.textContent = texto;
    }, DECIDE_COMPRIDA);
}

test.describe('nada transborda nem se cobre', () => {
  for (const caminho of ['/pt/', '/en/'])
    for (const espacada of [false, true])
      test(`em ${caminho}${espacada ? ', com o espaçamento da WCAG 1.4.12' : ''}, com a letra em 16, 20 e 32 px`, async ({
        page,
      }) => {
        await abrirQuieta(page, caminho);
        if (espacada) {
          await acrescentarRegra(page, 'p { margin-bottom: 2em !important }');
          await acrescentarRegra(
            page,
            '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }',
          );
        }
        for (const raiz of LETRAS) {
          await mudarALetra(page, raiz);
          for (const width of doProjeto<readonly number[]>(LARGURAS)) {
            await page.setViewportSize({ width, height: 720 });

            // As letras das duas palavras, os quatro bots com o nome e o que fazem, a mensagem, a
            // frase e o botão.
            expect(await caixasDaSecao(page)).toHaveLength((caminho === '/pt/' ? 12 : 9) + 15);
            expect.soft(await defeitos(page), `${width} px, letra ${raiz}`).toEqual([]);
          }
        }
      });

  test('controle: acusa o bot sobre um nome, sobre o título e sobre o botão', async ({ page }) => {
    await abrirQuieta(page, '/pt/');
    expect(await defeitos(page)).toEqual([]);
    // O bot da Revisão do tamanho da seção: cobre tudo o que está nela.
    await acrescentarRegra(page, '.quem-constroi { position: relative }');
    await acrescentarRegra(page, '.quem-constroi-bots { position: static !important }');
    await acrescentarRegra(
      page,
      '[data-bot-da-obra="revisao"] { position: absolute; inset: 0; width: auto !important }',
    );

    const achados = await defeitos(page);

    for (const quem of [
      'letra Q × bot revisao',
      'bot revisao × Lead',
      'bot revisao × Derrubar letras',
    ])
      expect(achados).toContain(quem);
  });

  test('controle: acusa o texto embaixo de uma letra e de um nome, e o que passa da tela', async ({
    page,
  }) => {
    await abrirQuieta(page, '/pt/');
    expect(await defeitos(page)).toEqual([]);
    await acrescentarRegra(page, '.quem-constroi-decide { position: relative; left: 100vw }');
    await acrescentarRegra(page, '.quem-constroi { position: relative }');
    await acrescentarRegra(
      page,
      '.quem-constroi-mensagem { position: absolute; top: 0; left: 0; height: 100% }',
    );

    const achados = await defeitos(page);

    expect(achados).toContain(`${DECIDE_COMPRIDA} fora`);
    expect(achados).toContain('letra Q × Mensagem fictícia sobre como trabalho com IA.');
    expect(achados).toContain('Mensagem fictícia sobre como trabalho com IA. × Lead');
  });
});

test.describe('acessibilidade da seção', () => {
  const analisar = async (pagina: Page) =>
    (
      await new AxeBuilder({ page: pagina })
        .include('section.quem-constroi')
        .withTags(TAGS_DO_AXE)
        .analyze()
    ).violations;

  test('o axe não acusa nada com as letras no chão e no lugar', async ({ page }) => {
    await abrirNaObra(page);
    await esperarAQueda(page);
    expect(await analisar(page), 'na queda').toEqual([]);

    await esperarOConserto(page);
    expect(await analisar(page), 'no lugar').toEqual([]);
  });

  test('o axe não acusa nada com o ponteiro no botão', async ({ page }) => {
    await abrirNaObra(page);
    const cor = () => botao(page).evaluate((quem) => getComputedStyle(quem).backgroundColor);
    const semPonteiro = await cor();
    await botao(page).hover();
    await expect.poll(cor).not.toBe(semPonteiro);
    // No meio da passagem de uma cor para a outra, o contraste seria outro.
    await botao(page).evaluate((quem) =>
      Promise.all(quem.getAnimations().map(({ finished }) => finished)),
    );

    expect(await analisar(page)).toEqual([]);
  });

  // As cores das letras e do chão, e as que o navegador dá a um texto pedido em CanvasText e em azul.
  const coresDaSecao = (pagina: Page) =>
    secao(pagina).evaluate((raiz) => {
      const corDe = (pedida: string) => {
        const prova = document.createElement('p');
        prova.style.color = pedida;
        raiz.append(prova);
        const { color } = getComputedStyle(prova);
        prova.remove();
        return color;
      };
      const letras = [...raiz.querySelectorAll('[data-letra]')].map(
        (letra) => getComputedStyle(letra, '::before').color,
      );
      const bots = raiz.querySelector('.quem-constroi-bots');
      const chao = bots && getComputedStyle(bots, '::before').borderTopColor;
      return {
        cores: [...new Set([...letras, chao])],
        doSistema: corDe('CanvasText'),
        azul: corDe('rgb(0, 0, 255)'),
      };
    });

  test('no alto contraste, as letras e o chão têm a cor de texto do sistema', async ({
    page,
    browserName,
  }) => {
    await abrirNaObra(page);
    const normais = await coresDaSecao(page);
    expect(normais.cores.length, 'controle: as cores do desenho').toBeGreaterThan(1);

    await page.emulateMedia({
      forcedColors: 'active',
      colorScheme: doProjeto({ celular: 'dark', tablet: 'light', desktop: 'dark' } as const),
    });
    const { cores, doSistema, azul } = await coresDaSecao(page);

    // Na emulação, o WebKit não troca cor nenhuma, nem a do texto azul: ali a seção fica como estava.
    const oNavegadorTroca = azul !== normais.azul;
    expect(oNavegadorTroca, 'o navegador troca as cores').toBe(browserName !== 'webkit');
    expect(cores).toEqual(oNavegadorTroca ? [doSistema] : normais.cores);
  });

  test('controle: o axe acusa a seção com um botão sem nome', async ({ page }) => {
    await abrirNaObra(page);
    await botao(page).evaluate((elemento) => elemento.replaceChildren());

    expect((await analisar(page)).map(({ id }) => id)).toContain('button-name');
  });
});

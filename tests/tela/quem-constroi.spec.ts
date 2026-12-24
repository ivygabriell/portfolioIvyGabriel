// A faixa "Quem constrói" no navegador, nos nove projetos (R-38 e design-system.md, 1A): a carga perto
// da faixa, o balão que não cobre nada, o laço de 6 s quadro a quadro, os olhos, o movimento reduzido
// e o estado sem JavaScript. O laço é conferido pelo relógio das animações, e nunca por espera. O que
// não depende do navegador fica em src/ilhas/QuemConstroi.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;
const LETRAS = ['16px', '20px', '32px'] as const;
const BOTS = ['Builder', 'Designer', 'Revisão', 'Lead'] as const;
// O laço tem 6 s, e cada peça leva três laços para atravessar a linha.
const LACO = 6000;
const CICLO = 3 * LACO;
// No Mac, o Tab do WebKit pula os botões, como no Safari sem o ajuste do sistema: com Option, não.
const tab = () =>
  test.info().project.name.startsWith('webkit') && process.platform === 'darwin'
    ? 'Alt+Tab'
    : 'Tab';
const ARQUIVO_DA_ILHA = /\/assets\/QuemConstroi-[\w-]+\.js$/;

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

const faixa = (pagina: Page) => pagina.locator('.quem-constroi');
const bot = (pagina: Page, nome: string) => pagina.getByRole('button', { name: `Bot ${nome}` });
const balao = (pagina: Page) => faixa(pagina).getByRole('status');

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

async function irAFaixa(pagina: Page): Promise<void> {
  await faixa(pagina).evaluate((figura) =>
    figura.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
}

/** Abre a página e espera a ilha montar, com a faixa no meio da tela. */
async function abrirAFaixa(pagina: Page, caminho = '/pt/'): Promise<void> {
  await pagina.goto(`${site()}${caminho}`);
  await irAFaixa(pagina);
  await expect(faixa(pagina)).toHaveAttribute('data-laco', 'rodando').catch(comOEstado(pagina));
}

// O laço parado com a faixa à vista já apareceu uma vez, com a máquina sobrecarregada, sem deixar
// pista: a falha leva onde a faixa está, se a aba está escondida e quantos quadros a página desenha.
const comOEstado =
  (pagina: Page) =>
  async (falha: unknown): Promise<never> => {
    const estado = await faixa(pagina).evaluate(async (figura) => {
      let quadros = 0;
      const contar = () => {
        quadros += 1;
        requestAnimationFrame(contar);
      };
      requestAnimationFrame(contar);
      await new Promise((pronto) => setTimeout(pronto, 1000));
      const { top, bottom } = figura.getBoundingClientRect();
      return { top, bottom, tela: innerHeight, escondida: document.hidden, quadros };
    });
    throw new Error(`o laço não começou: ${JSON.stringify(estado)}`, { cause: falha });
  };

async function caixaDoLead(pagina: Page) {
  const caixa = await bot(pagina, 'Lead').boundingBox();
  if (!caixa) throw new Error('o Lead não está na tela');
  return caixa;
}

/** Para o laço num instante, em ms: cada quadro é sempre o mesmo. */
async function noInstante(pagina: Page, instante: number): Promise<void> {
  const quantas = await faixa(pagina).evaluate((figura, ms) => {
    const animacoes = figura.getAnimations({ subtree: true });
    for (const animacao of animacoes) {
      animacao.pause();
      animacao.currentTime = ms;
    }
    return animacoes.length;
  }, instante);
  expect(quantas, 'animações na faixa').toBeGreaterThan(0);
}

interface Peca {
  x: number;
  y: number;
  meio: number;
  pe: number;
  /** solta, firme ou ligada: a camada de cima à vista. */
  estado: string;
}

async function pecas(pagina: Page): Promise<Record<'api' | 'banco' | 'docker', Peca>> {
  return faixa(pagina).evaluate((figura) => {
    const ler = (nome: string) => {
      const desenho = figura.querySelector(`.quem-constroi-peca-${nome}`);
      if (!desenho) throw new Error(`sem a peça ${nome}`);
      const { x, y, width, bottom } = desenho.getBoundingClientRect();
      const aVista = (camada: string) => {
        const parte = desenho.querySelector(`.quem-constroi-${camada}`);
        return parte !== null && Number(getComputedStyle(parte).opacity) > 0.5;
      };
      return {
        x,
        y,
        meio: x + width / 2,
        pe: bottom,
        estado:
          ['ligada', 'firme', 'solta'].find(aVista) ??
          (() => {
            throw new Error(`a peça ${nome} sem estado`);
          })(),
      };
    };
    return { api: ler('api'), banco: ler('banco'), docker: ler('docker') };
  });
}

interface CaixaDoBot {
  meio: number;
  alto: number;
  largura: number;
}

async function lugarDosBots(pagina: Page): Promise<Record<string, CaixaDoBot>> {
  return faixa(pagina).evaluate((figura) =>
    Object.fromEntries(
      [...figura.querySelectorAll('.quem-constroi-lugar')].map((lugar) => {
        const { x, y, width } = lugar.getBoundingClientRect();
        const nome = lugar.querySelector('[data-bot]')?.getAttribute('data-bot') ?? '';
        return [nome, { meio: x + width / 2, alto: y, largura: width }];
      }),
    ),
  );
}

/**
 * O que a faixa desenha em cima de texto ou de controle, em cada instante. Os bots, as peças, as
 * linhas e o selo entram; o texto é o da página inteira que está à vista, com a folga do anel.
 */
async function textosCobertos(
  pagina: Page,
  instantes: readonly number[],
): Promise<{ cobertos: string[]; textos: number; desenhos: number; sobra: number }> {
  return faixa(pagina).evaluate(
    (figura, { quando, anel }) => {
      const animacoes = figura.getAnimations({ subtree: true });
      for (const animacao of animacoes) animacao.pause();
      const textos = [
        ...document.querySelectorAll('main :is(h1, h2, h3, p, li, a, button, summary)'),
      ]
        .filter(
          (texto) =>
            !texto.matches('.quem-constroi-lugar, [aria-hidden="true"] *') &&
            texto.checkVisibility({ visibilityProperty: true }),
        )
        .map((texto) => ({ nome: texto.textContent?.trim(), caixa: texto.getBoundingClientRect() }))
        .filter(({ caixa }) => caixa.width > 0);
      const cobertos = new Set<string>();
      let desenhos = 0;
      let sobra = 0;
      for (const ms of quando) {
        for (const animacao of animacoes) animacao.currentTime = ms;
        sobra = Math.max(sobra, document.documentElement.scrollWidth - innerWidth);
        for (const desenho of figura.querySelectorAll(
          '.quem-constroi-bot, .quem-constroi-peca, .quem-constroi-linha, .quem-constroi-selo',
        )) {
          if (getComputedStyle(desenho).opacity === '0') continue;
          desenhos += 1;
          const a = desenho.getBoundingClientRect();
          for (const { nome, caixa: b } of textos)
            if (
              a.left < b.right + anel &&
              b.left - anel < a.right &&
              a.top < b.bottom + anel &&
              b.top - anel < a.bottom
            )
              cobertos.add(`${desenho.getAttribute('class')} × ${nome} em ${ms} ms`);
        }
      }
      return { cobertos: [...cobertos], textos: textos.length, desenhos, sobra };
    },
    { quando: instantes, anel: ANEL },
  );
}

/** Na linha do nome, a etiqueta e o "fechar Esc" não quebram nem passam por cima da fala. */
async function cabecaDoBalao(pagina: Page) {
  return balao(pagina).evaluate((regiao) => {
    const medir = (seletor: string) => {
      const elemento = regiao.querySelector(seletor);
      if (!elemento) throw new Error(`sem ${seletor}`);
      const texto = document.createRange();
      texto.selectNodeContents(elemento);
      const topos = [...texto.getClientRects()].map(({ top }) => Math.round(top));
      return { linhas: new Set(topos).size, pe: elemento.getBoundingClientRect().bottom };
    };
    const [etiqueta, fechar] = [medir('.quem-constroi-etiqueta'), medir('.quem-constroi-fechar')];
    const fala = regiao.querySelector('.quem-constroi-cabeca + *')?.getBoundingClientRect().top;
    return {
      linhasDaEtiqueta: etiqueta.linhas,
      linhasDoFechar: fechar.linhas,
      cobreAFala: !(Math.max(etiqueta.pe, fechar.pe) <= (fala ?? NaN) + 0.5),
    };
  });
}

/** O que o balão aberto cobre: os bots (com o anel de foco), e o texto e os controles de fora dele. */
async function cobertosPeloBalao(pagina: Page): Promise<string[]> {
  return faixa(pagina).evaluate((figura, anel) => {
    const caixa = figura.querySelector('.quem-constroi-balao');
    if (!caixa) throw new Error('sem o balão');
    // A ponta é um triângulo: em fatias, a caixa inteira dela não conta como desenho.
    const fatias = (ponta: Element) => {
      const { left, top, width, height } = ponta.getBoundingClientRect();
      const vertices = (ponta.querySelector('path')?.getAttribute('d') ?? '').match(/\d+/g);
      const [, , larguraDaTela = NaN] = (ponta.getAttribute('viewBox') ?? '')
        .split(' ')
        .map(Number);
      if (vertices?.length !== 6) throw new Error('a ponta não é um triângulo');
      const [a = NaN, , bico = NaN, , b = NaN] = vertices.map(Number);
      const deCabecaParaBaixo = getComputedStyle(ponta).rotate === '180deg';
      return Array.from({ length: 16 }, (_, i) => {
        const x = (base: number) => ((base + ((bico - base) * i) / 16) / larguraDaTela) * width;
        const [de, ate] = [x(a), x(b)];
        const y = deCabecaParaBaixo ? height - ((i + 1) * height) / 16 : (i * height) / 16;
        return new DOMRect(left + de, top + y, ate - de, height / 16);
      });
    };
    const desenhos = [
      caixa.getBoundingClientRect(),
      ...[...caixa.querySelectorAll('svg')].filter((p) => p.checkVisibility()).flatMap(fatias),
    ];
    const alvos = [
      ...[...figura.querySelectorAll('.quem-constroi-lugar')].map((lugar) => ({
        nome: lugar.getAttribute('aria-label') ?? '',
        caixa: lugar.getBoundingClientRect(),
        // A ponta encosta no próprio bot de propósito: ali o anel não conta.
        folga: 0,
      })),
      ...[...figura.querySelectorAll('.quem-constroi-lugar[aria-expanded="false"]')].map((l) => ({
        nome: `o anel de ${l.getAttribute('aria-label')}`,
        caixa: l.getBoundingClientRect(),
        folga: anel,
      })),
      ...[...document.querySelectorAll('main :is(h1, h2, h3, p, li, a, button, summary)')]
        .filter(
          (texto) =>
            !texto.matches('.quem-constroi-lugar, [role="status"] *, [aria-hidden="true"] *') &&
            texto.checkVisibility({ visibilityProperty: true }),
        )
        .map((texto) => ({
          nome: texto.textContent?.trim() ?? '',
          caixa: texto.getBoundingClientRect(),
          folga: 0,
        })),
    ];
    const cobertos = alvos
      .filter(({ caixa: b, folga }) =>
        desenhos.some(
          (a) =>
            a.left < b.right + folga &&
            b.left - folga < a.right &&
            a.top < b.bottom + folga &&
            b.top - folga < a.bottom,
        ),
      )
      .map(({ nome }) => nome);
    const { left, right } = caixa.getBoundingClientRect();
    if (left < 0 || right > document.documentElement.clientWidth) cobertos.push('a borda da tela');
    return cobertos;
  }, ANEL);
}

/** Quanto a pupila saiu do centro do olho, nas unidades do desenho. */
async function olhar(pagina: Page, nome: string): Promise<{ x: number; y: number }> {
  return faixa(pagina).evaluate((figura, qual) => {
    const desenho = figura.querySelector(`[data-bot="${qual}"]`);
    const olho = desenho?.querySelector('.bot-olho');
    const pupila = desenho?.querySelector('[data-parte="pupila"]');
    if (!olho || !pupila) throw new Error(`sem os olhos de ${qual}`);
    const [a, b] = [olho.getBoundingClientRect(), pupila.getBoundingClientRect()];
    // O olho tem 16 unidades.
    const escala = a.width / 16;
    return {
      x: (b.x + b.width / 2 - a.x - a.width / 2) / escala,
      y: (b.y + b.height / 2 - a.y - a.height / 2) / escala,
    };
  }, nome);
}

test.describe('a carga da ilha', () => {
  test('o arquivo só é pedido perto da faixa, e a página não se mexe quando ela monta', async ({
    page,
  }) => {
    const pedidos: string[] = [];
    page.on('request', (pedido) => {
      if (ARQUIVO_DA_ILHA.test(new URL(pedido.url()).pathname)) pedidos.push(pedido.url());
    });
    // Numa tela alta, a faixa já está a menos de uma tela de entrar na abertura.
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 1280 }),
      height: 500,
    });
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => document.fonts.ready);
    const medidas = () =>
      faixa(page).evaluate((figura) => ({
        pagina: document.documentElement.scrollHeight,
        altura: figura.getBoundingClientRect().height,
        alto: figura.getBoundingClientRect().top + scrollY,
      }));
    const antes = await medidas();
    expect(pedidos, 'na abertura').toEqual([]);

    await irAFaixa(page);
    await expect(bot(page, 'Lead')).toBeVisible();

    expect(pedidos).toHaveLength(1);
    expect(new URL(pedidos[0] ?? '').origin).toBe(site());
    // O Firefox devolve as frações com um erro na quarta casa.
    const depois = await medidas();
    expect(depois.pagina).toBe(antes.pagina);
    expect(depois.altura).toBeCloseTo(antes.altura, 1);
    expect(depois.alto).toBeCloseTo(antes.alto, 1);
  });

  test('a faixa montada tem a altura da parada, com a letra em 16, 20 e 32 px', async ({
    page,
    context,
  }) => {
    const parada = await context.newPage();
    await semJavaScript(parada);
    await parada.goto(`${site()}/pt/`);
    await abrirAFaixa(page);
    const altura = (pagina: Page) =>
      faixa(pagina).evaluate((figura) => figura.getBoundingClientRect().height);

    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      await mudarALetra(parada, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 720 });
        await parada.setViewportSize({ width, height: 720 });

        expect(await altura(page), `${width} px, letra ${raiz}`).toBeCloseTo(
          await altura(parada),
          0,
        );
      }
    }
  });

  test('sem o arquivo da ilha, a faixa fica parada, com as quatro falas', async ({ page }) => {
    // O pedido sai e nunca é respondido. O que falha de vez é o caso de QuemConstroi.test.tsx: aqui, o
    // próprio navegador o anotaria no console.
    let pedido = () => {};
    const pedida = new Promise<void>((pronto) => {
      pedido = pronto;
    });
    await page.route(ARQUIVO_DA_ILHA, () => pedido());
    // Numa tela alta, a faixa já está perto na abertura, e o WebKit espera o arquivo para dar a página
    // por carregada.
    await page.setViewportSize({ width: larguras()[0] ?? NaN, height: 500 });
    await page.goto(`${site()}/pt/`);
    await irAFaixa(page);
    await pedida;
    await expect(faixa(page).locator('figcaption p')).toHaveCount(4);

    await expect(faixa(page).getByText('Essa é pesada!')).toBeVisible();
    await expect(faixa(page).getByRole('button')).toHaveCount(0);
  });
});

test.describe('sem JavaScript', () => {
  test('os quatro bots parados e as quatro falas em texto, sem botão nem dica', async ({
    page,
  }) => {
    await semJavaScript(page);
    await page.goto(`${site()}/pt/`);

    await expect(faixa(page).locator('[data-bot]')).toHaveCount(4);
    for (const fala of [
      'Essa é pesada!',
      'Um pouco mais para a esquerda…',
      'Hmm… encaixou certinho. Aprovado!',
      'Liga!',
    ])
      await expect(faixa(page).getByText(fala)).toBeVisible();
    await expect(faixa(page).getByText('Escolha um bot')).toBeHidden();
    await expect(faixa(page).getByRole('button')).toHaveCount(0);
    expect(await faixa(page).evaluate((f) => f.getAnimations({ subtree: true }).length)).toBe(0);
  });
});

test.describe('o balão', () => {
  for (const [caminho, nomes] of [
    ['/pt/', BOTS],
    ['/en/', ['Builder', 'Designer', 'Reviewer', 'Lead']],
  ] as const)
    test(`em ${caminho}, não cobre bot, texto nem controle, com a letra em 16, 20 e 32 px`, async ({
      page,
    }) => {
      await abrirAFaixa(page, caminho);
      for (const raiz of LETRAS) {
        await mudarALetra(page, raiz);
        for (const width of larguras()) {
          await page.setViewportSize({ width, height: 900 });
          for (const nome of nomes) {
            // O clique de verdade é o dos outros testes: aqui, 36 vezes, ele só esperaria quadros.
            await page
              .getByRole('button', { name: new RegExp(`(Bot ${nome}|${nome} bot)`) })
              .dispatchEvent('click');
            await expect(balao(page)).toContainText(nome);

            expect(await cobertosPeloBalao(page), `${nome} em ${width} px, letra ${raiz}`).toEqual(
              [],
            );
            expect(await cabecaDoBalao(page), `${nome} em ${width} px, letra ${raiz}`).toEqual({
              linhasDaEtiqueta: 1,
              linhasDoFechar: 1,
              cobreAFala: false,
            });
          }
        }
      }
    });

  test('com a fala no limite de 120 caracteres, continua sem cobrir nada e cabe na reserva', async ({
    page,
  }) => {
    const longa = `${'palavra comprida '.repeat(7)}`.slice(0, 119) + '!';
    expect(longa).toHaveLength(120);
    await page.route(`${site()}/pt/`, async (rota) => {
      const resposta = await rota.fetch();
      const html = (await resposta.text()).replaceAll('Hmm… encaixou certinho. Aprovado!', longa);
      await rota.fulfill({ response: resposta, body: html });
    });
    await abrirAFaixa(page);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 900 });
        const antes = await faixa(page).evaluate((f) => f.getBoundingClientRect().height);
        await bot(page, 'Revisão').click();
        await expect(balao(page)).toContainText(longa);

        expect(await cobertosPeloBalao(page), `${width} px, letra ${raiz}`).toEqual([]);
        expect(await faixa(page).evaluate((f) => f.getBoundingClientRect().height)).toBeCloseTo(
          antes,
          1,
        );
        await page.keyboard.press('Escape');
      }
    }
  });

  // O bot no pé da tela, com o balão embaixo dele (celular), ou logo abaixo do cabeçalho, com o balão
  // em cima (de 768 px para cima). O cabeçalho cresce com a letra.
  test('abre inteiro na tela, com o bot ainda à vista, no pé da tela e sob o cabeçalho', async ({
    page,
  }) => {
    await abrirAFaixa(page);
    const noPe = doProjeto({ celular: true, tablet: false, desktop: false });
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 800 });
        for (const nome of ['Builder', 'Lead'] as const) {
          await bot(page, nome).evaluate((botao, embaixo) => {
            const pe = document.querySelector('.cabecalho')?.getBoundingClientRect().bottom ?? NaN;
            const { top, bottom } = botao.getBoundingClientRect();
            const sobra = embaixo ? bottom - innerHeight + 8 : top - pe - 8;
            scrollBy({ top: sobra, behavior: 'instant' });
          }, noPe);

          await bot(page, nome).click();
          await expect(balao(page)).toContainText(nome);

          await expect(async () => {
            const { tela, pe, doBot, fala } = await faixa(page).evaluate((figura) => {
              const medir = (elemento: Element | null | undefined) => {
                const caixa = elemento?.getBoundingClientRect();
                return { alto: caixa?.top ?? NaN, baixo: caixa?.bottom ?? NaN };
              };
              return {
                tela: innerHeight,
                pe: medir(document.querySelector('.cabecalho')).baixo,
                doBot: medir(figura.querySelector('[aria-expanded="true"]')),
                fala: medir(figura.querySelector('.quem-constroi-balao')),
              };
            });
            const onde = `${nome} em ${width} px, letra ${raiz}`;
            expect(fala.alto, onde).toBeGreaterThanOrEqual(pe);
            expect(fala.baixo, onde).toBeLessThanOrEqual(tela);
            expect(doBot.alto, onde).toBeGreaterThanOrEqual(pe);
            expect(doBot.baixo, onde).toBeLessThanOrEqual(tela);
          }).toPass({ timeout: 3000 });
          await page.keyboard.press('Escape');
          await expect(balao(page)).toBeEmpty();
        }
      }
    }
  });

  // WCAG 1.4.12: entrelinha de 1,5, 2em entre parágrafos, 0,12em entre letras e 0,16em entre palavras.
  test('com o espaçamento de texto da WCAG, continua sem cobrir nada', async ({ page }) => {
    await abrirAFaixa(page);
    await acrescentarRegra(
      page,
      '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }',
    );
    await acrescentarRegra(page, 'p { margin-bottom: 2em !important }');
    // Com poucas falas, nada além da reserva segura a altura da faixa.
    await acrescentarRegra(page, '.quem-constroi-falas { display: none !important }');
    const altura = () => faixa(page).evaluate((f) => f.getBoundingClientRect().height);
    for (const width of larguras()) {
      await page.setViewportSize({ width, height: 900 });
      const antes = await altura();
      for (const nome of BOTS) {
        await bot(page, nome).dispatchEvent('click');
        await expect(balao(page)).toContainText(nome);

        expect(await cobertosPeloBalao(page), `${nome} em ${width} px`).toEqual([]);
        expect((await cabecaDoBalao(page)).cobreAFala, `${nome} em ${width} px`).toBe(false);
        expect(await altura(), `a faixa com ${nome} em ${width} px`).toBeCloseTo(antes, 1);
      }
      await page.keyboard.press('Escape');
      await expect(balao(page)).toBeEmpty();
    }
  });

  test('a dica entra no lugar das falas e, no celular, desce para junto do balão', async ({
    page,
  }) => {
    await abrirAFaixa(page);
    const dica = faixa(page).getByText('Escolha um bot');
    await expect(dica).toBeVisible();
    await expect(faixa(page).locator('figcaption')).toBeHidden();
    const altura = await faixa(page).evaluate((f) => f.getBoundingClientRect().height);
    const antes = (await dica.boundingBox())?.y ?? NaN;

    await bot(page, 'Revisão').click();
    await expect(balao(page)).toContainText('Aprovado!');

    const vao = await faixa(page).evaluate((figura) => {
      const [a, b] = ['.quem-constroi-balao', '.quem-constroi-dica'].map((seletor) =>
        figura.querySelector(seletor)?.getBoundingClientRect(),
      );
      return (b?.top ?? NaN) - (a?.bottom ?? NaN);
    });
    const depois = (await dica.boundingBox())?.y ?? NaN;
    // A fala da Revisão é a mais longa: o balão dela enche a reserva, e sobram os 16 px do desenho.
    if (doProjeto({ celular: true, tablet: false, desktop: false })) expect(vao).toBeCloseTo(16, 0);
    else expect(depois).toBeCloseTo(antes, 0);
    expect(await faixa(page).evaluate((f) => f.getBoundingClientRect().height)).toBeCloseTo(
      altura,
      1,
    );
  });

  test('controle: acusa o balão em cima dos bots', async ({ page }) => {
    await abrirAFaixa(page);
    await acrescentarRegra(
      page,
      '.quem-constroi .quem-constroi-balao { top: auto; bottom: 0; left: 0; width: 100% }',
    );
    await acrescentarRegra(
      page,
      '.quem-constroi-lugar-do-balao { grid-area: 2 / 1; align-self: end }',
    );
    await bot(page, 'Lead').click();

    expect(await cobertosPeloBalao(page)).toContain('Bot Designer');
  });

  test('abre e fecha com o teclado, e o foco fica no bot, com o anel à vista', async ({ page }) => {
    await abrirAFaixa(page);
    await bot(page, 'Builder').focus();
    await page.keyboard.press(`Shift+${tab()}`);
    await page.keyboard.press(tab());
    await expect(bot(page, 'Builder')).toBeFocused();
    expect(
      await bot(page, 'Builder').evaluate((botao) => getComputedStyle(botao).outlineStyle),
    ).toBe('solid');

    await page.keyboard.press('Enter');
    await expect(balao(page)).toContainText('Essa é pesada!');
    await page.keyboard.press('Escape');
    await expect(balao(page)).toBeEmpty();
    await expect(bot(page, 'Builder')).toBeFocused();

    await page.keyboard.press('Space');
    await expect(balao(page)).toContainText('Essa é pesada!');
    await page.keyboard.press('Space');
    await expect(balao(page)).toBeEmpty();
  });

  test('o clique fora fecha, e escolher outro bot troca a fala', async ({ page }) => {
    await abrirAFaixa(page);
    await bot(page, 'Builder').click();
    await expect(balao(page)).toContainText('Essa é pesada!');
    await bot(page, 'Builder').click();
    await expect(balao(page)).toBeEmpty();
    await bot(page, 'Builder').click();
    await bot(page, 'Lead').click();
    await expect(balao(page)).toContainText('Liga!');
    await expect(balao(page)).not.toContainText('Essa é pesada!');

    await faixa(page).getByRole('heading').click();

    await expect(balao(page)).toBeEmpty();
  });
});

test.describe('no toque', () => {
  test.use({ hasTouch: true });

  test('abre, fecha com o toque fora, e os olhos vão ao último ponto tocado', async ({ page }) => {
    await abrirAFaixa(page);
    await bot(page, 'Revisão').tap();
    await expect(balao(page)).toContainText('Hmm… encaixou certinho. Aprovado!');
    await bot(page, 'Revisão').tap();
    await expect(balao(page)).toBeEmpty();
    await bot(page, 'Revisão').tap();
    await expect(balao(page)).toContainText('Hmm… encaixou certinho. Aprovado!');
    await faixa(page).getByRole('heading').tap();
    await expect(balao(page)).toBeEmpty();

    // O título fica à esquerda e acima do Lead. Em 1 s, o Lead não está trabalhando. O toque na
    // Revisão, na mesma linha, já deixa o olhar à esquerda: é a altura que diz qual foi o último.
    await noInstante(page, 1000);
    await expect.poll(async () => (await olhar(page, 'lead')).y).toBeLessThan(-0.2);
    expect((await olhar(page, 'lead')).x).toBeLessThan(-1);
  });
});

test.describe('o laço', () => {
  test('em 6 s, só com transform e opacity', async ({ page }) => {
    await abrirAFaixa(page);

    const { duracoes, propriedades } = await faixa(page).evaluate((figura) => {
      const animacoes = figura.getAnimations({ subtree: true });
      const efeitos = animacoes.map((animacao) => animacao.effect as KeyframeEffect);
      const doQuadro = ['offset', 'computedOffset', 'easing', 'composite'];
      return {
        duracoes: [...new Set(efeitos.map((efeito) => efeito.getTiming().duration))],
        propriedades: [
          ...new Set(
            efeitos.flatMap((efeito) => efeito.getKeyframes().flatMap((q) => Object.keys(q))),
          ),
        ].filter((nome) => !doQuadro.includes(nome)),
      };
    });

    expect(duracoes.sort()).toEqual([CICLO, LACO]);
    expect(propriedades.sort()).toEqual(['opacity', 'rotate', 'scale', 'translate']);
  });

  // O quadro da tela 1A: a peça nova na cabeça do Builder, a do meio no encaixe e a pronta ligada.
  test('cada peça vai da cabeça do Builder ao encaixe e à ponta da linha', async ({ page }) => {
    await abrirAFaixa(page);
    const bots = await lugarDosBots(page);

    await noInstante(page, 2300);
    const primeiro = await pecas(page);
    expect(primeiro.api.meio, 'sobre o Builder').toBeCloseTo(bots.builder?.meio ?? NaN, -1);
    expect(primeiro.api.y).toBeLessThan(bots.builder?.alto ?? NaN);
    expect(primeiro.api.estado).toBe('solta');
    expect(primeiro.banco.estado).toBe('firme');
    expect(primeiro.docker.estado).toBe('ligada');
    expect(primeiro.banco.meio).toBeGreaterThan(bots.designer?.meio ?? NaN);
    expect(primeiro.banco.meio).toBeLessThan(bots.revisao?.meio ?? NaN);
    expect(primeiro.docker.meio).toBeGreaterThan(primeiro.banco.meio);

    // Um laço depois, cada peça está no lugar da que ia à frente.
    await noInstante(page, 2300 + LACO);
    const segundo = await pecas(page);
    expect(segundo.api.meio).toBeCloseTo(primeiro.banco.meio, 0);
    expect(segundo.banco.meio).toBeCloseTo(primeiro.docker.meio, 0);
    expect(segundo.docker.meio).toBeCloseTo(primeiro.api.meio, 0);
    expect([segundo.docker.estado, segundo.api.estado, segundo.banco.estado]).toEqual([
      'solta',
      'firme',
      'ligada',
    ]);
  });

  test('o Designer encaixa, a Revisão carimba e o Lead liga a linha', async ({ page }) => {
    await abrirAFaixa(page);
    const ver = (seletor: string) =>
      faixa(page)
        .locator(seletor)
        .evaluate((parte) => {
          const { opacity, rotate } = getComputedStyle(parte);
          return { opacidade: Number(opacity), giro: rotate };
        });

    await noInstante(page, 2000);
    expect((await ver('.quem-constroi-peca-banco')).giro).toBe('-1.5deg');
    expect((await ver('.quem-constroi-selo')).opacidade).toBe(0);
    await noInstante(page, 3000);
    expect((await ver('.quem-constroi-peca-banco')).giro).toMatch(/^(0deg|none)$/);

    await noInstante(page, 4000);
    expect((await ver('.quem-constroi-selo')).opacidade).toBe(1);
    expect((await ver('.quem-constroi-linha-tracejada')).opacidade).toBe(1);
    expect((await ver('.quem-constroi-linha-do-encaixe')).opacidade).toBe(0);
    expect((await pecas(page)).banco.estado).toBe('firme');

    await noInstante(page, 5150);
    expect((await ver('.quem-constroi-linha-do-encaixe')).opacidade).toBe(1);
    expect((await pecas(page)).banco.estado).toBe('ligada');
  });

  // Cada um trabalha na sua vez, e só o corpo dele se mexe. O giro é do desenho do bot, dentro do botão.
  test('os quatro bots trabalham, cada um na sua vez, e nenhum fica sob a linha', async ({
    page,
  }) => {
    await abrirAFaixa(page);
    const quadros = [];
    for (let ms = 0; ms < LACO; ms += 250) {
      await noInstante(page, ms);
      quadros.push(
        await faixa(page).evaluate((figura) =>
          [...figura.querySelectorAll('.quem-constroi-lugar')].map((lugar) => {
            const { x, y, width, height } = lugar.getBoundingClientRect();
            const desenho = lugar.querySelector('.quem-constroi-bot');
            const { rotate, translate, scale } = getComputedStyle(desenho ?? lugar);
            // No meio do bot e na altura em que a linha passa: 59 dos 148 do desenho.
            const pontos = [1 / 2, 1 - 59 / 148].map((parte) =>
              document.elementFromPoint(x + width / 2, y + height * parte),
            );
            return {
              bot: lugar.querySelector('[data-bot]')?.getAttribute('data-bot') ?? '',
              gira: parseFloat(rotate) !== 0,
              andou: `${translate} ${scale}`,
              aFrente: pontos.every((ponto) => lugar.contains(ponto)),
            };
          }),
        ),
      );
    }

    const todos = quadros.flat();
    expect(todos).toHaveLength((4 * LACO) / 250);
    expect(todos.filter(({ aFrente }) => !aFrente)).toEqual([]);
    expect(new Set(todos.map(({ andou }) => andou))).toEqual(new Set(['none none']));
    const girando = quadros.map((bots) => bots.filter(({ gira }) => gira).map((b) => b.bot));
    expect(girando.filter((bots) => bots.length > 1)).toEqual([]);
    expect([...new Set(girando.flat())]).toEqual(['builder', 'designer', 'revisao', 'lead']);
  });

  test('nenhum bot sai do lugar, e nada cobre texto nem abre rolagem de lado, no ciclo inteiro', async ({
    page,
  }) => {
    await abrirAFaixa(page);
    const instantes = Array.from({ length: CICLO / 500 }, (_, i) => i * 500);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of larguras()) {
        await page.setViewportSize({ width, height: 720 });
        const antes = await lugarDosBots(page);
        const { cobertos, textos, desenhos, sobra } = await textosCobertos(page, instantes);

        expect(textos, 'há texto para conferir').toBeGreaterThan(10);
        expect(desenhos, 'há desenho para conferir').toBeGreaterThan(8 * instantes.length);
        expect(cobertos, `${width} px, letra ${raiz}`).toEqual([]);
        expect(sobra, `rolagem de lado em ${width} px, letra ${raiz}`).toBeLessThanOrEqual(0);
        expect(await lugarDosBots(page)).toEqual(antes);
      }
    }
  });

  test('controle: acusa a peça que passa por cima do título', async ({ page }) => {
    await abrirAFaixa(page);
    await acrescentarRegra(page, '.quem-constroi-titulo { position: fixed; inset: 0 }');

    const { cobertos } = await textosCobertos(page, [2000]);

    expect(cobertos.join()).toContain('Quem constrói');
  });

  test('para com a faixa fora da tela e volta de onde parou', async ({ page }) => {
    await abrirAFaixa(page);
    const estados = () =>
      faixa(page).evaluate((figura) => [
        ...new Set(figura.getAnimations({ subtree: true }).map(({ playState }) => playState)),
      ]);
    expect(await estados()).toEqual(['running']);
    // Longe do começo: um laço que recomeçasse não chegaria aqui a tempo.
    await faixa(page).evaluate((figura) => {
      for (const animacao of figura.getAnimations({ subtree: true })) animacao.currentTime = 4000;
    });
    const relogio = () =>
      faixa(page).evaluate((figura) =>
        Math.max(...figura.getAnimations({ subtree: true }).map((a) => Number(a.currentTime))),
      );

    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(faixa(page)).toHaveAttribute('data-laco', 'parado');
    expect(await estados()).toEqual(['paused']);
    const parou = await relogio();
    expect(parou).toBeGreaterThanOrEqual(4000);

    await irAFaixa(page);
    await expect(faixa(page)).toHaveAttribute('data-laco', 'rodando');
    expect(await estados()).toEqual(['running']);
    expect(await relogio()).toBeGreaterThanOrEqual(parou);
  });
});

test.describe('os olhos', () => {
  test('seguem o mouse, até 4 unidades do centro', async ({ page }) => {
    await abrirAFaixa(page);
    await noInstante(page, 1000);
    const { x, y, width } = await caixaDoLead(page);

    await page.mouse.move(2, y);
    await expect.poll(async () => (await olhar(page, 'lead')).x).toBeLessThan(-3);
    await page.mouse.move(x + width / 2, 2);
    await expect.poll(async () => (await olhar(page, 'lead')).y).toBeLessThan(-3);

    const { x: dx, y: dy } = await olhar(page, 'lead');
    expect(Math.hypot(dx, dy)).toBeLessThan(4.2);
  });

  test('seguem o foco do teclado', async ({ page }) => {
    await abrirAFaixa(page);
    await noInstante(page, 1000);
    await bot(page, 'Designer').focus();
    await page.keyboard.press(`Shift+${tab()}`);
    await expect(bot(page, 'Builder')).toBeFocused();

    await expect.poll(async () => (await olhar(page, 'lead')).x).toBeLessThan(-3);
  });

  test('quem trabalha olha para a peça, mesmo com o ponteiro do outro lado', async ({ page }) => {
    await abrirAFaixa(page);
    const { x, y, width } = await caixaDoLead(page);
    await page.mouse.move(x + width, y + 2);

    // A peça fica à esquerda da Revisão; no celular, em cima.
    await noInstante(page, 3500);
    expect((await olhar(page, 'revisao')).x).toBeLessThan(-1);
    // Quando ela termina, volta a seguir o ponteiro, que está à direita.
    await noInstante(page, 5500);
    await expect.poll(async () => (await olhar(page, 'revisao')).x).toBeGreaterThan(1);
  });

  test('com um bot falando, os outros olham para ele, até quem trabalha', async ({ page }) => {
    await abrirAFaixa(page);
    await bot(page, 'Lead').click();
    await noInstante(page, 3500);

    await expect.poll(async () => (await olhar(page, 'revisao')).x).toBeGreaterThan(1);
    expect((await olhar(page, 'builder')).x).toBeGreaterThan(3);
  });
});

// As animações que começam na faixa, desde já, e o bot de cada uma.
async function anotarAnimacoes(pagina: Page): Promise<() => Promise<string[]>> {
  const nomes = await faixa(pagina).evaluateHandle((figura) => {
    const lista: string[] = [];
    figura.addEventListener('animationstart', (evento) => {
      const lugar = (evento.target as Element).closest('.quem-constroi-lugar');
      const qual = lugar?.querySelector('[data-bot]')?.getAttribute('data-bot') ?? '';
      lista.push(`${(evento as AnimationEvent).animationName} ${qual}`);
    });
    return lista;
  });
  return () => nomes.jsonValue();
}

test('o bot escolhido pula, e só ele', async ({ page }) => {
  await abrirAFaixa(page);
  const animacoes = await anotarAnimacoes(page);

  await bot(page, 'Lead').click();

  await expect.poll(animacoes).toContain('quem-constroi-pula lead');
  expect((await animacoes()).filter((nome) => nome.startsWith('quem-constroi-pula'))).toHaveLength(
    1,
  );
});

test.describe('com movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('nada se move, nem os olhos, e o bot ainda fala, sem pular', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await irAFaixa(page);
    await expect(bot(page, 'Lead')).toBeVisible();
    const animacoes = await anotarAnimacoes(page);
    await bot(page, 'Lead').click();
    await expect(balao(page)).toContainText('Liga!');
    await page.mouse.move(2, 2);
    await page.evaluate(() => new Promise((pronto) => requestAnimationFrame(pronto)));

    expect(await animacoes()).toEqual([]);
    expect(await faixa(page).evaluate((f) => f.getAnimations({ subtree: true }).length)).toBe(0);
    for (const nome of ['builder', 'designer', 'revisao', 'lead']) {
      const { x, y } = await olhar(page, nome);
      expect(Math.hypot(x, y), nome).toBeLessThan(0.05);
    }
    expect((await pecas(page)).banco.estado, 'a peça já ligada').toBe('ligada');
  });

  test('ligado com a faixa andando, para tudo e devolve os olhos ao centro', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await abrirAFaixa(page);
    await noInstante(page, 1000);
    await page.mouse.move(2, 2);
    await expect.poll(async () => (await olhar(page, 'lead')).x).toBeLessThan(-1);

    await page.emulateMedia({ reducedMotion: 'reduce' });

    await expect.poll(async () => Math.abs((await olhar(page, 'lead')).x)).toBeLessThan(0.05);
    expect(await faixa(page).evaluate((f) => f.getAnimations({ subtree: true }).length)).toBe(0);
  });
});

test.describe('acessibilidade da faixa', () => {
  const analisar = async (pagina: Page) =>
    (
      await new AxeBuilder({ page: pagina })
        .include('.quem-constroi')
        .withTags(TAGS_DO_AXE)
        .analyze()
    ).violations;

  test('sem violação do axe parada, montada e com cada balão', async ({ page, context }) => {
    const parada = await context.newPage();
    await semJavaScript(parada);
    await parada.goto(`${site()}/pt/`);
    await expect(faixa(parada).getByText('Liga!')).toBeVisible();
    expect(await analisar(parada), 'parada').toEqual([]);

    await abrirAFaixa(page);
    expect(await analisar(page), 'montada').toEqual([]);
    for (const nome of BOTS) {
      await bot(page, nome).click();
      await expect(balao(page)).toContainText(nome);
      expect(await analisar(page), nome).toEqual([]);
    }
  });

  test('controle: acusa um bot sem nome', async ({ page }) => {
    await abrirAFaixa(page);
    await bot(page, 'Lead').evaluate((botao) => botao.removeAttribute('aria-label'));

    expect((await analisar(page)).map(({ id }) => id)).toEqual(['button-name']);
  });

  // As cores forçadas não chegam ao SVG: o contorno, a tinta e o nome da peça precisam ir à cor do
  // texto do sistema, e os corpos, à do fundo. O balão aberto entra com a ponta que estiver à vista.
  const foraDoContraste = (pagina: Page) =>
    faixa(pagina).evaluate((figura) => {
      const cor = (nome: string) => {
        const amostra = document.createElement('i');
        amostra.style.color = nome;
        document.body.append(amostra);
        const valor = getComputedStyle(amostra).color;
        amostra.remove();
        return valor;
      };
      const [fundo, texto] = [cor('Canvas'), cor('CanvasText')];
      const partes = [
        ['.quem-constroi-bot, .quem-constroi-peca', 'stroke', texto],
        ['.quem-constroi-ponta, .quem-constroi-ponta-longa', 'stroke', texto],
        ['.quem-constroi-ponta, .quem-constroi-ponta-longa', 'fill', fundo],
        ['.quem-constroi-fundo, .quem-constroi-azul, .quem-constroi-papel', 'fill', fundo],
        ['.quem-constroi-nervuras, .quem-constroi-registro', 'stroke', texto],
        ['.quem-constroi-tinta, .quem-constroi-nome-da-peca', 'fill', texto],
      ] as const;
      return partes.flatMap(([seletor, propriedade, esperada]) => {
        const desenhos = [...figura.querySelectorAll(seletor)];
        if (desenhos.length === 0) return [`nada em ${seletor}`];
        return desenhos
          .filter((desenho) => getComputedStyle(desenho)[propriedade] !== esperada)
          .map((desenho) => `${propriedade} de ${desenho.getAttribute('class')}`);
      });
    });

  test('no alto contraste, os bots, as peças e o balão continuam à vista', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await abrirAFaixa(page);
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    for (const nome of ['Lead', 'Builder']) {
      await bot(page, nome).click();
      await expect(balao(page)).toContainText(nome);

      expect(await foraDoContraste(page), nome).toEqual([]);
    }

    // Controle: um contorno da cor do fundo é acusado.
    await acrescentarRegra(page, '.quem-constroi .quem-constroi-bot { stroke: Canvas !important }');
    expect(await foraDoContraste(page)).toHaveLength(4);
    await acrescentarRegra(page, '.quem-constroi .quem-constroi-ponta { fill: red !important }');
    expect(await foraDoContraste(page)).toContain('fill de quem-constroi-ponta');
  });
});

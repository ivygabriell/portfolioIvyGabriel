// O ecossistema no navegador (R-37), com as fixtures, que têm dois projetos no caminho e o do
// método. Parado: o mapa e as frases à vista, nada que se cobre, o alto contraste e o axe. Na viagem:
// a cena só depende da rolagem, que ninguém segura nem desvia, e a frase cabe sempre inteira. O HTML
// é conferido em src/secoes/ecossistema/Ecossistema.test.tsx, e a conta, em camera.test.ts.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
const SECAO = 'section[aria-labelledby="ecossistema"]';
const ARQUIVO = /\/assets\/Ecossistema\.ilha-[\w-]+\.js$/;
const NOMES = {
  pt: ['Projeto fictício', 'Projeto com planejada', 'Outro projeto fictício'],
  en: ['Sample project', 'Project with planned items', 'Another sample project'],
} as const;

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
const NO_PROJETO = { celular: 360, tablet: 768, desktop: 1280 } as const;
const LETRAS = ['16px', '20px', '32px'] as const;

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

// Os textos que se cobrem ou saem da tela. O nome no mapa conta com o disco dele por perto: os dois
// não se tocam.
async function textosRuins(pagina: Page): Promise<string[]> {
  return pagina.locator(SECAO).evaluate((secao) => {
    const caixas = [
      ...secao.querySelectorAll(
        'h2, .secao-frase, .ecossistema-disco, .ecossistema-rotulo, h3, .ecossistema-frase',
      ),
    ]
      .filter((elemento) => elemento.checkVisibility({ opacityProperty: true }))
      .map((elemento) => {
        const trecho = document.createRange();
        trecho.selectNodeContents(elemento);
        const caixa = (
          elemento.matches('.ecossistema-disco') ? elemento : trecho
        ).getBoundingClientRect();
        return { nome: elemento.textContent || elemento.className, caixa };
      });
    const fora = caixas
      .filter(({ caixa }) => caixa.left < 0 || caixa.right > document.documentElement.clientWidth)
      .map(({ nome }) => `${nome}: fora da tela`);
    const cobertos = caixas.flatMap(({ nome, caixa: a }, i) =>
      caixas
        .slice(i + 1)
        .filter(
          ({ caixa: b }) =>
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
        )
        .map((outro) => `${nome} × ${outro.nome}`),
    );
    return [...fora, ...cobertos];
  });
}

// Os scripts chegam vazios, e a folha, com as perguntas de scripting já respondidas, como em
// tests/tela/estrutura.spec.ts: só assim o CSS também fica sem JavaScript.
async function semJavaScript(pagina: Page): Promise<void> {
  await pagina.route(`${site()}/**`, async (rota) => {
    const tipo = rota.request().resourceType();
    if (tipo === 'script')
      return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    if (tipo !== 'stylesheet') return rota.fallback();
    const resposta = await rota.fetch();
    const folha = await resposta.text();
    const body = folha
      .replaceAll(/\(scripting: ?enabled\)/g, '(width < 0px)')
      .replaceAll(/\(scripting: ?none\)/g, '(width >= 0px)');
    if (body === folha) throw new Error('a folha do site não pergunta por scripting');
    return rota.fulfill({ response: resposta, body });
  });
}

// O estado parado não guarda a altura da viagem nem prende nada à tela.
async function esperarSemReserva(pagina: Page, quando: string): Promise<void> {
  const { minima, posicao } = await pagina.locator(SECAO).evaluate((secao) => ({
    minima: getComputedStyle(secao).minHeight,
    posicao: getComputedStyle(secao.firstElementChild as Element).position,
  }));
  expect(['auto', '0px'], `altura guardada, ${quando}`).toContain(minima);
  expect(posicao, quando).toBe('static');
}

test('sem JavaScript e com movimento normal, o mapa e as frases à vista, sem a altura da viagem', async ({
  page,
}) => {
  const idioma = doProjeto({ celular: 'pt', tablet: 'en', desktop: 'pt' } as const);
  await semJavaScript(page);
  await page.goto(`${site()}/${idioma}/`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const secao = page.locator(SECAO);

  expect(
    await page.evaluate(() => matchMedia('(prefers-reduced-motion: no-preference)').matches),
    'controle: o movimento é o normal',
  ).toBe(true);
  await esperarSemReserva(page, 'sem JavaScript');
  await expect(secao.getByRole('heading', { level: 3 })).toHaveText([...NOMES[idioma]]);
  await expect(secao.getByRole('list')).toHaveCount(1);
  for (const frase of await secao.getByRole('listitem').all()) await expect(frase).toBeVisible();
  await expect(secao.locator('.ecossistema-disco').filter({ visible: true })).toHaveCount(3);
  await expect(secao.locator('.ecossistema-linhas').filter({ visible: true })).toHaveCount(1);
  expect(await textosRuins(page)).toEqual([]);
});

test.describe('parado', () => {
  test.use({ reducedMotion: 'reduce' });

  test('cada linha começa e acaba no meio de um disco', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 800 });
      const longe = await page.locator('.ecossistema-mapa').evaluate((mapa) => {
        const { x, y, width: largura, height: altura } = mapa.getBoundingClientRect();
        const discos = [...mapa.querySelectorAll('.ecossistema-disco')].map((disco) => {
          const caixa = disco.getBoundingClientRect();
          return { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
        });
        const linhas = [...mapa.querySelectorAll<SVGPathElement>('.ecossistema-linha')].filter(
          (linha) => linha.checkVisibility(),
        );
        return linhas.map((linha, i) => {
          const pontas = [linha.getPointAtLength(0), linha.getPointAtLength(1e6)];
          // O caminho tem dois projetos: a primeira linha vai, e a segunda volta.
          return pontas.map((ponta, j) => {
            const disco = discos[(i + j) % 2] ?? { x: 0, y: 0 };
            return Math.hypot(
              x + (ponta.x * largura) / 100 - disco.x,
              y + (ponta.y * altura) / 100 - disco.y,
            );
          });
        });
      });

      expect(longe, `${width} px`).toHaveLength(2);
      expect(Math.max(...longe.flat()), `${width} px`).toBeLessThan(1);
    }
  });

  test('nenhum texto se cobre nem sai da tela, com a letra em 16, 20 e 32 px', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 800 });

        expect(await textosRuins(page), `${width} px, letra ${raiz}`).toEqual([]);
      }
    }
  });

  test('também com o espaçamento de texto da WCAG 1.4.12', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      `${SECAO} * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }`,
    );
    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 800 });

      expect(await textosRuins(page), `${width} px`).toEqual([]);
    }
  });

  test('controle: acusa um texto em cima do outro e um fora da tela', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.ecossistema-frase { margin-top: -20px }');
    await acrescentarRegra(page, '.ecossistema-rotulo { margin-left: -900px }');

    const ruins = (await textosRuins(page)).join('\n');
    expect(ruins).toContain('Projeto fictício × recebe o pagamento fictício.');
    expect(ruins).toContain('fora da tela');
  });

  test('no alto contraste do sistema, os discos guardam a cor, e os textos se leem', async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(`${site()}/pt/`);

    const { discos, nome, fundo } = await page.locator(SECAO).evaluate((secao) => ({
      discos: [...secao.querySelectorAll('.ecossistema-disco')].map(
        (disco) => getComputedStyle(disco).backgroundColor,
      ),
      nome: getComputedStyle(secao.querySelector('h3') as Element).color,
      fundo: getComputedStyle(document.body).backgroundColor,
    }));
    expect(new Set([...discos, fundo]).size).toBe(4);
    expect(nome).not.toBe(fundo);
  });

  test('sem violação do axe', async ({ page }) => {
    await page.goto(`${site()}/${doProjeto({ celular: 'pt', tablet: 'en', desktop: 'pt' })}/`);
    await expect(page.locator(`${SECAO} h3`)).toHaveCount(3);

    const { violations } = await new AxeBuilder({ page })
      .include(SECAO)
      .withTags(TAGS_DO_AXE)
      .analyze();

    expect(violations).toEqual([]);
  });
});

// Leva a rolagem até uma parte da viagem, de 0 a 1, e espera a cena se arrumar.
async function rolarAte(pagina: Page, parte: number): Promise<void> {
  await pagina.locator(SECAO).evaluate(async (secao, quanto) => {
    const { top, height } = secao.getBoundingClientRect();
    const viagem = height - window.innerHeight;
    window.scrollTo({ top: window.scrollY + top + viagem * quanto, behavior: 'instant' });
    for (let quadro = 0; quadro < 5; quadro += 1)
      await new Promise((pronto) => requestAnimationFrame(pronto));
    // O que some e aparece acaba de mudar. O que se repete sem fim não conta.
    const finitas = secao
      .getAnimations({ subtree: true })
      .filter((animacao) => animacao.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.allSettled(finitas.map((animacao) => animacao.finished));
  }, parte);
}

const viagem = (pagina: Page) => pagina.locator(`${SECAO} [data-viagem="sim"]`);

async function abrirAViagem(pagina: Page, caminho = '/pt/'): Promise<void> {
  await pagina.goto(`${site()}${caminho}`, { waitUntil: 'load' });
  await rolarAte(pagina, 0);
  await expect(viagem(pagina)).toHaveCount(1);
  // A cena já segue a rolagem: a câmera chegou ao primeiro projeto.
  await expect(pagina.locator('[data-chegou]')).toHaveCount(1);
  await rolarAte(pagina, 0);
}

// Com o arquivo da seção preso, o load não chega no Firefox. Sem a folha de estilo, a página tem outra
// altura, e a rolagem pararia em outro lugar: ela já vale quando o cabeçalho tem a caixa dele.
async function abrirSemOLoad(pagina: Page): Promise<void> {
  await pagina.goto(`${site()}/pt/`, { waitUntil: 'domcontentloaded' });
  await expect(pagina.getByRole('banner')).toHaveCSS('display', 'flex');
  await pagina.evaluate(() => document.fonts.ready);
}

const alturaDaTela = (pagina: Page) => pagina.viewportSize()?.height ?? 0;
const naVez = (pagina: Page) => pagina.locator(`${SECAO} [data-na-vez] h3`);
const camera = (pagina: Page) =>
  pagina.locator('.ecossistema-mapa').evaluate((mapa) => getComputedStyle(mapa).transform);

test.describe('viagem', () => {
  test('rolar para baixo passa pelas paradas na ordem, e para cima, na ordem contrária', async ({
    page,
  }) => {
    const idioma = doProjeto({ celular: 'pt', tablet: 'en', desktop: 'pt' } as const);
    await abrirAViagem(page, `/${idioma}/`);
    const [primeiro, segundo, metodo] = NOMES[idioma];

    for (const [parte, nome] of [
      [0, primeiro],
      [0.55, segundo],
      [1, metodo],
      [0.55, segundo],
      [0, primeiro],
    ] as const) {
      await rolarAte(page, parte);
      await expect(naVez(page), `em ${parte}`).toHaveText([nome]);
      await expect(naVez(page)).toBeInViewport({ ratio: 1 });
    }
  });

  test('a cena depende só da rolagem: no mesmo ponto, vindo de cima ou de baixo, é a mesma', async ({
    page,
  }) => {
    await abrirAViagem(page);
    const vistas = new Set<string>();
    for (const parte of [0.1, 0.3, 0.8]) {
      await rolarAte(page, 0);
      await rolarAte(page, parte);
      const descendo = await camera(page);
      await rolarAte(page, 1);
      await rolarAte(page, parte);

      expect(await camera(page), `em ${parte}`).toBe(descendo);
      vistas.add(descendo);
    }
    expect(vistas.size, 'a câmera anda').toBe(3);
  });

  test('ninguém segura nem desvia a rolagem: a roda e o teclado andam o que andariam', async ({
    page,
  }) => {
    await abrirAViagem(page);
    const onde = () => page.evaluate(() => window.scrollY);
    const comeco = await onde();
    // Em px inteiros: o Firefox guarda a posição com um erro de milésimos.
    const andado = async () => Math.round((await onde()) - comeco);

    await page.mouse.move(100, 300);
    await page.mouse.wheel(0, 400);
    await expect.poll(andado).toBe(400);
    await page.mouse.wheel(0, -150);
    await expect.poll(andado).toBe(250);

    // Cada tecla anda quase uma tela, e nunca mais do que uma, nos dois sentidos.
    const parar = async () => {
      let [antes, iguais] = [await onde(), 0];
      while (iguais < 3) {
        await page.waitForTimeout(100);
        const agora = await onde();
        iguais = agora === antes ? iguais + 1 : 0;
        antes = agora;
      }
      return antes;
    };
    for (const [tecla, sentido] of [
      ['PageDown', 1],
      ['Space', 1],
      ['PageUp', -1],
      ['Shift+Space', -1],
    ] as const) {
      const antes = await parar();
      await page.keyboard.press(tecla);
      await expect.poll(onde, tecla).not.toBe(antes);
      const andou = ((await parar()) - antes) * sentido;

      expect(andou, tecla).toBeGreaterThan(alturaDaTela(page) / 2);
      expect(andou, tecla).toBeLessThanOrEqual(alturaDaTela(page));
    }

    // Parada a pessoa, a página não anda sozinha.
    const parou = await onde();
    await page.waitForTimeout(500);
    expect(await onde()).toBe(parou);
  });

  test('o Tab passa direto pela seção, que não tem controle', async ({ page }) => {
    await abrirAViagem(page);
    const lugarDoFoco = () =>
      page.locator(SECAO).evaluate((secao) => {
        const foco = document.activeElement;
        if (!foco || foco === document.body) return 'nada';
        const { top, bottom } = foco.getBoundingClientRect();
        if (bottom <= 0 || top >= window.innerHeight) return 'fora da tela';
        const onde = secao.compareDocumentPosition(foco);
        if (onde & Node.DOCUMENT_POSITION_CONTAINED_BY) return 'dentro';
        return onde & Node.DOCUMENT_POSITION_FOLLOWING ? 'depois' : 'antes';
      });
    // No Mac, o Tab do WebKit pula links e botões, e não para em nada. Quem diz se é assim é o próprio
    // navegador, longe da seção; nos outros, o foco que se perde reprova.
    const link = page.getByRole('banner').getByRole('link').first();
    await link.focus();
    await page.keyboard.press('Tab');
    const paraEmLinks = await link.evaluate(
      (este) => ![este, document.body].includes(document.activeElement as HTMLElement),
    );
    const titulo = page.locator('#ecossistema');

    await titulo.focus();
    await expect.poll(lugarDoFoco, 'controle: o foco começa no título').toBe('dentro');
    await page.keyboard.press('Tab');
    await expect.poll(lugarDoFoco).toBe(paraEmLinks ? 'depois' : 'nada');

    await titulo.focus();
    await expect.poll(lugarDoFoco, 'controle: de volta ao título').toBe('dentro');
    await page.keyboard.press('Shift+Tab');
    await expect.poll(lugarDoFoco, 'para trás').toBe(paraEmLinks ? 'antes' : 'nada');
  });

  test('em cada parada só se vê o que é dela', async ({ page }) => {
    await abrirAViagem(page);
    const vistos = (seletor: string) =>
      page
        .locator(`${SECAO} ${seletor}`)
        .evaluateAll((todos) =>
          todos
            .filter((elemento) => elemento.checkVisibility({ opacityProperty: true }))
            .map((elemento) => elemento.textContent),
        );
    const [primeiro, segundo, metodo] = NOMES.pt;

    for (const [parte, titulo, frase, discos, bots] of [
      [0, ['Ecossistema'], primeiro, 2, 1],
      [0.55, [], segundo, 1, 0],
      [1, ['Ecossistema'], metodo, 3, 3],
    ] as const) {
      await rolarAte(page, parte);

      expect(await vistos('h2'), `título, em ${parte}`).toEqual(titulo);
      expect(await vistos('h3'), `frase, em ${parte}`).toEqual([frase]);
      expect(await vistos('.ecossistema-disco'), `discos, em ${parte}`).toHaveLength(discos);
      expect(await vistos('.ecossistema-bot'), `bots, em ${parte}`).toHaveLength(bots);
    }
  });

  test('o leitor de tela tem a lista inteira em qualquer ponto da rolagem', async ({ page }) => {
    await abrirAViagem(page);
    for (const parte of [0, 0.4, 1]) {
      await rolarAte(page, parte);
      const secao = page.locator(SECAO);

      await expect(secao.getByRole('heading', { name: 'Ecossistema' })).toHaveCount(1);
      await expect(secao.getByRole('listitem')).toHaveCount(3);
      await expect(secao.getByRole('heading', { level: 3 })).toHaveCount(3);
    }
  });

  test('a página tem a mesma altura antes e depois de o arquivo da seção chegar', async ({
    page,
  }) => {
    let soltar = () => {};
    const solto = new Promise<void>((pronto) => (soltar = pronto));
    await page.route(ARQUIVO, async (rota) => {
      await solto;
      await rota.continue();
    });
    await abrirSemOLoad(page);
    await rolarAte(page, 0);
    const altura = () => page.locator(SECAO).evaluate((secao: HTMLElement) => secao.offsetHeight);
    const antes = await altura();
    await expect(viagem(page)).toHaveCount(0);

    soltar();
    await expect(viagem(page)).toHaveCount(1);

    expect(await altura()).toBe(antes);
    expect(antes).toBeCloseTo(alturaDaTela(page) * 4.4, -1);
  });

  test('se o arquivo da seção não chega, o mapa e as frases ficam, e rolar mostra tudo', async ({
    page,
  }) => {
    // O pedido fica sem resposta. O Firefox segura o load por ele.
    let pedidos = 0;
    await page.route(ARQUIVO, () => {
      pedidos += 1;
    });
    await abrirSemOLoad(page);
    await rolarAte(page, 0.2);
    await expect.poll(() => pedidos, 'controle: o arquivo foi pedido').toBe(1);

    await expect(page.locator('.ecossistema-mapa')).toBeInViewport();
    const frases = page.locator('.ecossistema-frase');
    await expect(frases).toHaveCount(3);
    await rolarAte(page, 1);
    await page.mouse.wheel(0, 200);
    await expect(frases.last()).toBeInViewport({ ratio: 1 });
    await expect(page.locator(`${SECAO} [data-viagem]`), 'a ilha não montou').toHaveCount(0);
  });

  test('fora da tela, nada se move; de volta, os bots andam no mapa', async ({ page }) => {
    await abrirAViagem(page);
    await rolarAte(page, 1);
    const bots = () =>
      page
        .locator('.ecossistema-bot')
        .evaluateAll((todos) => todos.map((bot) => getComputedStyle(bot).transform).join());
    const mudou = async () => {
      const antes = await bots();
      await page.waitForTimeout(400);
      return (await bots()) !== antes;
    };
    expect(await mudou(), 'à vista').toBe(true);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect.poll(mudou).toBe(false);

    await rolarAte(page, 1);
    await expect.poll(mudou, 'de volta').toBe(true);
  });

  test('passado o fim da viagem, os bots andam enquanto o mapa ainda se vê', async ({ page }) => {
    await abrirAViagem(page);
    await rolarAte(page, 1);
    await page.evaluate(async () => {
      window.scrollBy({ top: 250, behavior: 'instant' });
      // O observador avisa um quadro depois.
      for (let quadro = 0; quadro < 5; quadro += 1)
        await new Promise((pronto) => requestAnimationFrame(pronto));
    });
    const bot = () =>
      page.locator('.ecossistema-bot-anel').evaluate((anel) => getComputedStyle(anel).transform);
    const antes = await bot();

    await expect.poll(bot).not.toBe(antes);
    // Controle: a cena já sai por cima. Quem o diz é o mapa, que não anda: o bot dá a volta no anel.
    const mapa = page.locator('.ecossistema-mapa');
    await expect(mapa).toBeInViewport();
    await expect(mapa).not.toBeInViewport({ ratio: 1 });
  });

  test('quem salta para depois da seção e volta por baixo encontra a cena no mapa', async ({
    page,
  }) => {
    await abrirAViagem(page);
    await page.locator(SECAO).evaluate(async (secao) => {
      // Sai do alto da página, com a seção já montada e longe da tela.
      const quadros = async () => {
        for (let quadro = 0; quadro < 5; quadro += 1)
          await new Promise((pronto) => requestAnimationFrame(pronto));
      };
      window.scrollTo({ top: 0, behavior: 'instant' });
      await quadros();
      const { bottom } = secao.getBoundingClientRect();
      window.scrollBy({ top: bottom + 50, behavior: 'instant' });
      await quadros();
      // Só a metade de baixo da cena volta à tela.
      window.scrollBy({ top: -50 - window.innerHeight / 2, behavior: 'instant' });
      await quadros();
    });

    await expect(naVez(page)).toHaveText([NOMES.pt[2]]);
  });

  test('com menos movimento, no meio da viagem, a seção volta a ser a lista', async ({ page }) => {
    await abrirAViagem(page);
    await rolarAte(page, 0.5);

    await page.emulateMedia({ reducedMotion: 'reduce' });

    await expect(viagem(page)).toHaveCount(0);
    expect(await textosRuins(page)).toEqual([]);
    for (const nome of NOMES.pt)
      await expect(
        page.locator(SECAO).getByRole('heading', { name: nome, exact: true }),
      ).toBeVisible();
    const { altura, tela } = await page.locator(SECAO).evaluate((secao: HTMLElement) => ({
      altura: secao.scrollHeight - secao.offsetHeight,
      tela: secao.offsetHeight / window.innerHeight,
    }));
    expect(altura).toBeLessThanOrEqual(1);
    expect(tela).toBeLessThan(3);
  });
});

// Os textos que se veem: inteiros na tela, sem se cobrir e sem disco por cima, e nada sobra dos lados
// da página. Abaixo de 1000 px, o disco do projeto seguinte pode passar por trás da frase, que
// tem fundo: só conta o que fica na frente dela ou atrás de um texto sem fundo.
async function cortados(pagina: Page): Promise<string[]> {
  return pagina.locator(SECAO).evaluate((secao) => {
    const caixas = [
      ...secao.querySelectorAll(
        'h2, .secao-frase, h3, .ecossistema-frase, .ecossistema-disco, .ecossistema-rotulo',
      ),
    ]
      .filter((elemento) => elemento.checkVisibility({ opacityProperty: true }))
      .map((elemento) => {
        const trecho = document.createRange();
        trecho.selectNodeContents(elemento);
        const disco = elemento.matches('.ecossistema-disco');
        const caixa = (disco ? elemento : trecho).getBoundingClientRect();
        const onde = elemento.matches('.ecossistema-rotulo') ? 'no mapa: ' : '';
        const nome = disco ? 'disco' : `${onde}${elemento.textContent}`;
        return { nome, disco, caixa, elemento };
      });
    const textos = caixas.filter(({ disco }) => !disco);
    const passaPorTras = (disco: Element, texto: Element, x: number, y: number) => {
      const frase = texto.closest('.ecossistema-parada');
      if (!frase || getComputedStyle(frase).backgroundColor === 'rgba(0, 0, 0, 0)') return false;
      const daFrenteParaTras = document.elementsFromPoint(x, y);
      const daFrase = daFrenteParaTras.indexOf(frase);
      return daFrase >= 0 && !daFrenteParaTras.slice(0, daFrase).includes(disco);
    };
    const fora = textos
      .filter(
        ({ caixa }) =>
          caixa.top < 0 ||
          caixa.bottom > window.innerHeight ||
          caixa.left < 0 ||
          caixa.right > document.documentElement.clientWidth,
      )
      .map(({ nome }) => `${nome}: cortado`);
    const cobertos = textos.flatMap(({ nome, caixa: a, elemento: texto }) =>
      caixas
        .filter(({ nome: outro, caixa: b, disco, elemento }) => {
          const [esquerda, direita] = [Math.max(a.left, b.left), Math.min(a.right, b.right)];
          const [alto, baixo] = [Math.max(a.top, b.top), Math.min(a.bottom, b.bottom)];
          if (outro === nome || direita - esquerda <= 1 || baixo - alto <= 1) return false;
          const [x, y] = [(esquerda + direita) / 2, (alto + baixo) / 2];
          return !(disco && passaPorTras(elemento, texto, x, y));
        })
        .map((outro) => `${nome} × ${outro.nome}`),
    );
    const { scrollWidth, clientWidth } = document.documentElement;
    const sobra = scrollWidth > clientWidth ? ['a página rola para o lado'] : [];
    return [...fora, ...cobertos, ...sobra];
  });
}

test.describe('a frase cabe inteira', () => {
  // As telas dos aparelhos, a do zoom de 200% e a do celular deitado, por projeto.
  const JANELAS = {
    celular: [
      [320, 568],
      [360, 640],
      [360, 740],
      [740, 360],
    ],
    tablet: [
      [768, 1024],
      [999, 600],
    ],
    desktop: [
      [1000, 600],
      [1280, 800],
      [1920, 1080],
      [1280, 360],
    ],
  } as const;
  // Onde há viagem, por letra. Nas outras janelas, a frase ou o mapa não caberia.
  const VIAJAM = {
    celular: {
      '16px': ['360 × 640', '360 × 740'],
      '20px': ['360 × 740'],
      '32px': [],
    },
    tablet: {
      '16px': ['768 × 1024', '999 × 600'],
      '20px': ['768 × 1024'],
      '32px': ['768 × 1024'],
    },
    desktop: {
      '16px': ['1000 × 600', '1280 × 800', '1920 × 1080'],
      '20px': ['1000 × 600', '1280 × 800', '1920 × 1080'],
      '32px': ['1280 × 800', '1920 × 1080'],
    },
  } as const;

  for (const raiz of LETRAS)
    test(`em cada parada, com a letra em ${raiz}, ou vale o estado parado`, async ({ page }) => {
      await abrirAViagem(page);
      const viajaram: string[] = [];
      for (const [width, height] of doProjeto<readonly (readonly [number, number])[]>(JANELAS)) {
        const janela = `${width} × ${height}`;
        await page.setViewportSize({ width, height });
        await mudarALetra(page, raiz);
        await page.evaluate(() => window.dispatchEvent(new Event('resize')));
        await rolarAte(page, 0);
        if ((await viagem(page).count()) === 0) {
          await esperarSemReserva(page, janela);
          expect(await textosRuins(page), janela).toEqual([]);
          continue;
        }
        viajaram.push(janela);
        for (const parte of [0, 0.55, 1]) {
          await rolarAte(page, parte);

          expect(await cortados(page), `${janela}, em ${parte}`).toEqual([]);
        }
      }

      expect(viajaram).toEqual(doProjeto<Record<string, readonly string[]>>(VIAJAM)[raiz]);
    });

  test('controle: acusa a frase cortada e a coberta, também com o título fora', async ({
    page,
  }) => {
    await abrirAViagem(page);
    await rolarAte(page, 0.55);
    expect(await cortados(page)).toEqual([]);
    const frase = '[data-na-vez] .ecossistema-frase';

    await acrescentarRegra(page, `.ecossistema-cena ${frase} { translate: 0 600px }`);
    expect((await cortados(page)).join()).toMatch(/fictício\.: cortado/);
    await acrescentarRegra(page, `.ecossistema-cena ${frase} { translate: 0 -3em }`);
    expect((await cortados(page)).join()).toMatch(/ × /);
  });

  test('controle: acusa as frases que deviam estar escondidas', async ({ page }) => {
    await abrirAViagem(page);
    await rolarAte(page, 0.55);
    await acrescentarRegra(page, `${SECAO} .ecossistema-parada { opacity: 1 !important }`);

    await expect.poll(async () => (await cortados(page)).join()).toMatch(/ × /);
  });

  test('controle: acusa o disco na frente da frase, e não o que passa por trás do fundo dela', async ({
    page,
  }) => {
    await abrirAViagem(page);
    await rolarAte(page, 0.55);
    await acrescentarRegra(page, `${SECAO} .ecossistema-disco { scale: 6 }`);
    // No desktop, a frase não tem fundo: atrás dela o disco também atrapalha.
    const daFrase = /(planejada|fictício\.) × disco/;
    const porTras = (await cortados(page)).join();
    if (doProjeto({ celular: true, tablet: true, desktop: false }))
      expect(porTras).not.toMatch(daFrase);
    else expect(porTras).toMatch(daFrase);

    await acrescentarRegra(page, `${SECAO} .ecossistema-mapa { z-index: 9 }`);
    expect((await cortados(page)).join()).toMatch(daFrase);
  });

  test('com o espaçamento da WCAG 1.4.12 e no alto contraste, sem corte, e sem violação do axe', async ({
    page,
  }) => {
    // Com os textos mais largos, a viagem precisa de uma tela um pouco maior do que a do projeto.
    const [width, height] = doProjeto({
      celular: [430, 932],
      tablet: [768, 1024],
      desktop: [1920, 1080],
    } as const);
    await page.setViewportSize({ width, height });
    await abrirAViagem(page);
    await page.emulateMedia({ forcedColors: 'active' });
    await acrescentarRegra(
      page,
      `${SECAO} * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }`,
    );
    for (const parte of [0, 0.55, 1]) {
      await rolarAte(page, parte);
      await expect(viagem(page)).toHaveCount(1);
      expect(await cortados(page), `em ${parte}`).toEqual([]);
    }
    await page.emulateMedia({ forcedColors: 'none' });
    await rolarAte(page, doProjeto({ celular: 0, tablet: 0.55, desktop: 1 }));

    const { violations } = await new AxeBuilder({ page })
      .include(SECAO)
      .withTags(TAGS_DO_AXE)
      .analyze();
    expect(violations).toEqual([]);
  });

  test('em janela baixa vale o estado parado, sem a altura da viagem', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(NO_PROJETO), height: 470 });
    await page.goto(`${site()}/pt/`, { waitUntil: 'load' });
    await rolarAte(page, 0);
    await expect(page.locator(`${SECAO} [data-viagem="nao"]`)).toHaveCount(1);

    const { altura, conteudo } = await page.locator(SECAO).evaluate((secao: HTMLElement) => ({
      altura: secao.offsetHeight,
      conteudo: (secao.firstElementChild as HTMLElement).offsetHeight,
    }));
    expect(altura - conteudo).toBeLessThan(260);
    expect(await textosRuins(page)).toEqual([]);
  });
});

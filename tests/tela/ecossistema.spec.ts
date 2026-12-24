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

test.describe('parado', () => {
  test.use({ reducedMotion: 'reduce' });

  test('sem JavaScript, o mapa e as frases estão à vista, na ordem', async ({ page }) => {
    const idioma = doProjeto({ celular: 'pt', tablet: 'en', desktop: 'pt' } as const);
    let bloqueados = 0;
    await page.route(`${site()}/**`, (rota) => {
      if (rota.request().resourceType() !== 'script') return rota.fallback();
      bloqueados += 1;
      return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    });
    await page.goto(`${site()}/${idioma}/`, { waitUntil: 'load' });
    const secao = page.locator(SECAO);

    expect(bloqueados, 'scripts bloqueados').toBeGreaterThan(0);
    await expect(secao.getByRole('heading', { level: 3 })).toHaveText([...NOMES[idioma]]);
    await expect(secao.getByRole('list')).toHaveCount(1);
    for (const frase of await secao.getByRole('listitem').all()) await expect(frase).toBeVisible();
    await expect(secao.locator('.ecossistema-disco').filter({ visible: true })).toHaveCount(3);
    await expect(secao.locator('.ecossistema-linhas').filter({ visible: true })).toHaveCount(1);
  });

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
    for (let quadro = 0; quadro < 3; quadro += 1)
      await new Promise((pronto) => requestAnimationFrame(pronto));
  }, parte);
}

const viagem = (pagina: Page) => pagina.locator(`${SECAO} [data-viagem="sim"]`);

async function abrirAViagem(pagina: Page, caminho = '/pt/'): Promise<void> {
  await pagina.goto(`${site()}${caminho}`, { waitUntil: 'load' });
  await rolarAte(pagina, 0);
  await expect(viagem(pagina)).toHaveCount(1);
  await rolarAte(pagina, 0);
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

    await page.mouse.move(100, 300);
    await page.mouse.wheel(0, 400);
    await expect.poll(onde).toBe(comeco + 400);
    await page.mouse.wheel(0, -150);
    await expect.poll(onde).toBe(comeco + 250);

    // Page Down e espaço andam quase uma tela, e a seção inteira passa em poucos toques.
    for (const tecla of ['PageDown', 'Space'] as const) {
      const antes = await onde();
      await page.keyboard.press(tecla);
      await expect.poll(onde, tecla).toBeGreaterThan(antes + alturaDaTela(page) / 2);
      await expect
        .poll(async () => {
          const a = await onde();
          await page.waitForTimeout(120);
          return (await onde()) - a;
        })
        .toBe(0);
    }

    // Parada a pessoa, a página não anda sozinha.
    const parou = await onde();
    await page.waitForTimeout(500);
    expect(await onde()).toBe(parou);
  });

  test('o Tab passa direto pela seção, que não tem controle', async ({ page }) => {
    await abrirAViagem(page);
    const focoNaSecao = () =>
      page.locator(SECAO).evaluate((secao) => secao.contains(document.activeElement));
    await page.locator('#ecossistema').evaluate((titulo) => (titulo as HTMLElement).focus());
    expect(await focoNaSecao(), 'controle: o foco começa no título').toBe(true);

    await page.keyboard.press('Tab');

    expect(await focoNaSecao()).toBe(false);
    await expect(page.locator(':focus')).toBeInViewport();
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
    await page.goto(`${site()}/pt/`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.fonts.ready);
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
    await page.route(ARQUIVO, () => {});
    await page.goto(`${site()}/pt/`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.fonts.ready);
    await rolarAte(page, 0.2);

    await expect(page.locator('.ecossistema-mapa')).toBeInViewport();
    const frases = page.locator('.ecossistema-frase');
    await expect(frases).toHaveCount(3);
    await rolarAte(page, 1);
    await page.mouse.wheel(0, 200);
    await expect(frases.last()).toBeInViewport({ ratio: 1 });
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

// A frase da vez e o título: inteiros na tela, sem se cobrir e sem disco por cima. Vazio também
// quando vale o estado parado, em que a página rola como outra qualquer.
async function cortados(pagina: Page): Promise<string[]> {
  return pagina.locator(SECAO).evaluate((secao) => {
    if (!secao.querySelector('[data-viagem="sim"]')) return [];
    const caixas = [
      ...secao.querySelectorAll(
        'h2, .secao-frase, [data-na-vez] h3, [data-na-vez] p, .ecossistema-disco',
      ),
    ]
      .filter((elemento) => !elemento.closest('[data-fora], [data-titulo="fora"] :is(h2, p)'))
      .filter((elemento) => elemento.checkVisibility({ opacityProperty: true }))
      .map((elemento) => {
        const trecho = document.createRange();
        trecho.selectNodeContents(elemento);
        const disco = elemento.matches('.ecossistema-disco');
        const caixa = (disco ? elemento : trecho).getBoundingClientRect();
        return { nome: disco ? 'disco' : (elemento.textContent ?? ''), disco, caixa };
      });
    const textos = caixas.filter(({ disco }) => !disco);
    const fora = textos
      .filter(
        ({ caixa }) =>
          caixa.top < 0 ||
          caixa.bottom > window.innerHeight ||
          caixa.left < 0 ||
          caixa.right > document.documentElement.clientWidth,
      )
      .map(({ nome }) => `${nome}: cortado`);
    const cobertos = textos.flatMap(({ nome, caixa: a }) =>
      caixas
        .filter(
          ({ nome: outro, caixa: b }) =>
            outro !== nome &&
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
        )
        .map((outro) => `${nome} × ${outro.nome}`),
    );
    return [...fora, ...cobertos];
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

  test('em cada parada, com a letra em 16, 20 e 32 px, sem corte e sem nada por cima', async ({
    page,
  }) => {
    await abrirAViagem(page);
    for (const [width, height] of doProjeto<readonly (readonly [number, number])[]>(JANELAS))
      for (const raiz of LETRAS) {
        await page.setViewportSize({ width, height });
        await mudarALetra(page, raiz);
        await page.evaluate(() => window.dispatchEvent(new Event('resize')));
        for (const parte of [0, 0.55, 1]) {
          await rolarAte(page, parte);
          await page.waitForTimeout(350);

          expect(await cortados(page), `${width} × ${height}, letra ${raiz}, em ${parte}`).toEqual(
            [],
          );
        }
      }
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

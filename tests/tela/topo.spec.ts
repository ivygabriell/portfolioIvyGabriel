// O topo do início no navegador (R-01 e R-12), nos nove projetos: cada projeto confere o próprio
// tamanho. O HTML (o nome lido uma vez, a frase que continua o título, os atalhos que somem) está em
// src/secoes/topo/Topo.test.tsx, e o que cada movimento faz, em Topo.ilha.test.tsx.
// - A dobra: no desktop, tudo à vista sem rolar; no celular, o nome e o retrato, e o resto na ordem
//   do desenho.
// - O nome não passa da tela com o espaçamento da WCAG 1.4.12 (#163), não cobre os botões no alto
//   contraste (#176) e não salta quando a letra do site chega (#184).
// - Sem JavaScript, o topo inteiro e o caminho até o contato.
// - O movimento: a abertura, que sai sozinha ou no toque, os bots, a lente, e nada disso com menos
//   movimento.
// - A foto do retrato: o círculo, os bots por cima, e nada que salte quando ela chega.
// - O axe, com o conteúdo inteiro.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { TAGS_DO_AXE as TAGS } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');

type Idioma = 'pt' | 'en';
type Tamanho = 'celular' | 'tablet' | 'desktop';

function doProjeto<T>(casos: Record<Tamanho, T>): T {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return casos[tamanho];
}
// A largura do projeto e as bordas da quebra do CSS perto dela, de 320 a 1920 px.
const LARGURAS = {
  celular: [320, 360, 767],
  tablet: [768, 999],
  desktop: [1000, 1280, 1920],
} as const;

const topoDe = (pagina: Page) => pagina.locator('.topo');
const CURRICULO = { pt: 'Currículo (PDF)', en: 'Résumé (PDF)' };
const MODALIDADE = { pt: 'remoto ou híbrido', en: 'remote or hybrid' };
const CONTATO = { pt: 'Contato', en: 'Contact' };

// Sem movimento: o topo parado, que é também o do build.
async function abrirParado(pagina: Page, idioma: Idioma = 'pt'): Promise<void> {
  await pagina.emulateMedia({ reducedMotion: 'reduce' });
  await pagina.goto(`${site()}/${idioma}/`);
  await pagina.evaluate(() => document.fonts.ready);
}

// Uma regra a mais na folha do site, pelo CSSOM: um <style> novo a CSP bloquearia.
async function acrescentarRegra(pagina: Page, regra: string): Promise<void> {
  await pagina.evaluate((texto) => {
    const folha = document.styleSheets[0];
    if (!folha) throw new Error('a página não tem a folha do site');
    folha.insertRule(texto, folha.cssRules.length);
  }, regra);
}

// A ilha montou: o React deixa a marca dele no lugar em que monta.
async function esperarAIlha(pagina: Page): Promise<void> {
  await expect
    .poll(() =>
      pagina
        .locator('[data-ilha="topo"]')
        .evaluate((lugar) => Object.keys(lugar).some((chave) => chave.startsWith('__react'))),
    )
    .toBe(true);
}

// O conteúdo do tamanho do real, como a Cena.tsx e o Topo.tsx o escrevem: um primeiro nome de três
// letras, o foco dentro da frase e o currículo nos dois idiomas. Só com a página parada.
async function porOTamanhoReal(pagina: Page, idioma: Idioma): Promise<void> {
  // Trocar as letras antes de o React montar daria a ele um HTML diferente do que ele espera.
  await esperarAIlha(pagina);
  await topoDe(pagina).evaluate(
    (topo, { frase, curriculo }) => {
      const linhas = [
        ['.topo-linha-1', 'IVO', '3'],
        ['.topo-linha-2', 'GABRIEL', '7'],
      ] as const;
      for (const [seletor, nome, faixa] of linhas)
        for (const linha of topo.querySelectorAll(seletor)) {
          linha.setAttribute('data-cabem', faixa);
          linha.replaceChildren(
            ...[...nome].map((texto) => {
              const letra = document.createElement('span');
              letra.className = 'topo-letra';
              letra.textContent = texto;
              return letra;
            }),
          );
        }
      topo.querySelector('.topo-foco')?.remove();
      topo.querySelector('.topo-frase')?.lastChild?.replaceWith(` ${frase}`);
      if (topo.querySelector('.topo-curriculo')) return;
      const botao = document.createElement('a');
      botao.className = 'botao botao-principal topo-curriculo';
      botao.href = '/curriculo/en.pdf';
      botao.textContent = curriculo;
      topo.querySelector('.topo-links')?.before(botao);
    },
    {
      frase: { pt: 'com foco em sistemas financeiros.', en: 'focused on financial systems.' }[
        idioma
      ],
      curriculo: CURRICULO[idioma],
    },
  );
  await expect(topoDe(pagina).getByRole('link', { name: CURRICULO[idioma] })).toBeVisible();
}

async function caixaDe(alvo: Locator) {
  const caixa = await alvo.boundingBox();
  if (!caixa) throw new Error('o elemento não está na página');
  return { ...caixa, direita: caixa.x + caixa.width, embaixo: caixa.y + caixa.height };
}

test.describe('dobra (R-01)', () => {
  // Os elementos do topo que não aparecem inteiros sem rolar.
  async function foraDaDobra(partes: Record<string, Locator>, altura: number): Promise<string[]> {
    const fora: string[] = [];
    for (const [nome, parte] of Object.entries(partes)) {
      const { y, embaixo } = await caixaDe(parte);
      if (y < 0 || embaixo > altura) fora.push(nome);
    }
    return fora;
  }
  const naPrimeiraTela = (
    pagina: Page,
    idioma: Idioma,
    comoReal = false,
  ): Record<string, Locator> => {
    const nome = pagina.getByRole('heading', { level: 1 });
    const cabecalho = pagina.getByRole('banner');
    const link = (texto: string) => topoDe(pagina).getByRole('link', { name: texto });
    return doProjeto<Record<string, Locator>>({
      celular: { nome, retrato: pagina.locator('.topo-retrato') },
      tablet: { nome },
      desktop: {
        nome,
        nivel: pagina.locator('.topo-nivel'),
        'título e frase': pagina.locator('.topo-frase'),
        foco: topoDe(pagina).getByText(idioma === 'pt' ? 'sistemas financeiros' : 'financial'),
        prompt: pagina.locator('.topo-prompt-visto'),
        LinkedIn: link('LinkedIn'),
        GitHub: link('GitHub'),
        modalidade: cabecalho.getByText(MODALIDADE[idioma]),
        contato: cabecalho.getByRole('link', { name: CONTATO[idioma] }).filter({ visible: true }),
        // Nas fixtures, só o português tem o PDF.
        ...(idioma === 'pt' || comoReal ? { currículo: link(CURRICULO[idioma]) } : {}),
      },
    });
  };

  for (const idioma of ['pt', 'en'] as const)
    for (const comoReal of [false, true])
      test(`em /${idioma}/, ${comoReal ? 'com o conteúdo do tamanho do real' : 'com as fixtures'}, a primeira tela tem o que o desenho põe nela`, async ({
        page,
      }) => {
        await abrirParado(page, idioma);
        if (comoReal) await porOTamanhoReal(page, idioma);
        const altura = page.viewportSize()?.height ?? 0;

        expect(await foraDaDobra(naPrimeiraTela(page, idioma, comoReal), altura)).toEqual([]);
      });

  test('controle: acusa o que passa da dobra', async ({ page }) => {
    await abrirParado(page);
    await acrescentarRegra(page, '.topo { margin-top: 100vh }');
    const altura = page.viewportSize()?.height ?? 0;

    expect(await foraDaDobra(naPrimeiraTela(page, 'pt'), altura)).toContain('nome');
  });
});

// No desktop, a dobra acima já o exige sem rolar.
for (const [idioma, foco] of [
  ['pt', 'sistemas financeiros'],
  ['en', 'financial systems'],
] as const)
  test(`em /${idioma}/, o foco em sistemas financeiros aparece no topo (R-01)`, async ({
    page,
  }) => {
    await abrirParado(page, idioma);

    await expect(page.locator('.topo-apresentacao').getByText(foco)).toBeVisible();
  });

test('as partes ficam na ordem e no tamanho do desenho', async ({ page }) => {
  await abrirParado(page);
  const nome = await caixaDe(page.getByRole('heading', { level: 1 }));
  const retrato = await caixaDe(page.locator('.topo-retrato'));
  const nivel = await caixaDe(page.locator('.topo-nivel'));
  const frase = await caixaDe(page.locator('.topo-frase'));
  const curriculo = await caixaDe(topoDe(page).getByRole('link', { name: CURRICULO.pt }));
  const links = await caixaDe(page.locator('.topo-links'));

  // 62% da largura no celular; 26 unidades no desktop, com u = 10,88 px em 1280.
  expect(retrato.width).toBeCloseTo(
    doProjeto({ celular: 223.2, tablet: 476.2, desktop: 282.9 }),
    0,
  );
  expect(retrato.height).toBeCloseTo(retrato.width, 0);
  // Abaixo de 1000 px, uma coluna: o retrato entre o nome e o texto. Acima, o texto à esquerda dele.
  const antesDoTexto = doProjeto({
    celular: [nome.embaixo, retrato.y, retrato.embaixo, nivel.y],
    tablet: [nome.embaixo, retrato.y, retrato.embaixo, nivel.y],
    desktop: [frase.x, frase.direita, retrato.x, retrato.direita],
  });
  expect(antesDoTexto).toEqual(antesDoTexto.toSorted((a, b) => a - b));
  const daColuna = [nivel.embaixo, frase.y, frase.embaixo, curriculo.y, curriculo.embaixo, links.y];
  expect(daColuna).toEqual(daColuna.toSorted((a, b) => a - b));
});

test('os bots parados não cobrem texto nem botão, em nenhuma largura', async ({ page }) => {
  await abrirParado(page);
  const cobertos = () =>
    page.evaluate(() => {
      const caixas = (seletor: string) =>
        [...document.querySelectorAll(seletor)].map((alvo) => alvo.getBoundingClientRect());
      const textos = caixas(':is(.topo-apresentacao, .topo-prompt, .cabecalho) :is(p, a, button)');
      const bots = caixas('.topo-bot').filter(({ width }) => width > 0);
      const encostam = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return {
        bots: bots.length,
        textos: textos.filter(({ width }) => width > 0).length > 5,
        cobertos: textos.filter((texto) => bots.some((bot) => encostam(texto, bot))).length,
      };
    });

  for (const width of doProjeto<readonly number[]>(LARGURAS)) {
    await page.setViewportSize({ width, height: 800 });
    expect(await cobertos(), `${width} px`).toEqual({ bots: 4, textos: true, cobertos: 0 });
  }

  // Controle: o mesmo bot por cima do nível.
  await acrescentarRegra(
    page,
    '.topo-bot-lead { position: fixed !important; inset: 0 !important; transform: none !important }',
  );
  await acrescentarRegra(page, '.topo-bot-lead > svg { width: 100vw !important; height: 100vh }');
  expect((await cobertos()).cobertos).toBeGreaterThan(0);
});

test.describe('espaçamento da WCAG 1.4.12 (#163)', () => {
  const ESPACAMENTO =
    '* { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; line-height: 1.5 !important }';

  // As letras desenhadas fora da tela ou da largura do nome, sem contar o espaço depois de cada uma,
  // e as que cobrem o texto ao lado.
  const letrasForaDoLugar = (pagina: Page) =>
    pagina.locator('.topo-cheio .topo-letra').evaluateAll((letras) => {
      const aoLado = document.querySelector('.topo-frase')?.getBoundingClientRect();
      const doNome = document.querySelector('.topo-nome')?.getBoundingClientRect();
      if (!doNome) throw new Error('sem o nome');
      const borda = Math.min(window.innerWidth, doNome.right + 1);
      return letras
        .filter((letra) => {
          const texto = document.createRange();
          texto.selectNodeContents(letra);
          const { left, right, top, bottom } = texto.getBoundingClientRect();
          const fim = right - parseFloat(getComputedStyle(letra).letterSpacing);
          const cobre =
            aoLado !== undefined &&
            letra.closest('.topo-linha-2') !== null &&
            left < aoLado.right - 1 &&
            aoLado.top < bottom &&
            top < aoLado.bottom;
          return left < 0 || fim > borda || cobre;
        })
        .map((letra) => letra.textContent);
    });

  for (const comoReal of [false, true])
    test(`${comoReal ? 'com o conteúdo do tamanho do real' : 'com as fixtures'}, o nome não passa da tela nem do lugar dele, nem cobre o texto`, async ({
      page,
    }) => {
      await abrirParado(page);
      if (comoReal) await porOTamanhoReal(page, 'pt');
      await acrescentarRegra(page, ESPACAMENTO);

      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 800 });
        expect(await letrasForaDoLugar(page), `${width} px`).toEqual([]);
      }
    });

  test('controle: acusa o nome que não encolhe', async ({ page }) => {
    await abrirParado(page);
    await acrescentarRegra(page, ESPACAMENTO);
    await acrescentarRegra(page, '.topo-letra { flex-shrink: 0 !important }');

    expect(await letrasForaDoLugar(page)).not.toEqual([]);
  });
});

test.describe('alto contraste (#176)', () => {
  // Aqui o navegador põe um fundo atrás de cada letra do nome. A borda do botão está à vista se, em
  // cada ponto dela, quem está por cima é o próprio botão. O anel de foco é desenhado com ele.
  const cobertosDaBorda = (pagina: Page) =>
    topoDe(pagina)
      .getByRole('link', { name: CURRICULO.pt })
      .evaluate((botao) => {
        botao.scrollIntoView({ block: 'center', behavior: 'instant' });
        const { left, right, top, bottom, width, height } = botao.getBoundingClientRect();
        const pontos = [0.2, 0.35, 0.5, 0.65, 0.8].flatMap((parte) => [
          [left + width * parte, top + 1],
          [left + width * parte, bottom - 1],
        ]);
        pontos.push([left + 1, top + height / 2], [right - 1, top + height / 2]);
        return pontos.filter(([x = 0, y = 0]) => document.elementFromPoint(x, y) !== botao).length;
      });

  for (const colorScheme of ['light', 'dark'] as const)
    test(`no tema ${colorScheme}, nada cobre a borda do botão`, async ({ page }) => {
      await abrirParado(page);
      await page.emulateMedia({ forcedColors: 'active', colorScheme, reducedMotion: 'reduce' });
      expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);

      expect(await cobertosDaBorda(page)).toBe(0);
    });

  test('controle: acusa a cena por cima do botão', async ({ page }) => {
    await abrirParado(page);
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await acrescentarRegra(page, '.topo-cena { z-index: 1 !important }');
    await acrescentarRegra(
      page,
      '.topo-retrato { position: fixed !important; inset: 0 !important; width: auto; height: auto; border-radius: 0 }',
    );

    expect(await cobertosDaBorda(page)).toBe(12);
  });

  test('o nome fica cheio, sem a cópia da lente, que o cobriria de fundo', async ({ page }) => {
    await abrirParado(page);
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });

    await expect(page.locator('.topo-cheio .topo-letra').first()).toBeVisible();
    await expect(page.locator('.topo-vazado')).toBeHidden();
  });
});

test.describe('a chegada da letra do site (#184)', () => {
  // A letra de reserva larga do Linux, ou a do macOS que mais se parece com ela.
  const LARGA = "'DejaVu Sans', Verdana";

  const letraPronta = (pagina: Page) =>
    pagina.evaluate(() => document.fonts.check('900 16px Figtree'));

  // Abre a página com a letra do site presa e a de reserva larga, e solta quando o teste manda.
  async function abrirSemALetra(pagina: Page): Promise<() => Promise<void>> {
    const { promise: solta, resolve } = Promise.withResolvers<true>();
    await pagina.route('**/fontes/figtree/*', async (rota) => {
      await solta;
      await rota.fallback();
    });
    await pagina.route('**/*.css', async (rota) => {
      const resposta = await rota.fetch();
      const folha = await resposta.text();
      const body = folha.replace(/system-ui/g, LARGA);
      if (body === folha) throw new Error('a folha do site não tem a letra de reserva');
      await rota.fulfill({ response: resposta, body });
    });
    await pagina.emulateMedia({ reducedMotion: 'reduce' });
    await pagina.addInitScript(() => {
      const saltos: number[] = [];
      Object.assign(window, { saltos });
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
        new PerformanceObserver((lista) => {
          for (const salto of lista.getEntries())
            saltos.push((salto as PerformanceEntry & { value: number }).value);
        }).observe({ type: 'layout-shift', buffered: true });
    });
    await pagina.goto(`${site()}/pt/`, { waitUntil: 'domcontentloaded' });
    // Antes de a folha chegar, a página ainda não conhece a letra, e a resposta seria "pronta".
    await expect.poll(() => letraPronta(pagina)).toBe(false);
    return async () => {
      resolve(true);
      await expect.poll(() => letraPronta(pagina)).toBe(true);
    };
  }

  // Em relação ao topo: a altura do cabeçalho, que vem antes, não é dele.
  const linhas = (pagina: Page) =>
    pagina.locator('.topo-cheio .topo-linha, .topo-retrato').evaluateAll((partes) => {
      const inicio = document.querySelector('.topo')?.getBoundingClientRect().top ?? NaN;
      return partes.map((parte) => {
        const { top, height } = parte.getBoundingClientRect();
        return [Math.round(top - inicio), Math.round(height)];
      });
    });

  test('o nome e o retrato ficam onde estavam, em toda largura', async ({ page }) => {
    const larguras = doProjeto<readonly number[]>(LARGURAS);
    const antes: number[][][] = [];
    const soltar = await abrirSemALetra(page);
    for (const width of larguras) {
      await page.setViewportSize({ width, height: 800 });
      antes.push(await linhas(page));
    }

    await soltar();

    for (const [i, width] of larguras.entries()) {
      await page.setViewportSize({ width, height: 800 });
      expect(await linhas(page), `${width} px`).toEqual(antes[i]);
    }
  });

  const somaDosSaltos = (pagina: Page) =>
    pagina.evaluate(
      () =>
        new Promise<number>((pronto) =>
          setTimeout(() => {
            const { saltos } = window as unknown as { saltos: number[] };
            pronto(saltos.reduce((total, salto) => total + salto, 0));
          }, 300),
        ),
    );

  test('a página salta menos que a meta de 0,1', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 1350 }),
      height: 800,
    });
    const soltar = await abrirSemALetra(page);
    await soltar();
    expect(await somaDosSaltos(page)).toBeLessThan(0.1);

    // Controle, só no Chromium: os outros não medem o salto, e quem prova ali é o teste de cima.
    if (!test.info().project.name.startsWith('chromium')) return;
    await acrescentarRegra(page, '.topo { margin-top: 300px }');
    expect(await somaDosSaltos(page)).toBeGreaterThan(0.1);
  });
});

test.describe('sem JavaScript', () => {
  // O navegador responde que não há script: só assim a folha mostra a página sem a ilha.
  async function abrirSemJavaScript(pagina: Page, idioma: Idioma): Promise<void> {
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
    await pagina.goto(`${site()}/${idioma}/`);
  }

  test('o topo aparece inteiro', async ({ page }) => {
    await abrirSemJavaScript(page, 'pt');
    const topo = topoDe(page);

    await expect(topo.getByRole('heading', { level: 1, name: 'Pessoa Fictícia' })).toBeVisible();
    await expect(topo.locator('.topo-frase')).toContainText('Full Stack Developer');
    await expect(topo.locator('.topo-retrato')).toBeVisible();
    await expect(topo.locator('.topo-prompt-visto')).toBeVisible();
    await expect(topo.locator('.topo-abertura')).toBeHidden();
    expect(
      await topo.evaluate((secao) => secao.getAnimations({ subtree: true }).length),
      'as letras já estão no lugar',
    ).toBe(await topo.locator('.topo-volta, .topo-volta .topo-bot, .topo-volta svg').count());
    for (const nome of [CURRICULO.pt, 'LinkedIn', 'GitHub'])
      await expect(topo.getByRole('link', { name: nome })).toBeVisible();
  });

  test('o contato, que não está no topo, está à vista no cabeçalho e leva à seção', async ({
    page,
  }) => {
    await abrirSemJavaScript(page, 'en');
    const contato = page
      .getByRole('banner')
      .getByRole('link', { name: CONTATO.en })
      .filter({ visible: true });
    await expect(contato).toHaveCount(1);
    await expect(contato).toBeInViewport();

    await contato.click();

    await expect(page.getByRole('heading', { level: 2, name: CONTATO.en })).toBeInViewport();
  });
});

test.describe('movimento (R-36)', () => {
  // O que se mexe sozinho no topo: as animações do CSS que correm e os olhos, que são desenhados
  // quadro a quadro.
  const olhos = (pagina: Page) =>
    pagina
      .locator('.topo-bot [data-olho]')
      .evaluateAll((todos) => todos.map((olho) => olho.getAttribute('d')));
  const correm = (pagina: Page) =>
    pagina.evaluate(
      () =>
        document
          .querySelector('.topo')
          ?.getAnimations({ subtree: true })
          .filter(({ playState }) => {
            return playState === 'running';
          }).length ?? NaN,
    );
  const abertura = (pagina: Page) => pagina.locator('.topo-abertura');
  const letrasSubindo = (pagina: Page) =>
    pagina.evaluate(
      () =>
        document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'topo-sobe')
          .length,
    );
  const lugares = (pagina: Page) =>
    pagina
      .locator('.topo-bot, .topo-lente, .topo-letra, .topo-retrato, .topo-apresentacao')
      .evaluateAll((pecas) => pecas.map((peca) => JSON.stringify(peca.getBoundingClientRect())));

  // Volta a abertura ao começo, dez vezes mais lenta: num CI ocupado, ela acabaria antes da medida.
  async function reabrir(pagina: Page): Promise<void> {
    await pagina.goto(`${site()}/pt/`);
    await expect(pagina.locator('.topo-cena[data-anima]')).toHaveCount(1);
    await abertura(pagina).evaluate((tela) => {
      const animacao = tela.getAnimations()[0];
      if (!animacao) throw new Error('a abertura não tem animação');
      animacao.playbackRate = 0.1;
      animacao.currentTime = 0;
    });
  }

  test('a abertura cobre a tela inteira, com o nome e o título', async ({ page }) => {
    await reabrir(page);

    await expect(abertura(page)).toBeVisible();
    await expect(abertura(page)).toContainText('Full Stack Developer');
    await expect(abertura(page)).toContainText('Fictícia');
    const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
    expect(await abertura(page).boundingBox()).toEqual({ x: 0, y: 0, width, height });
    expect(
      await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('.topo-abertura') !== null,
        [width / 2, 20] as const,
      ),
      'por cima do cabeçalho',
    ).toBe(true);
  });

  test('ela sai sozinha, e ficam o nome e o prompt inteiros', async ({ page }) => {
    await page.goto(`${site()}/pt/`);

    await expect(abertura(page)).toBeHidden();

    await expect(page.locator('.topo-digitado')).toHaveText('construo com Spring e React');
    await expect(page.locator('.topo-prompt-visto')).toBeVisible();
    await expect.poll(() => letrasSubindo(page), 'as letras chegaram').toBe(0);
    // Ninguém na frente: dá para clicar.
    await topoDe(page).getByRole('link', { name: 'LinkedIn' }).click({ trial: true });
  });

  test('uma tecla fecha a abertura antes da hora', async ({ page }) => {
    await reabrir(page);
    await expect(abertura(page)).toBeVisible();

    await page.keyboard.press('Tab');

    // Sem a tecla, ela levaria 13 s.
    await expect(abertura(page)).toBeHidden({ timeout: 2000 });
  });

  test('com #seção no endereço, a abertura já nasce terminada', async ({ page }) => {
    await page.goto(`${site()}/pt/#contato`);

    await expect(abertura(page)).toBeHidden();
    const fim = await abertura(page).evaluate((tela) =>
      Number(tela.getAnimations()[0]?.effect?.getComputedTiming().endTime),
    );
    expect(fim, 'acaba antes de começar').toBeLessThanOrEqual(0);
  });

  test('voltar do menu ao endereço sem âncora não mostra a abertura de novo', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await expect(abertura(page)).toBeHidden();
    await page.evaluate(() => {
      location.hash = 'contato';
    });
    await expect(page.locator('.topo[data-visto]')).toHaveCount(1);

    await page.goBack();

    await expect(page).toHaveURL(`${site()}/pt/`);
    await page.waitForTimeout(100);
    await expect(abertura(page)).toBeHidden();
  });

  // Em cada quadro da carga: onde a página está, se a abertura ainda corre e se ela cobre o meio da
  // tela. A abertura dura pouco: só assim se vê tudo o que apareceu (#243).
  interface Quadro {
    rolagem: number;
    correndo: boolean;
    coberta: boolean;
  }
  const anotarQuadros = (pagina: Page) =>
    pagina.addInitScript(() => {
      const quadros: Quadro[] = [];
      Object.assign(window, { quadros });
      requestAnimationFrame(function anotar() {
        const noMeio = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
        const animacao = document.querySelector('.topo-abertura')?.getAnimations()[0];
        if (noMeio)
          quadros.push({
            rolagem: scrollY,
            correndo: animacao?.playState === 'running',
            coberta: noMeio.closest('.topo-abertura') !== null,
          });
        requestAnimationFrame(anotar);
      });
    });
  /** Recarrega com a página nessa rolagem e devolve os quadros até a abertura acabar. */
  async function recarregarEm(pagina: Page, rolagem: number): Promise<Quadro[]> {
    await anotarQuadros(pagina);
    await pagina.goto(`${site()}/pt/`);
    await expect(abertura(pagina)).toBeHidden();
    await pagina.evaluate((top) => scrollTo({ top, behavior: 'instant' }), rolagem);
    // O WebKit só guarda a rolagem para a recarga um pouco depois de ela parar: 100 ms não bastam.
    await pagina.waitForTimeout(500);
    expect(await pagina.evaluate(() => scrollY)).toBe(rolagem);
    await pagina.reload();
    await expect(abertura(pagina)).toBeHidden();
    return pagina.evaluate(() => (window as unknown as { quadros: Quadro[] }).quadros);
  }

  test('recarregar longe do topo não mostra a abertura por cima da seção', async ({ page }) => {
    const quadros = await recarregarEm(page, 4000);

    const naSecao = quadros.filter(({ rolagem, correndo }) => rolagem > 2000 && correndo);
    expect(naSecao.length, 'a rolagem voltou com a abertura correndo').toBeGreaterThan(0);
    expect(naSecao.filter(({ coberta }) => coberta)).toEqual([]);
  });

  test('controle: recarregar no alto mostra a abertura', async ({ page }) => {
    const quadros = await recarregarEm(page, 0);

    expect(quadros.filter(({ coberta }) => coberta).length).toBeGreaterThan(0);
  });

  for (const [gesto, fazer] of [
    ['um toque', (pagina: Page) => pagina.mouse.click(180, 40)],
    // O Shift não rola a página.
    ['uma tecla', (pagina: Page) => pagina.keyboard.press('Shift')],
  ] as const)
    test(`com o alto ainda à vista, a abertura fica nele, e ${gesto} a fecha`, async ({ page }) => {
      await reabrir(page);
      await page.evaluate(() => scrollTo({ top: 200, behavior: 'instant' }));
      await expect.poll(async () => (await caixaDe(abertura(page))).y).toBe(-200);

      await fazer(page);

      // Sem o gesto, ela levaria 13 s.
      await expect(abertura(page)).toBeHidden({ timeout: 2000 });
    });

  test('com a página um pouco rolada, os bots não param', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await expect(page.locator('.topo-cena[data-anima]')).toHaveCount(1);

    await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
    // O aviso de que a cena saiu da tela levaria um ou dois quadros.
    await page.waitForTimeout(300);

    expect(await page.locator('.topo-cena[data-anima]').count()).toBe(1);
  });

  test('os bots dão a volta, e os olhos seguem o ponteiro', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await expect(abertura(page)).toBeHidden();
    const lugar = async () => (await caixaDe(page.locator('.topo-bot-designer'))).x;
    const [antes, olhosAntes] = [await lugar(), await olhos(page)];

    await expect.poll(lugar).not.toBeCloseTo(antes, 0);
    await expect.poll(() => olhos(page)).not.toEqual(olhosAntes);
    expect(
      await correm(page),
      'controle: o que o movimento reduzido precisa zerar',
    ).toBeGreaterThan(0);

    // Com o ponteiro num canto e no outro, os olhos do mesmo bot vão para lados opostos.
    const meioDoOlho = () =>
      page.locator('.topo-bot-lead [data-olho="1"]').evaluate((olho) => {
        const { x, width } = (olho as SVGPathElement).getBBox();
        return x + width / 2;
      });
    const { width } = page.viewportSize() ?? { width: 0 };
    await page.mouse.move(width - 2, 200);
    await expect.poll(meioDoOlho).toBeGreaterThan(128);
    await page.mouse.move(1, 200);
    await expect.poll(meioDoOlho).toBeLessThan(127);
  });

  test('o bot do nome salta da primeira letra para a segunda', async ({ page }) => {
    // Sem sorteio, o descanso é o menor: 4 s.
    await page.addInitScript(() => {
      Math.random = () => 0;
    });
    await page.goto(`${site()}/pt/`);
    const lead = page.locator('.topo-bot-lead');
    const [parado, segunda] = [
      await caixaDe(lead),
      await caixaDe(page.locator('.topo-cheio .topo-linha-1 .topo-letra').nth(1)),
    ];

    await expect
      .poll(async () => (await caixaDe(lead)).x, { timeout: 8000 })
      .toBeGreaterThan(parado.x + segunda.width / 2);
    expect((await caixaDe(lead)).y).toBeCloseTo(parado.y, 0);
  });

  test('a lente segue o ponteiro e volta quando ele sai', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await expect(abertura(page)).toBeHidden();
    const nome = await caixaDe(page.getByRole('heading', { level: 1 }));
    const daLente = async () => {
      const { x, y, width, height } = await caixaDe(page.locator('.topo-lente'));
      return { x: x + width / 2, y: y + height / 2 };
    };
    const alvo = { x: nome.x + 30, y: nome.y + 20 };

    await page.mouse.move(alvo.x, alvo.y);
    await expect
      .poll(async () => {
        const { x, y } = await daLente();
        return Math.hypot(x - alvo.x, y - alvo.y);
      })
      .toBeLessThan(1);

    await page.locator('.topo').dispatchEvent('pointerleave');
    await expect.poll(async () => (await daLente()).x - alvo.x).toBeGreaterThan(40);
  });

  test.describe('a lente junto do ponteiro (#249)', () => {
    type Ponto = { x: number; y: number };
    const longe = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);
    const daLente = (pagina: Page) =>
      pagina.locator('.topo-lente').evaluate((lente) => {
        const { x, y, width, height } = lente.getBoundingClientRect();
        return { x: x + width / 2, y: y + height / 2 };
      });
    // Avisa a página de um evento do ponteiro e mede a lente na mesma hora, sem esperar um quadro.
    type Evento = Pick<PointerEventInit, 'pointerType' | 'clientX' | 'clientY'>;
    const logoDepoisDe = (pagina: Page, tipo: string, evento: Evento = {}) =>
      topoDe(pagina).evaluate(
        (topo, { nome, dados }) => {
          topo.dispatchEvent(new PointerEvent(nome, { bubbles: true, ...dados }));
          const caixa = topo.querySelector('.topo-lente')?.getBoundingClientRect();
          if (!caixa) throw new Error('o topo não tem a lente');
          return { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
        },
        { nome: tipo, dados: evento },
      );

    // Dois pontos do nome, longe um do outro e do lugar da lente parada. Inteiros: um motor pode
    // cortar a fração do ponteiro.
    async function abrirComOPonteiro(pagina: Page): Promise<{ inicio: Ponto; fim: Ponto }> {
      await pagina.goto(`${site()}/pt/`);
      await expect(abertura(pagina)).toBeHidden();
      await expect(pagina.locator('.topo-cena[data-anima]')).toHaveCount(1);
      const nome = await caixaDe(pagina.getByRole('heading', { level: 1 }));
      const inicio = { x: Math.round(nome.x + 10), y: Math.round(nome.y + 10) };
      await pagina.mouse.move(inicio.x, inicio.y);
      await expect.poll(async () => longe(await daLente(pagina), inicio)).toBeLessThan(1);
      const fim = {
        x: Math.round(nome.x + 0.6 * nome.width),
        y: Math.round(nome.y + 0.8 * nome.height),
      };
      return { inicio, fim };
    }

    test('com o mouse em movimento, ela não fica para trás', async ({ page }) => {
      const { fim } = await abrirComOPonteiro(page);
      // A distância em cada movimento, depois de a ilha o ver e antes de o próximo chegar.
      await page.evaluate(() => {
        const distancias: number[] = [];
        Object.assign(window, { distancias });
        document.addEventListener('pointermove', ({ clientX, clientY }) => {
          const caixa = document.querySelector('.topo-lente')?.getBoundingClientRect();
          if (!caixa) return;
          const { x, y, width, height } = caixa;
          distancias.push(Math.hypot(x + width / 2 - clientX, y + height / 2 - clientY));
        });
      });

      await page.mouse.move(fim.x, fim.y, { steps: 20 });

      const distancias = await page.evaluate(
        () => (window as unknown as { distancias: number[] }).distancias,
      );
      expect(distancias.length, 'controle: o mouse andou').toBeGreaterThan(5);
      expect(Math.max(...distancias)).toBeLessThan(1);
    });

    test('quando o mouse sai, ela volta devagar ao lugar dela', async ({ page }) => {
      const { inicio } = await abrirComOPonteiro(page);

      expect(longe(await logoDepoisDe(page, 'pointerleave'), inicio)).toBeLessThan(5);

      await expect.poll(async () => longe(await daLente(page), inicio)).toBeGreaterThan(40);
    });

    test('no toque, ela vai devagar até o dedo', async ({ page }) => {
      const { inicio, fim } = await abrirComOPonteiro(page);
      const dedo = { pointerType: 'touch', clientX: fim.x, clientY: fim.y };

      expect(longe(await logoDepoisDe(page, 'pointermove', dedo), inicio)).toBeLessThan(5);

      await expect.poll(async () => longe(await daLente(page), fim)).toBeLessThan(1);
    });
  });

  test('com menos movimento, nada se mexe', async ({ page }) => {
    await abrirParado(page);
    await expect(abertura(page)).toBeHidden();
    await esperarAIlha(page);
    const [antes, olhosAntes] = [await lugares(page), await olhos(page)];

    await page.waitForTimeout(1500);

    expect(await correm(page)).toBe(0);
    expect(await olhos(page)).toEqual(olhosAntes);
    expect(await lugares(page)).toEqual(antes);
  });

  test('em nenhum momento o movimento cria rolagem para o lado', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    const passa = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

    for (let vez = 0; vez < 8; vez += 1) {
      expect(await passa()).toBe(0);
      await page.waitForTimeout(250);
    }
  });
});

test.describe('com a foto no retrato', () => {
  // Um WebP de uma cor só, feito aqui: cada código tem um símbolo, e os pixels não ocupam nenhum bit.
  // https://developers.google.com/speed/webp/docs/webp_lossless_bitstream_specification
  function webpLaranja(largura: number, altura: number): Buffer {
    const bits: number[] = [];
    const por = (valor: number, quantos: number) => {
      for (let i = 0; i < quantos; i += 1) bits.push((valor >> i) & 1);
    };
    por(largura - 1, 14);
    por(altura - 1, 14);
    por(0, 1 + 3); // Sem transparência, versão 0.
    por(0, 1 + 1 + 1); // Sem transformação, sem cache de cores e com um grupo de códigos só.
    // Verde, vermelho, azul e transparência: um símbolo de 8 bits cada. A distância não se usa.
    for (const cor of [90, 200, 40, 255, 0]) {
      por(1, 1);
      por(0, 1);
      por(1, 1);
      por(cor, 8);
    }
    const dados = Buffer.alloc(1 + Math.ceil(bits.length / 8));
    dados[0] = 0x2f;
    for (const [i, bit] of bits.entries())
      dados[1 + (i >> 3)] = (dados[1 + (i >> 3)] ?? 0) | (bit << (i & 7));
    const corpo = Buffer.concat([dados, Buffer.alloc(dados.length % 2)]);
    const cabeca = Buffer.from('RIFF\0\0\0\0WEBPVP8L\0\0\0\0', 'latin1');
    cabeca.writeUInt32LE(12 + corpo.length, 4);
    cabeca.writeUInt32LE(dados.length, 16);
    return Buffer.concat([cabeca, corpo]);
  }

  const FOTO = { endereco: '/midia/retrato.webp', alt: 'Foto de Pessoa Fictícia' };
  const NO_HTML = JSON.parse(readFileSync('tests/tela/foto-do-retrato.json', 'utf8')) as {
    pedidoAntecipado: string;
    foto: string;
  };

  // O build dos testes não tem foto: ela entra na página servida, com o mesmo HTML que o
  // src/gerar.test.tsx confere no build. A imagem é deitada, para o recorte aparecer.
  async function servirComFoto(pagina: Page, antesDaFoto?: Promise<true>): Promise<void> {
    await pagina.route('**/midia/retrato.webp', async (rota) => {
      await antesDaFoto;
      await rota.fulfill({ contentType: 'image/webp', body: webpLaranja(60, 30) });
    });
    await pagina.route(`${site()}/pt/`, async (rota) => {
      const resposta = await rota.fetch();
      const html = await resposta.text();
      const body = html
        .replace('<head>', `$&${NO_HTML.pedidoAntecipado}`)
        .replace(/<div class="topo-avatar".*?<\/div>/, NO_HTML.foto)
        .replace(
          'data-ilha="topo" data-propriedades="{',
          `$&${JSON.stringify({ foto: FOTO }).slice(1, -1).replaceAll('"', '&quot;')},`,
        );
      // No <head>, no <img> e nas propriedades da ilha.
      expect(body.split(FOTO.endereco)).toHaveLength(4);
      await rota.fulfill({ response: resposta, body });
    });
  }

  const fotoDe = (pagina: Page) => pagina.getByRole('img', { name: FOTO.alt });
  const carregou = (pagina: Page) =>
    expect
      .poll(() => fotoDe(pagina).evaluate((foto: HTMLImageElement) => foto.naturalWidth))
      .toBe(60);

  test('ela enche um círculo no meio do disco laranja, sem deformar', async ({ page }) => {
    await servirComFoto(page);
    await abrirParado(page);
    await carregou(page);
    await esperarAIlha(page);

    const disco = await caixaDe(page.locator('.topo-retrato'));
    const foto = await caixaDe(fotoDe(page));
    expect(foto.width).toBeCloseTo(0.875 * disco.width, 0);
    expect(foto.height).toBeCloseTo(foto.width, 0);
    expect(foto.x - disco.x).toBeCloseTo(disco.direita - foto.direita, 0);
    expect(foto.y - disco.y).toBeCloseTo(disco.embaixo - foto.embaixo, 0);
    await expect(fotoDe(page)).toHaveCSS('object-fit', 'cover');
    await expect(fotoDe(page)).toHaveCSS('border-radius', '50%');
    // Arrastar a imagem pararia a lente.
    await expect(fotoDe(page)).toHaveCSS('pointer-events', 'none');
    await expect(page.locator('.topo-avatar')).toHaveCount(0);
  });

  test('os bots continuam por cima dela', async ({ page }) => {
    await servirComFoto(page);
    await abrirParado(page);
    await carregou(page);

    // Parado, o bot da Builder fica na frente do retrato.
    const bot = page.locator('.topo-bot-builder');
    await bot.scrollIntoViewIfNeeded();
    // O ponteiro atravessa a foto: sem isto, uma foto por cima do bot não apareceria aqui.
    await acrescentarRegra(page, '.topo-foto { pointer-events: auto !important }');
    const naFrente = await bot.evaluate((elemento) => {
      const { left, top, width, height } = elemento.getBoundingClientRect();
      const disco = document.querySelector('.topo-retrato')?.getBoundingClientRect();
      // O canto do bot que fica dentro do disco.
      const [x, y] = [left + 0.75 * width, top + 0.3 * height];
      if (!disco) return 'sem disco';
      const raio = disco.width / 2;
      if (Math.hypot(x - disco.left - raio, y - disco.top - raio) > raio) return 'fora do disco';
      return elemento.contains(document.elementFromPoint(x, y)) ? 'o bot' : 'o retrato';
    });
    expect(naFrente).toBe('o bot');
  });

  test('a página não salta quando ela chega', async ({ page }) => {
    const { promise: solta, resolve: soltar } = Promise.withResolvers<true>();
    await servirComFoto(page, solta);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${site()}/pt/`, { waitUntil: 'domcontentloaded' });
    // E não o fonts.ready: no WebKit, ele espera a página inteira, com a foto que está presa.
    await expect
      .poll(() => page.evaluate(() => [...document.fonts].map(({ status }) => status)))
      .toContain('loaded');
    const lugares = () =>
      page
        .locator('.topo-retrato, .topo-foto, .topo-prompt, .topo-apresentacao')
        .evaluateAll((partes) =>
          partes.map((parte) => {
            const { x, y, width, height } = parte.getBoundingClientRect();
            return [x, y, width, height].map(Math.round);
          }),
        );
    const antes = await lugares();
    expect(antes).toHaveLength(4);
    expect(
      await fotoDe(page).evaluate((foto: HTMLImageElement) => foto.naturalWidth),
      'a foto ainda não chegou',
    ).toBe(0);

    soltar(true);
    await carregou(page);

    expect(await lugares()).toEqual(antes);
  });

  test('o axe não acusa nada; sem o texto alternativo, acusa (controle)', async ({ page }) => {
    await servirComFoto(page);
    await abrirParado(page);
    await carregou(page);
    await esperarAIlha(page);
    const analisar = () => new AxeBuilder({ page }).include('.topo').withTags(TAGS).analyze();
    expect((await analisar()).violations).toEqual([]);

    await page.locator('.topo-foto').evaluate((foto) => foto.removeAttribute('alt'));

    expect((await analisar()).violations.map(({ id }) => id)).toContain('image-alt');
  });
});

test.describe('axe no topo', () => {
  // Um caso por projeto, com os idiomas alternados, nas tags do acessibilidade.spec.ts e sem
  // nenhuma regra desligada.
  const idioma = (): Idioma => doProjeto<Idioma>({ celular: 'pt', tablet: 'en', desktop: 'pt' });
  const analisar = (pagina: Page) => new AxeBuilder({ page: pagina }).withTags(TAGS).analyze();

  test('o topo não tem violação do axe', async ({ page }) => {
    await abrirParado(page, idioma());

    expect((await analisar(page)).violations).toEqual([]);
  });

  test('controle: acusa um link sem nome dentro do topo', async ({ page }) => {
    await abrirParado(page, idioma());
    await topoDe(page)
      .getByRole('link', { name: 'LinkedIn' })
      .evaluate((link) => link.replaceChildren());

    const regras = (await analisar(page)).violations.map(({ id }) => id);
    expect(regras).toContain('link-name');
  });
});

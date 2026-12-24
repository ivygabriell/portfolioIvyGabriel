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
// - O axe, com o conteúdo inteiro.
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
  const naPrimeiraTela = (pagina: Page, idioma: Idioma): Record<string, Locator> => {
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
        LinkedIn: link('LinkedIn'),
        GitHub: link('GitHub'),
        modalidade: cabecalho.getByText(MODALIDADE[idioma]),
        contato: cabecalho.getByRole('link', { name: CONTATO[idioma] }).filter({ visible: true }),
        // Nas fixtures, só o português tem o PDF.
        ...(idioma === 'pt' ? { currículo: link(CURRICULO.pt) } : {}),
      },
    });
  };

  for (const idioma of ['pt', 'en'] as const)
    test(`em /${idioma}/, o que o desenho põe na primeira tela aparece sem rolar`, async ({
      page,
    }) => {
      await abrirParado(page, idioma);
      const altura = page.viewportSize()?.height ?? 0;

      expect(await foraDaDobra(naPrimeiraTela(page, idioma), altura)).toEqual([]);
    });

  test('controle: acusa o que passa da dobra', async ({ page }) => {
    await abrirParado(page);
    await acrescentarRegra(page, '.topo { margin-top: 100vh }');
    const altura = page.viewportSize()?.height ?? 0;

    expect(await foraDaDobra(naPrimeiraTela(page, 'pt'), altura)).toContain('nome');
  });
});

test('as partes ficam na ordem e no tamanho do desenho', async ({ page }) => {
  await abrirParado(page);
  const nome = await caixaDe(page.getByRole('heading', { level: 1 }));
  const retrato = await caixaDe(page.locator('.topo-retrato'));
  const nivel = await caixaDe(page.locator('.topo-nivel'));
  const frase = await caixaDe(page.locator('.topo-frase'));
  const curriculo = await caixaDe(topoDe(page).getByRole('link', { name: CURRICULO.pt }));
  const links = await caixaDe(page.locator('.topo-links'));

  // 62% da largura no celular; 26u no desktop, com u = 12,8 px em 1280.
  expect(retrato.width).toBeCloseTo(
    doProjeto({ celular: 223.2, tablet: 476.2, desktop: 332.8 }),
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
        cobertos: textos.filter((texto) => bots.some((bot) => encostam(texto, bot))).length,
      };
    });

  for (const width of doProjeto<readonly number[]>(LARGURAS)) {
    await page.setViewportSize({ width, height: 800 });
    expect(await cobertos(), `${width} px`).toEqual({ bots: 4, cobertos: 0 });
  }
});

test.describe('espaçamento da WCAG 1.4.12 (#163)', () => {
  const ESPACAMENTO =
    '* { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; line-height: 1.5 !important }';

  // As letras desenhadas fora da tela, sem contar o espaço depois de cada uma, e as que cobrem o
  // texto ao lado.
  const letrasForaDoLugar = (pagina: Page) =>
    pagina.locator('.topo-cheio .topo-letra').evaluateAll((letras) => {
      const aoLado = document.querySelector('.topo-frase')?.getBoundingClientRect();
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
          return left < 0 || fim > window.innerWidth || cobre;
        })
        .map((letra) => letra.textContent);
    });

  test('o nome não passa da tela nem cobre o texto', async ({ page }) => {
    await abrirParado(page);
    await acrescentarRegra(page, ESPACAMENTO);

    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 800 });
      expect(await letrasForaDoLugar(page), `${width} px`).toEqual([]);
    }
  });

  test('controle: acusa o nome que não encolhe', async ({ page }) => {
    await abrirParado(page);
    await acrescentarRegra(page, ESPACAMENTO);
    await acrescentarRegra(page, '.topo-linha { max-width: none !important }');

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

  test('a página salta menos que a meta de 0,1', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 1350 }),
      height: 800,
    });
    const soltar = await abrirSemALetra(page);
    await soltar();
    // Só o Chromium mede o salto; nos outros, a soma é zero, e quem prova é o teste de cima.
    const soma = await page.evaluate(
      () =>
        new Promise<number>((pronto) =>
          setTimeout(() => {
            const { saltos } = window as unknown as { saltos: number[] };
            pronto(saltos.reduce((total, salto) => total + salto, 0));
          }, 300),
        ),
    );

    expect(soma).toBeLessThan(0.1);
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
  const lugares = (pagina: Page) =>
    pagina
      .locator('.topo-bot, .topo-lente, .topo-letra, .topo-retrato, .topo-apresentacao')
      .evaluateAll((pecas) => pecas.map((peca) => JSON.stringify(peca.getBoundingClientRect())));

  test('a abertura cobre a tela, sai sozinha e deixa o nome e o prompt inteiros', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`, { waitUntil: 'commit' });
    await expect(abertura(page)).toBeVisible();
    await expect(abertura(page)).toContainText('Full Stack Developer');

    await expect(abertura(page)).toBeHidden();

    await expect(page.locator('.topo-cheio .topo-letra').first()).toBeInViewport();
    await topoDe(page).getByRole('link', { name: 'LinkedIn' }).click({ trial: true });
  });

  test('uma tecla fecha a abertura antes da hora', async ({ page }) => {
    // O relógio do CSS dez vezes mais lento: sem a tecla, a abertura levaria 13 s.
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => {
      for (const animacao of document.querySelector('.topo-abertura')?.getAnimations() ?? []) {
        animacao.currentTime = 0;
        animacao.playbackRate = 0.1;
      }
    });
    await expect(page.locator('.topo-cena[data-anima]')).toHaveCount(1);
    await expect(abertura(page)).toBeVisible();

    await page.keyboard.press('Tab');

    await expect(abertura(page)).toBeHidden({ timeout: 1000 });
  });

  test('com #seção no endereço, não há abertura', async ({ page }) => {
    await page.goto(`${site()}/pt/#contato`, { waitUntil: 'commit' });
    await expect(page.locator('#contato')).toBeAttached();

    expect(
      await abertura(page).evaluate((tela) => getComputedStyle(tela).visibility),
      'desde o começo',
    ).toBe('hidden');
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

  test('os bots dão a volta e seguem o ponteiro com os olhos', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await expect(abertura(page)).toBeHidden();
    const lugar = async () => (await caixaDe(page.locator('.topo-bot-designer'))).x;
    const [antes, olhosAntes] = [await lugar(), await olhos(page)];

    await expect.poll(lugar).not.toBeCloseTo(antes, 0);
    await expect.poll(() => olhos(page)).not.toEqual(olhosAntes);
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

  test('com menos movimento, nada se mexe', async ({ page }) => {
    await abrirParado(page);
    await expect(abertura(page)).toBeHidden();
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

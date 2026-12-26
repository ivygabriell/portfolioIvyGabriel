// A seção sobre mim no navegador (R-19), com as fixtures e com cada falta montada na página: o
// conteúdo nos dois idiomas, sem JavaScript; nada que transborda ou cobre texto, com a letra em 16,
// 20 e 32 px; o crachá que balança e se deixa puxar; o foco do link; o alto contraste; e o axe em
// cada estado. O HTML (listas, títulos) é conferido em src/secoes/sobre/Sobre.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 4 px.
const ANEL = 7;
const SECAO = 'section[aria-labelledby="sobre-mim"]';
// As faltas do R-19, montadas na página das fixtures, que tem tudo: os testes de tela só servem
// um conteúdo, e por isso tiram da página o que o componente não geraria. Uma cópia desta tabela e
// do montarFalta, em src/secoes/sobre/Sobre.test.tsx, confere que cada montagem é igual ao HTML do
// componente com aquele conteúdo: mude as duas juntas.
interface Falta {
  /** O que some da seção. */
  readonly tirar?: readonly string[];
}

const FALTAS = {
  completo: {},
  'sem soft skills': { tirar: ['.sobre-qualidades'] },
  'sem texto': { tirar: ['.sobre-texto'] },
  'sem texto e sem soft skills': { tirar: ['.sobre-texto', '.sobre-qualidades'] },
  'prêmio sem link': { tirar: ['.sobre-premio a'] },
  'sem prêmio': { tirar: ['.sobre-premio'] },
} as const satisfies Record<string, Falta>;

type NomeDaFalta = keyof typeof FALTAS;

/** Roda na página (locator.evaluate): não usa nada de fora dela. */
function montarFalta(secao: Element, { tirar = [] }: Falta): void {
  const achar = (seletor: string) => {
    const elemento = secao.querySelector(seletor);
    if (!elemento) throw new Error(`a página das fixtures não tem ${seletor}`);
    return elemento;
  };
  for (const seletor of tirar) achar(seletor).remove();
}
const NOMES = Object.keys(FALTAS) as NomeDaFalta[];

// Cada projeto do Playwright roda um caso diferente, como em tests/tela/estrutura.spec.ts.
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

// Os scripts do site chegam vazios, como em tests/tela/estrutura.spec.ts. A lista guarda os que
// chegaram vazios, para o teste provar que houve o que bloquear.
async function semJavaScript(pagina: Page): Promise<string[]> {
  const bloqueados: string[] = [];
  await pagina.route(`${site()}/**`, (rota) => {
    if (rota.request().resourceType() !== 'script') return rota.fallback();
    bloqueados.push(new URL(rota.request().url()).pathname);
    return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });
  return bloqueados;
}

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

/** Só numa página semJavaScript: a ilha refaria a parte que saiu. */
const montar = (pagina: Page, falta: NomeDaFalta) =>
  pagina.locator(SECAO).evaluate(montarFalta, FALTAS[falta]);

// Com movimento reduzido, para o crachá não sair do lugar no meio da medida.
async function abrirNaLargura(pagina: Page, larguras: Record<Tamanho, number>, idioma = 'pt') {
  await pagina.emulateMedia({ reducedMotion: 'reduce' });
  await pagina.setViewportSize({ width: doProjeto(larguras), height: 900 });
  await pagina.goto(`${site()}/${idioma}/`);
  await pagina.evaluate(() => document.fonts.ready);
}
const DO_DESENHO = { celular: 360, tablet: 768, desktop: 1280 };

test.describe('conteúdo (R-19)', () => {
  const pt = {
    idioma: 'pt',
    texto: /^Texto fictício sobre quem eu sou/,
    segundo: 'Segundo parágrafo fictício, para o texto ter mais de um.',
    softSkills: [
      'Comunicação',
      'Diagnóstico de problemas',
      'Qualidade C',
      'Qualidade D',
      'Qualidade E',
    ],
    premio: '2º lugar no Evento Fictício',
    frase: '24 horas: frase fictícia no lugar da descrição. Prêmio fictício.',
    link: 'Ver a publicação sobre o prêmio',
  };
  const en = {
    idioma: 'en',
    texto: /^Sample text about who I am/,
    segundo: 'A second sample paragraph, so the text has more than one.',
    softSkills: ['Communication', 'Troubleshooting', 'Quality C', 'Quality D', 'Quality E'],
    premio: '2nd place at the Sample Event',
    frase: '24 hours: a sample sentence instead of the description. Sample prize.',
    link: 'See the post about the award',
  };

  test('o texto, as soft skills e o prêmio ficam à vista', async ({ page }) => {
    const [caso, comJavaScript] = doProjeto<[typeof pt, boolean]>({
      celular: [pt, false],
      tablet: [en, false],
      desktop: [pt, true],
    });
    const bloqueados = comJavaScript ? undefined : await semJavaScript(page);
    await page.goto(`${site()}/${caso.idioma}/`, { waitUntil: 'load' });
    if (bloqueados) expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
    const secao = page.locator(SECAO);

    await expect(secao.getByText(caso.texto)).toBeVisible();
    await expect(secao.getByText(caso.segundo, { exact: true })).toBeVisible();
    for (const nome of caso.softSkills)
      await expect(secao.getByRole('listitem').getByText(nome, { exact: true })).toBeVisible();
    await expect(secao.getByRole('heading', { level: 3, name: caso.premio })).toBeVisible();
    await expect(secao.getByText(caso.frase, { exact: true })).toBeVisible();
    const link = secao.getByRole('link', { name: caso.link, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', 'https://exemplo.test/publicacao');
  });

  test('quem ouve recebe as qualidades numa lista, e nenhum controle no crachá', async ({
    page,
  }) => {
    const caso = doProjeto<typeof pt>({ celular: pt, tablet: en, desktop: pt });
    await abrirNaLargura(page, DO_DESENHO, caso.idioma);

    // O texto exato: o toMatchAriaSnapshot deixaria passar um nome a mais, como "acesa".
    expect(await page.locator('.sobre-gancho').ariaSnapshot()).toBe(
      [
        '- paragraph: Pessoa Fictícia',
        '- paragraph: Full Stack Developer',
        '- list:',
        ...caso.softSkills.map((qualidade) => `  - listitem: ${qualidade}`),
      ].join('\n'),
    );
  });

  test('a qualidade acesa tem a cor do bot, e só ela', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    const fundos = await page
      .locator('.sobre-qualidade')
      .evaluateAll((todas) => todas.map((uma) => getComputedStyle(uma).backgroundColor));
    const corpo = await page
      .locator('.sobre-bot .bot-corpo')
      .evaluate((bot) => getComputedStyle(bot).fill);

    expect(fundos.map((fundo) => fundo === corpo)).toEqual([true, false, false, false, false]);
  });

  test('sem texto e sem prêmio, o crachá fica no lugar dele', async ({ page }) => {
    const esquerda = () =>
      page.locator('.sobre-gancho').evaluate((gancho) => gancho.getBoundingClientRect().x);
    await semJavaScript(page);
    await abrirNaLargura(page, DO_DESENHO);
    const antes = await esquerda();

    await page.locator('.sobre-coluna').evaluate((coluna) => coluna.remove());

    expect(await esquerda()).toBeCloseTo(antes, 0);
  });
});

// Os textos cujas letras passam da caixa deles, ou cuja caixa passa da da seção, e os que se
// cruzam.
async function foraDoLugar(pagina: Page): Promise<string[]> {
  return pagina.locator('.sobre-colunas').evaluate((sobre) => {
    const textos = [...sobre.querySelectorAll('h3, p, li, a')];
    const letrasDe = (texto: Element) => {
      const nos = document.createTreeWalker(texto, NodeFilter.SHOW_TEXT);
      let direita = -Infinity;
      while (nos.nextNode()) {
        const pai = nos.currentNode.parentElement;
        if (!pai || pai.closest('.so-leitor') || pai.getBoundingClientRect().width <= 1) continue;
        const trecho = document.createRange();
        trecho.selectNodeContents(nos.currentNode);
        direita = Math.max(direita, trecho.getBoundingClientRect().right);
      }
      return direita;
    };
    const vazam = textos.filter((texto) => {
      const dele = texto.getBoundingClientRect();
      const fora = sobre.getBoundingClientRect();
      return (
        letrasDe(texto) > dele.right + 0.5 ||
        dele.left < fora.left - 0.5 ||
        dele.right > fora.right + 0.5 ||
        dele.bottom > fora.bottom + 0.5
      );
    });
    // O Firefox dá as medidas em 32 bits: duas caixas coladas parecem se cruzar por até 0,0001 px.
    const cruza = (a: DOMRect, b: DOMRect) =>
      a.left + 0.01 < b.right &&
      b.left + 0.01 < a.right &&
      a.top + 0.01 < b.bottom &&
      b.top + 0.01 < a.bottom;
    const cruzados = textos.flatMap((um, i) =>
      textos
        .slice(i + 1)
        .filter((outro) => cruza(um.getBoundingClientRect(), outro.getBoundingClientRect()))
        .map((outro) => `${um.textContent} × ${outro.textContent}`),
    );
    return [...vazam.map((texto) => `vaza: ${texto.textContent}`), ...cruzados];
  });
}

test.describe('nada transborda nem se cobre', () => {
  // As faltas que mudam quem vem depois de quem.
  for (const falta of ['completo', 'sem texto e sem soft skills', 'sem prêmio'] as const)
    for (const idioma of ['pt', 'en'])
      test(`${falta}, em ${idioma}: de 320 a 1920 px, com a letra em 16, 20 e 32 px`, async ({
        page,
      }) => {
        await semJavaScript(page);
        await page.goto(`${site()}/${idioma}/`);
        await montar(page, falta);
        for (const raiz of LETRAS) {
          await mudarALetra(page, raiz);
          for (const width of doProjeto<readonly number[]>(LARGURAS)) {
            await page.setViewportSize({ width, height: 720 });

            expect(await foraDoLugar(page), `${width} px, letra ${raiz}`).toEqual([]);
          }
        }
      });

  test('uma palavra longa quebra dentro da seção', async ({ page }) => {
    await abrirNaLargura(page, { celular: 320, tablet: 768, desktop: 1000 });
    await page.locator('.sobre-colunas :is(h3, p, li)').evaluateAll((lista) => {
      for (const texto of lista)
        texto.textContent = 'Infraestruturacomocodigoeobservabilidade'.repeat(3);
    });

    expect(await foraDoLugar(page)).toEqual([]);
  });

  test('com o espaçamento da WCAG 1.4.12, nada se cobre nem se corta', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(
      page,
      '.sobre * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }',
    );
    await acrescentarRegra(page, '.sobre p { margin-bottom: 2em !important }');

    expect(await foraDoLugar(page)).toEqual([]);
  });

  test('controle: acusa um texto em cima do outro', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-frase { margin-top: -20px !important }');

    expect((await foraDoLugar(page)).join()).toContain(' × 24 horas');
  });

  test('controle: acusa o texto que passa da seção', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-texto { white-space: nowrap }');

    expect((await foraDoLugar(page)).join()).toContain('vaza: Texto fictício');
  });
});

test.describe('o crachá se mexe (R-19 e R-36)', () => {
  const pendurado = (pagina: Page) => pagina.locator('.sobre-pendurado');
  /** Os graus do crachá na tela, para os lados: a conta do CSS, e não a propriedade. */
  const inclinacao = (pagina: Page) =>
    pendurado(pagina).evaluate((cracha) => {
      const { a, b } = new DOMMatrix(getComputedStyle(cracha).transform);
      return (Math.atan2(b, a) * 180) / Math.PI;
    });
  const levarATela = async (pagina: Page) => {
    // A abertura do topo cobre a página por pouco mais de um segundo, e o mouse pararia nela.
    await expect(pagina.locator('.topo-abertura')).toBeHidden();
    await pagina
      .locator('.sobre-gancho')
      .evaluate((gancho) => gancho.scrollIntoView({ block: 'center', behavior: 'instant' }));
  };
  const rolagemParaOLado = (pagina: Page) =>
    pagina.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

  test('ao entrar na tela, balança para os dois lados e acende a qualidade seguinte', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    const cracha = page.locator('.sobre-gancho');
    const lido = await cracha.ariaSnapshot();
    // A página anota cada quadro: o balanço logo diminui, e uma leitura de fora chegaria tarde.
    const extremos = await pendurado(page).evaluateHandle((elemento) => {
      const vistos = { menor: 0, maior: 0 };
      requestAnimationFrame(function anotar() {
        const { a, b } = new DOMMatrix(getComputedStyle(elemento).transform);
        const graus = (Math.atan2(b, a) * 180) / Math.PI;
        vistos.menor = Math.min(vistos.menor, graus);
        vistos.maior = Math.max(vistos.maior, graus);
        requestAnimationFrame(anotar);
      });
      return vistos;
    });
    await levarATela(page);

    await expect(page.locator('[data-acesa]')).toHaveText('Diagnóstico de problemas');
    const { menor, maior } = await extremos.jsonValue();
    expect(maior).toBeGreaterThan(2);
    expect(menor).toBeLessThan(-2);
    expect(await cracha.ariaSnapshot(), 'o destaque não muda o que se ouve').toBe(lido);
  });

  test('puxado até o fim, volta, sem rolar a página para o lado nem mudar o foco', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await levarATela(page);
    await expect(page.locator('[data-puxavel]')).toBeVisible();
    const caixa = await page.locator('.sobre-cracha').boundingBox();
    if (!caixa) throw new Error('o crachá não está na tela');
    // Da esquerda do crachá até a borda da janela. Além dela, o Firefox do Playwright troca o ponto
    // pelo (0, 0).
    const [x, y] = [caixa.x + caixa.width / 5, caixa.y + caixa.height / 2];
    const borda = doProjeto(DO_DESENHO) - 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(borda, y, { steps: 5 });

    await expect.poll(() => inclinacao(page), { intervals: [50] }).toBeLessThan(-15);
    expect(await rolagemParaOLado(page), 'rolagem para o lado').toBe(0);
    expect(await page.evaluate(() => getSelection()?.toString())).toBe('');

    await page.mouse.up();
    await expect.poll(() => inclinacao(page), { intervals: [50] }).toBeGreaterThan(2);
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  });

  test('no toque, o dedo na vertical continua sendo da página', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await levarATela(page);

    await expect(page.locator('[data-puxavel]')).toHaveCSS('touch-action', 'pan-y pinch-zoom');
  });

  test('com movimento reduzido, fica reto, com a primeira qualidade acesa e o texto selecionável', async ({
    page,
  }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await levarATela(page);
    await expect(page.locator('[data-ilha="sobre"]')).toHaveAttribute('data-montada');
    // Mais do que a vez de uma qualidade: se algo fosse mudar, já teria mudado.
    await page.waitForTimeout(2600);

    expect(await inclinacao(page)).toBeCloseTo(0);
    await expect(page.locator('[data-acesa]')).toHaveText('Comunicação');
    await expect(page.locator('[data-puxavel]')).toHaveCount(0);
    const selecao = await pendurado(page).evaluate((cracha) => {
      const estilo = getComputedStyle(cracha);
      return estilo.userSelect || estilo.webkitUserSelect;
    });
    expect(selecao).not.toBe('none');
  });

  test('montar o crachá não mexe na altura da seção', async ({ page }) => {
    const altura = () => page.locator(SECAO).evaluate((s) => s.getBoundingClientRect().height);
    await page.setViewportSize({ width: doProjeto(DO_DESENHO), height: 300 });
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => document.fonts.ready);
    const antes = await altura();

    await levarATela(page);
    await expect(page.locator('[data-puxavel]')).toBeVisible();

    expect(await altura()).toBeCloseTo(antes, 1);
  });
});

test.describe('foco do link do prêmio', () => {
  // Como em tests/tela/projetos.spec.ts: o Firefox só rola quando sobra menos de uma linha do alvo
  // à vista. Devolve os lugares de onde o link não desceu até caber com o anel (WCAG 2.4.11).
  async function focosCobertos(pagina: Page): Promise<string[]> {
    return pagina.locator('.sobre-premio a').evaluate(async (link: HTMLElement, anel) => {
      const topo = () => link.getBoundingClientRect().top;
      const doisQuadros = () =>
        new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto)));
      const cobertos: string[] = [];
      for (let lugar = -40; lugar < 32; lugar += 2) {
        link.blur();
        window.scrollBy({ top: topo() - lugar, behavior: 'instant' });
        link.focus();
        await doisQuadros();
        const { top, bottom } = link.getBoundingClientRect();
        if (top < anel - 0.5) cobertos.push(`de ${lugar} px, cortado no alto: ${top} px`);
        if (bottom + anel > window.innerHeight + 0.5)
          cobertos.push(`de ${lugar} px, abaixo da tela: ${bottom} px`);
      }
      return cobertos;
    }, ANEL);
  }

  async function abrirBaixo(pagina: Page): Promise<void> {
    await pagina.emulateMedia({ reducedMotion: 'reduce' });
    await pagina.setViewportSize({ width: doProjeto(DO_DESENHO), height: 300 });
    await pagina.goto(`${site()}/pt/`);
    await pagina.evaluate(() => document.fonts.ready);
  }

  test('o link que recebe o foco no alto da tela aparece inteiro, com o anel', async ({ page }) => {
    await abrirBaixo(page);

    expect(await focosCobertos(page)).toEqual([]);
  });

  test('controle: acusa o link que recebe o foco e fica cortado no alto', async ({ page }) => {
    await abrirBaixo(page);
    await acrescentarRegra(page, '.sobre-premio a { scroll-margin-top: 0 !important }');

    expect((await focosCobertos(page)).join()).toContain('cortado no alto');
  });

  test('controle: acusa o link que recebe o foco e fica abaixo da tela', async ({ page }) => {
    await abrirBaixo(page);
    // Mais alto que a tela: não depende de como cada motor rola até o foco.
    await acrescentarRegra(
      page,
      '.sobre-premio a { display: block !important; height: 400px !important }',
    );

    expect((await focosCobertos(page)).join()).toContain('abaixo da tela');
  });
});

test.describe('acessibilidade da seção', () => {
  const analisar = (pagina: Page) =>
    new AxeBuilder({ page: pagina }).include(SECAO).withTags(TAGS_DO_AXE).analyze();

  // O que está e o que não está na tela em cada caso, afirmado antes do axe.
  const PARTES = {
    texto: '.sobre-texto',
    qualidades: '.sobre-qualidade',
    premio: '.sobre-premio',
    link: '.sobre-premio a',
  };
  const NA_TELA: Record<NomeDaFalta, Record<keyof typeof PARTES, number>> = (() => {
    const tudo = { texto: 1, qualidades: 5, premio: 1, link: 1 };
    return {
      completo: tudo,
      'sem soft skills': { ...tudo, qualidades: 0 },
      'sem texto': { ...tudo, texto: 0 },
      'sem texto e sem soft skills': { ...tudo, texto: 0, qualidades: 0 },
      'prêmio sem link': { ...tudo, link: 0 },
      'sem prêmio': { ...tudo, premio: 0, link: 0 },
    };
  })();

  // Dois casos em cada projeto do motor: os seis passam nos três tamanhos sem se repetir.
  for (const vez of [0, 1])
    test(`o axe não acusa nada em cada caso (${vez + 1} de 2)`, async ({ page }) => {
      const falta = NOMES[3 * vez + doProjeto({ celular: 0, tablet: 1, desktop: 2 })];
      if (!falta) throw new Error('faltou um caso');
      await semJavaScript(page);
      await abrirNaLargura(page, DO_DESENHO);
      await montar(page, falta);
      for (const [parte, seletor] of Object.entries(PARTES))
        await expect(
          page.locator(`${SECAO} ${seletor}`).filter({ visible: true }),
          `${falta}: ${parte}`,
        ).toHaveCount(NA_TELA[falta][parte as keyof typeof PARTES]);

      expect((await analisar(page)).violations, falta).toEqual([]);
    });

  test('o axe não acusa nada em nenhuma das cores que acendem', async ({ page }) => {
    await semJavaScript(page);
    await abrirNaLargura(page, DO_DESENHO);
    await page.locator('.sobre-qualidade').evaluateAll(async (todas) => {
      for (const uma of todas) uma.setAttribute('data-acesa', '');
      await Promise.all(document.getAnimations().map((animacao) => animacao.finished));
    });

    expect((await analisar(page)).violations).toEqual([]);
  });

  test('controle: o axe acusa um texto com pouco contraste', async ({ page }) => {
    const classe = doProjeto({
      celular: '.sobre-frase',
      tablet: '.sobre-titulo',
      desktop: '.sobre-texto',
    });
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, `${classe} { color: var(--superficie-recuo) }`);

    expect((await analisar(page)).violations.map(({ id }) => id)).toEqual(['color-contrast']);
  });

  // Cada texto da seção que some no alto contraste: fora da tela, fora das cores do sistema ou da
  // cor do que está atrás dele.
  const semContraste = (pagina: Page) =>
    pagina.locator(SECAO).evaluate((raiz) => {
      const TEXTOS =
        'h2, .sobre-texto p, h3, .sobre-frase, .sobre-link, .sobre-nome, .sobre-titulo, .sobre-qualidade';
      const fundoDe = (elemento: Element | null): string => {
        if (!elemento) return 'sem fundo';
        const { backgroundColor } = getComputedStyle(elemento);
        // Só o rgba: o preto opaco, rgb(0, 0, 0), também termina em zero.
        const transparente = /^rgba\(.*, 0\)$/.test(backgroundColor);
        return transparente ? fundoDe(elemento.parentElement) : backgroundColor;
      };
      return [...raiz.querySelectorAll(TEXTOS)]
        .filter((texto) => {
          const { color, forcedColorAdjust } = getComputedStyle(texto);
          return (
            !texto.checkVisibility() || forcedColorAdjust === 'none' || color === fundoDe(texto)
          );
        })
        .map((texto) => texto.className || texto.tagName);
    });
  async function abrirNoAltoContraste(pagina: Page): Promise<void> {
    await abrirNaLargura(pagina, DO_DESENHO);
    await pagina.emulateMedia({
      forcedColors: 'active',
      colorScheme: doProjeto({ celular: 'dark', tablet: 'light', desktop: 'dark' } as const),
    });
    expect(await pagina.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
  }

  test('no alto contraste, todo texto se lê, e o crachá mantém o contorno', async ({ page }) => {
    await abrirNoAltoContraste(page);

    await expect(page.locator('.sobre-qualidade')).toHaveCount(5);
    expect(await semContraste(page)).toEqual([]);
    await expect(page.locator('.sobre-cracha')).toHaveCSS('outline-style', 'solid');
  });

  test('controle: acusa o texto da cor do fundo no alto contraste', async ({ page }) => {
    await abrirNoAltoContraste(page);
    await acrescentarRegra(page, '.sobre-frase { color: Canvas; background: Canvas }');

    expect(await semContraste(page)).toEqual(['sobre-frase']);
  });
});

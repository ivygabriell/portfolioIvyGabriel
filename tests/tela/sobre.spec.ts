// A seção sobre mim no navegador (R-19), com as fixtures e com cada falta montada na página: o
// conteúdo nos dois idiomas, sem JavaScript; nada que transborda ou cobre texto, com a letra em 16,
// 20 e 32 px; o foco do link; e o axe em cada estado. O HTML (listas, títulos, rótulos) é conferido
// em src/secoes/sobre/Sobre.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;
const SECAO = 'section[aria-labelledby="sobre-mim"]';
// As faltas do R-19, montadas na página das fixtures, que tem tudo: os testes de tela só servem
// um conteúdo, e por isso tiram da página o que o componente não geraria. Uma cópia desta tabela e
// do montarFalta, em src/secoes/sobre/Sobre.test.tsx, confere que cada montagem é igual ao HTML do
// componente com aquele conteúdo: mude as duas juntas.
interface Falta {
  /** O que some da seção. */
  readonly tirar?: readonly string[];
  /** O que aparece duas vezes, com ids próprios. */
  readonly duplicar?: string;
}

const FALTAS = {
  completo: {},
  'sem soft skills': { tirar: ['.sobre-acessos'] },
  'sem texto': { tirar: ['.sobre-texto'] },
  'sem texto e sem soft skills': { tirar: ['.sobre-texto', '.sobre-acessos'] },
  'prêmio sem link': { tirar: ['.sobre-premio a'] },
  'sem prêmio': { tirar: ['.sobre-premio'] },
  'sem certificações': { tirar: ['.sobre-certificacoes'] },
  'só as certificações': { tirar: ['.sobre-texto', '.sobre-acessos', '.sobre-premio'] },
  'dois emissores': { duplicar: '.sobre-emissor' },
} as const satisfies Record<string, Falta>;

type NomeDaFalta = keyof typeof FALTAS;

/** Roda na página (locator.evaluate): não usa nada de fora dela. */
function montarFalta(secao: Element, { tirar = [], duplicar }: Falta): void {
  const achar = (seletor: string) => {
    const elemento = secao.querySelector(seletor);
    if (!elemento) throw new Error(`a página das fixtures não tem ${seletor}`);
    return elemento;
  };
  for (const seletor of tirar) achar(seletor).remove();
  if (duplicar) {
    const copia = achar(duplicar).cloneNode(true) as Element;
    for (const elemento of copia.querySelectorAll('[id]')) elemento.id = `${elemento.id}-copia`;
    for (const elemento of [copia, ...copia.querySelectorAll('[aria-labelledby]')])
      elemento.setAttribute('aria-labelledby', `${elemento.getAttribute('aria-labelledby')}-copia`);
    achar(duplicar).after(copia);
  }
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
  tablet: [768, 1023],
  desktop: [1024, 1280, 1920],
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

const montar = (pagina: Page, falta: NomeDaFalta) =>
  pagina.locator(SECAO).evaluate(montarFalta, FALTAS[falta]);

async function abrirNaLargura(pagina: Page, larguras: Record<Tamanho, number>, idioma = 'pt') {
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
    estado: 'liberado',
    premio: '2º lugar no Evento Fictício',
    frase: '24 horas: frase fictícia no lugar da descrição.',
    valor: 'Prêmio fictício',
    link: 'Ver o post sobre o prêmio',
    emissor: 'Escola Fictícia · 60 horas de cursos',
    grupos: ['Grupo A', 'Grupo B', 'Grupo C', 'Grupo D'],
  };
  const en = {
    idioma: 'en',
    texto: /^Sample text about who I am/,
    segundo: 'A second sample paragraph, so the text has more than one.',
    softSkills: ['Communication', 'Troubleshooting', 'Quality C', 'Quality D', 'Quality E'],
    estado: 'granted',
    premio: '2nd place at the Sample Event',
    frase: '24 hours: a sample sentence instead of the description.',
    valor: 'Sample prize',
    link: 'See the post about the award',
    emissor: 'Escola Fictícia · 60 hours of courses',
    grupos: ['Group A', 'Group B', 'Group C', 'Group D'],
  };

  test('o texto, as soft skills, o prêmio e as certificações ficam à vista', async ({ page }) => {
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
      await expect(secao.getByText(`${nome} · ${caso.estado}`, { exact: true })).toBeVisible();
    await expect(secao.getByRole('heading', { level: 3, name: caso.premio })).toBeVisible();
    await expect(secao.getByText(caso.frase)).toBeVisible();
    await expect(secao.getByText(caso.valor, { exact: true })).toBeVisible();
    const link = secao.getByRole('link', { name: caso.link, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', 'https://exemplo.test/publicacao');
    const doEmissor = secao.getByRole('group', { name: caso.emissor, exact: true });
    await expect(doEmissor).toBeVisible();
    for (const grupo of caso.grupos)
      await expect(doEmissor.getByRole('list', { name: grupo, exact: true })).toBeVisible();
    const temas = doEmissor.getByRole('listitem');
    await expect(temas).toHaveCount(15);
    for (const tema of await temas.all()) await expect(tema).toBeVisible();
  });

  test('quem ouve recebe cada soft skill com o estado escrito', async ({ page }) => {
    const caso = doProjeto<typeof pt>({ celular: pt, tablet: en, desktop: pt });
    await abrirNaLargura(page, DO_DESENHO, caso.idioma);

    await expect(page.locator('.sobre-acesso').first()).toMatchAriaSnapshot(
      `- listitem: ${caso.softSkills[0]} · ${caso.estado}`,
    );
  });
});

// Os textos cujas letras passam da caixa deles, ou cuja caixa passa da da seção, e os que se
// cruzam.
async function foraDoLugar(pagina: Page): Promise<string[]> {
  return pagina.locator('.sobre').evaluate((sobre) => {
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
    await abrirNaLargura(page, { celular: 320, tablet: 768, desktop: 1024 });
    await page.locator('.sobre :is(h3, p, li)').evaluateAll((lista) => {
      for (const texto of lista)
        texto.textContent = 'Infraestruturacomocodigoeobservabilidade'.repeat(3);
    });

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

test.describe('foco do link do prêmio', () => {
  // Como em tests/tela/projetos.spec.ts: o Firefox só rola quando sobra menos de uma linha do alvo
  // abaixo da folga. Devolve os lugares de onde o link não saiu para baixo do cabeçalho com lugar
  // para o anel (WCAG 2.4.11).
  async function focosCobertos(pagina: Page): Promise<string[]> {
    return pagina.locator('.sobre-premio a').evaluate(async (link: HTMLElement, anel) => {
      const pe = document.querySelector('header')?.getBoundingClientRect().bottom ?? NaN;
      const topo = () => link.getBoundingClientRect().top;
      const doisQuadros = () =>
        new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto)));
      const cobertos: string[] = [];
      for (let lugar = pe - 40; lugar < pe + 32; lugar += 2) {
        link.blur();
        window.scrollBy({ top: topo() - lugar, behavior: 'instant' });
        link.focus();
        await doisQuadros();
        const { top, bottom } = link.getBoundingClientRect();
        if (top < pe + anel) cobertos.push(`de ${lugar} px, embaixo do cabeçalho: ${top} px`);
        if (bottom + anel > window.innerHeight)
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

  test('o link que recebe o foco perto do cabeçalho aparece inteiro, com o anel', async ({
    page,
  }) => {
    await abrirBaixo(page);

    expect(await focosCobertos(page)).toEqual([]);
  });

  test('controle: acusa o link que recebe o foco e fica embaixo do cabeçalho', async ({ page }) => {
    await abrirBaixo(page);
    await acrescentarRegra(page, 'html { scroll-padding-top: 0 !important }');
    await acrescentarRegra(page, '.sobre-premio a { scroll-margin-top: 0 !important }');

    expect((await focosCobertos(page)).join()).toContain('embaixo do cabeçalho');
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
    acessos: '.sobre-acesso',
    premio: '.sobre-premio',
    link: '.sobre-premio a',
    emissor: '.sobre-emissor',
  };
  const NA_TELA: Record<NomeDaFalta, Record<keyof typeof PARTES, number>> = (() => {
    const tudo = { texto: 1, acessos: 5, premio: 1, link: 1, emissor: 1 };
    return {
      completo: tudo,
      'sem soft skills': { ...tudo, acessos: 0 },
      'sem texto': { ...tudo, texto: 0 },
      'sem texto e sem soft skills': { ...tudo, texto: 0, acessos: 0 },
      'prêmio sem link': { ...tudo, link: 0 },
      'sem prêmio': { ...tudo, premio: 0, link: 0 },
      'sem certificações': { ...tudo, emissor: 0 },
      'só as certificações': { texto: 0, acessos: 0, premio: 0, link: 0, emissor: 1 },
      'dois emissores': { ...tudo, emissor: 2 },
    };
  })();

  // Três casos em cada projeto do motor: os nove passam nos três tamanhos sem se repetir.
  for (const vez of [0, 1, 2])
    test(`o axe não acusa nada em cada caso (${vez + 1} de 3)`, async ({ page }) => {
      const falta = NOMES[3 * vez + doProjeto({ celular: 0, tablet: 1, desktop: 2 })];
      if (!falta) throw new Error('faltou um caso');
      await abrirNaLargura(page, DO_DESENHO);
      await montar(page, falta);
      for (const [parte, seletor] of Object.entries(PARTES))
        await expect(
          page.locator(`${SECAO} ${seletor}`).filter({ visible: true }),
          `${falta}: ${parte}`,
        ).toHaveCount(NA_TELA[falta][parte as keyof typeof PARTES]);

      expect((await analisar(page)).violations, falta).toEqual([]);
    });

  test('controle: o axe acusa um texto com pouco contraste', async ({ page }) => {
    const classe = doProjeto({
      celular: '.sobre-frase',
      tablet: '.sobre-acesso',
      desktop: '.sobre-linha-do-emissor',
    });
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, `${classe} { color: var(--borda-linha) }`);

    expect((await analisar(page)).violations.map(({ id }) => id)).toEqual(['color-contrast']);
  });
});

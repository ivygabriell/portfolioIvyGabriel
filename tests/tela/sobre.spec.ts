// A seção sobre mim no navegador (R-19, 4B), com as fixtures e com cada falta montada na página: o conteúdo nos dois idiomas, sem JavaScript; as colunas dos temas; cada cordão
// com as duas pontas presas; nada que transborda ou cobre texto, com a letra em 16, 20 e 32 px; o
// foco do link; o alto contraste e o axe em cada estado. O HTML (listas, figura, enfeites fora do
// leitor de tela) é conferido em src/secoes/sobre/Sobre.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;
const SECAO = 'section[aria-labelledby="sobre-mim"]';
// As faltas do R-19 ("4B"), montadas na página das fixtures, que tem tudo: os testes de tela só servem
// um conteúdo, e por isso tiram da página o que o componente não geraria. Uma cópia desta tabela e
// do montarFalta, em src/secoes/sobre/Sobre.test.tsx, confere que cada montagem é igual ao HTML do
// componente com aquele conteúdo: mude as duas juntas.
interface Falta {
  /** O que some da seção. */
  readonly tirar?: readonly string[];
  /** A classe que o elemento ganha ou perde. */
  readonly classe?: readonly [seletor: string, classe: string];
  /** O que aparece duas vezes, com ids próprios. */
  readonly duplicar?: string;
}

const FALTAS = {
  completo: {},
  'sem soft skills': { tirar: ['.sobre-acessos'] },
  'sem texto': { tirar: ['.sobre-texto'] },
  'sem texto e sem soft skills': {
    tirar: ['.sobre-cracha', '[data-cordao="cracha"]', '[data-cordao="trilho"]'],
    classe: ['.sobre-varal', 'sobre-varal-sem-cracha'],
  },
  'prêmio sem link': { tirar: ['.sobre-premio a'] },
  'sem prêmio': { tirar: ['.sobre-premio'] },
  'sem certificações': { tirar: ['.sobre-certificacoes'] },
  'só as certificações': { tirar: ['.sobre-varal'] },
  'dois emissores': {
    duplicar: '.sobre-emissor',
    classe: ['.sobre-certificacoes', 'sobre-um-emissor'],
  },
} as const satisfies Record<string, Falta>;

type NomeDaFalta = keyof typeof FALTAS;

/** Roda na página (locator.evaluate): não usa nada de fora dela. */
function montarFalta(secao: Element, { tirar = [], classe, duplicar }: Falta): void {
  const achar = (seletor: string) => {
    const elemento = secao.querySelector(seletor);
    if (!elemento) throw new Error(`a página das fixtures não tem ${seletor}`);
    return elemento;
  };
  for (const seletor of tirar) achar(seletor).remove();
  if (classe) achar(classe[0]).classList.toggle(classe[1]);
  if (duplicar) {
    const copia = achar(duplicar).cloneNode(true) as Element;
    for (const elemento of copia.querySelectorAll('[id]')) elemento.id = `${elemento.id}-copia`;
    for (const elemento of copia.querySelectorAll('[aria-labelledby]'))
      elemento.setAttribute('aria-labelledby', `${elemento.getAttribute('aria-labelledby')}-copia`);
    for (const elemento of copia.querySelectorAll('[fill^="url("]'))
      elemento.setAttribute('fill', `url(#${copia.querySelector('pattern')?.id})`);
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
// A largura do projeto e as bordas das quebras do CSS perto dela, de 320 a 1920 px. Em 420 e 520,
// com a letra em 32 px, a peça volta para o lado do título; em 374, ela ainda não cabe ao lado de
// "About". Em 792 e 800, o título em 32 px termina logo antes da peça.
const LARGURAS = {
  celular: [320, 360, 374, 420, 520, 767],
  tablet: [768, 792, 800, 1023],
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
  };
  const en = {
    idioma: 'en',
    texto: /^Sample text about who I am/,
    softSkills: ['Communication', 'Troubleshooting', 'Quality C', 'Quality D', 'Quality E'],
    estado: 'granted',
    premio: '2nd place at the Sample Event',
    frase: '24 hours: a sample sentence instead of the description.',
    valor: 'Sample prize',
    link: 'See the post about the award',
    emissor: 'Escola Fictícia · 60 hours of courses',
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
    for (const nome of caso.softSkills)
      await expect(secao.getByText(nome, { exact: true })).toBeVisible();
    await expect(secao.getByRole('heading', { level: 3, name: caso.premio })).toBeVisible();
    await expect(secao.getByText(caso.frase)).toBeVisible();
    await expect(secao.getByText(caso.valor, { exact: true })).toBeVisible();
    const link = secao.getByRole('link', { name: caso.link, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', 'https://exemplo.test/publicacao');
    const temas = secao.getByRole('list', { name: caso.emissor, exact: true });
    await expect(temas.getByRole('listitem')).toHaveCount(15);
    for (const tema of await temas.getByRole('listitem').all()) await expect(tema).toBeVisible();
  });

  // No celular, só o "✓" fica à vista; o estado continua escrito para quem ouve, sem o "✓".
  test('quem ouve recebe cada soft skill com o estado escrito, em toda largura', async ({
    page,
  }) => {
    const [caso, aVista] = doProjeto<[typeof pt, boolean]>({
      celular: [pt, false],
      tablet: [en, true],
      desktop: [pt, true],
    });
    await abrirNaLargura(page, DO_DESENHO, caso.idioma);
    const primeira = page.locator('.sobre-acesso').first();

    await expect(primeira).toMatchAriaSnapshot(`- listitem: ${caso.softSkills[0]} ${caso.estado}`);
    const largura = await primeira
      .locator('.sobre-liberado-texto')
      .evaluate((texto) => texto.getBoundingClientRect().width);
    expect(largura > 1).toBe(aVista);
  });
});

test.describe('temas em colunas (4B)', () => {
  // As colunas, da esquerda para a direita, cada uma com os temas de cima para baixo.
  const colunas = (pagina: Page) =>
    pagina.locator('.sobre-tema').evaluateAll((temas) => {
      const porX = new Map<number, { y: number; nome: string }[]>();
      for (const tema of temas) {
        const { x, y } = tema.getBoundingClientRect();
        const chave = Math.round(x);
        porX.set(chave, [...(porX.get(chave) ?? []), { y, nome: tema.textContent ?? '' }]);
      }
      return [...porX.entries()]
        .sort(([a], [b]) => a - b)
        .map(([, coluna]) => coluna.sort((a, b) => a.y - b.y).map(({ nome }) => nome));
    });

  test('são 2, 3 e 5 colunas, na ordem do conteúdo, de cima para baixo', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    const lidas = await colunas(page);

    expect(lidas).toHaveLength(doProjeto({ celular: 2, tablet: 3, desktop: 5 }));
    expect(lidas.flat()).toEqual(await page.locator('.sobre-tema').allTextContents());
  });

  test('controle: acusa a ordem em linhas', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(
      page,
      '.sobre-temas { display: grid; grid-template-columns: repeat(3, 1fr) }',
    );

    expect((await colunas(page)).flat()).not.toEqual(
      await page.locator('.sobre-tema').allTextContents(),
    );
  });
});

// Onde cada cordão à vista começa e termina: "peca: porta → argola". A ponta que não encosta em
// nada sai "solta". A emenda é onde os dois cordões do desktop se juntam quando não há argola.
async function cordoes(pagina: Page): Promise<string[]> {
  return pagina.locator(SECAO).evaluate((secao) => {
    const caixa = (seletor: string, raiz: ParentNode = secao) =>
      raiz.querySelector(seletor)?.getBoundingClientRect();
    const meio = (r: DOMRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
    type Ponto = { x: number; y: number };
    const FOLGA = 2;
    const perto = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y) <= FOLGA;
    const peca = caixa('svg[role="img"]');
    const trilho = caixa('main [data-trilho]', document);
    const argola = caixa('.sobre-argola');
    const cracha = caixa('.sobre-cracha');
    if (!peca || !trilho) throw new Error('a seção não tem a peça ou a página não tem o trilho');
    const pontas = [...secao.querySelectorAll<SVGSVGElement>('.sobre-cordao')].flatMap((cordao) =>
      [...cordao.querySelectorAll('path')]
        // Só o trecho reto pode não ter comprimento: quando a argola já fica depois do título.
        .filter(
          (traco) =>
            traco.checkVisibility() &&
            (cordao.dataset.cordao !== 'reto' || cordao.getBoundingClientRect().width > 0.5),
        )
        .map((traco) => {
          if (getComputedStyle(traco).stroke === 'none') throw new Error('o cordão está sem cor');
          const matriz = traco.getScreenCTM();
          if (!matriz) throw new Error('o cordão não tem lugar na tela');
          const em = (distancia: number) => {
            const { x, y } = traco.getPointAtLength(distancia).matrixTransform(matriz);
            return { x, y };
          };
          return { de: cordao.dataset.cordao, inicio: em(0), fim: em(traco.getTotalLength()) };
        }),
    );
    const onde = (ponto: Ponto, outras: Ponto[]) => {
      if (perto(ponto, { x: peca.left + 1, y: meio(peca).y })) return 'porta';
      if (perto(ponto, { x: meio(peca).x, y: peca.bottom })) return 'base';
      if (Math.abs(ponto.x - (trilho.right - 1.5)) <= FOLGA) return 'trilho';
      if (argola && perto(ponto, meio(argola))) return 'argola';
      // O meio do visor: 12 px abaixo do alto do crachá, com 12 px de altura.
      if (cracha && perto(ponto, { x: meio(cracha).x, y: cracha.top + 18 })) return 'visor';
      return outras.some((outra) => perto(ponto, outra)) ? 'emenda' : 'solta';
    };
    return pontas.map(({ de, inicio, fim }) => {
      const outras = pontas.filter((p) => p.de !== de).flatMap((p) => [p.inicio, p.fim]);
      return `${de}: ${onde(inicio, outras)} → ${onde(fim, outras)}`;
    });
  });
}

// Quanto falta para a fita encostar em cima na argola e embaixo no disco, e quanto o meio dela sai do
// meio dos dois: zero ou menos é presa.
async function vaosDaFita(pagina: Page): Promise<number[]> {
  return pagina.locator('.sobre-medalha').evaluateAll((medalhas) =>
    medalhas.flatMap((medalha) => {
      const [argola, fita, disco] = ['.sobre-argola', '.sobre-fita', '.sobre-disco'].map(
        (seletor) => medalha.querySelector(seletor)?.getBoundingClientRect(),
      );
      if (!argola || !fita || !disco) throw new Error('falta uma parte da medalha');
      const meio = ({ x, width }: DOMRect) => x + width / 2;
      // 1 px de folga: a caixa da fita vai até a ponta mais larga dela.
      const desvio = (outro: DOMRect) => Math.abs(meio(fita) - meio(outro)) - 1;
      return [fita.top - argola.bottom, disco.top - fita.bottom, desvio(argola), desvio(disco)];
    }),
  );
}

// Os textos, com o anel de foco em quem o recebe, que um desenho cobre: os cordões, a medalha, a
// peça, as chaves, os furos, a régua ou o corte do canto. Só as letras contam: a caixa do título vai até a peça, e o cordão passa pelo vazio dela.
async function textosCobertos(pagina: Page): Promise<string[]> {
  return pagina.locator(SECAO).evaluate((secao, anel) => {
    type Caixa = { x: number; y: number; right: number; bottom: number };
    const desenhos: Caixa[] = [
      ...secao.querySelectorAll(
        '.sobre-argola, .sobre-fita, .sobre-disco, .sobre-chave, .sobre-regua, svg[role="img"]',
      ),
    ].map((desenho) => desenho.getBoundingClientRect());
    // O furo de cada tema é um ::before, que só tem as medidas do estilo.
    for (const tema of secao.querySelectorAll('.sobre-tema')) {
      const furo = getComputedStyle(tema, '::before');
      if (furo.content === 'none') throw new Error('o tema está sem o furo');
      const [x, y] = [
        tema.getBoundingClientRect().left + parseFloat(furo.left),
        tema.getBoundingClientRect().top + parseFloat(furo.top),
      ];
      desenhos.push({
        x,
        y,
        right: x + parseFloat(furo.width),
        bottom: y + parseFloat(furo.height),
      });
    }
    const tracos = secao.querySelectorAll<SVGPathElement>('.sobre-cordao path, .sobre-canto-corte');
    for (const traco of tracos) {
      const matriz = traco.getScreenCTM();
      if (!traco.checkVisibility() || !matriz) continue;
      const tamanho = traco.getTotalLength();
      for (let i = 0; i <= 200; i += 1) {
        const { x, y } = traco.getPointAtLength((tamanho * i) / 200).matrixTransform(matriz);
        desenhos.push({ x: x - 1.5, y: y - 1.5, right: x + 1.5, bottom: y + 1.5 });
      }
    }
    const cobertos = new Set<string>();
    const nos = document.createTreeWalker(secao, NodeFilter.SHOW_TEXT);
    while (nos.nextNode()) {
      const pai = nos.currentNode.parentElement;
      // Fora o texto dos desenhos e o que só existe para quem ouve.
      if (!pai || pai.closest('svg, .so-leitor') || pai.getBoundingClientRect().width <= 1)
        continue;
      const folga = pai.closest('a, h2') ? anel : 0;
      // A caixa das letras do título é mais alta que a linha dele (1,05), e o anel fica em volta da
      // linha.
      const linha = pai.closest('h2')?.getBoundingClientRect();
      const trecho = document.createRange();
      trecho.selectNodeContents(nos.currentNode);
      for (const letras of trecho.getClientRects())
        if (
          desenhos.some(
            (d) =>
              d.x < letras.right + folga &&
              letras.x - folga < d.right &&
              d.y < Math.min(letras.bottom, linha?.bottom ?? Infinity) + folga &&
              Math.max(letras.y, linha?.y ?? -Infinity) - folga < d.bottom,
          )
        )
          cobertos.add(nos.currentNode.textContent ?? '?');
    }
    return [...cobertos];
  }, ANEL);
}

// Os textos cujas letras passam da caixa deles, ou cuja caixa passa da do crachá, do cartão ou da
// seção, e os que se cruzam.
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
      const fora = (texto.closest('.sobre-cracha, .sobre-cartao') ?? sobre).getBoundingClientRect();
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

test.describe('cordões (R-36)', () => {
  // As pontas de cada caso nas larguras do desenho: celular e, do tablet em diante, a mesma ligação.
  const PONTAS: Record<NomeDaFalta, { celular: string[]; maior: string[] }> = (() => {
    const inteiro = {
      celular: ['peca: base → visor', 'trilho: trilho → argola'],
      maior: ['peca: porta → argola', 'cracha: argola → visor'],
    };
    return {
      completo: inteiro,
      'sem soft skills': inteiro,
      'sem texto': inteiro,
      'prêmio sem link': inteiro,
      'sem certificações': inteiro,
      'dois emissores': inteiro,
      'sem texto e sem soft skills': {
        celular: ['peca: base → argola'],
        // A argola fica embaixo do título: o trecho reto passa por ele, e a curva vem depois.
        maior: ['peca: porta → emenda', 'reto: emenda → argola'],
      },
      'sem prêmio': {
        celular: ['peca: base → visor'],
        maior: ['peca: porta → emenda', 'cracha: emenda → visor'],
      },
      'só as certificações': { celular: [], maior: [] },
    };
  })();

  for (const falta of NOMES)
    test(`${falta}: cada cordão começa e termina preso`, async ({ page }) => {
      await abrirNaLargura(page, DO_DESENHO);
      await montar(page, falta);
      const { celular, maior } = PONTAS[falta];

      expect(await cordoes(page)).toEqual(doProjeto({ celular, tablet: maior, desktop: maior }));
    });

  test('controle: acusa o cordão que não chega à argola nem ao crachá', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, ".sobre-cordao[data-cordao='peca'] { height: 10px !important }");

    expect((await cordoes(page))[0]).toMatch(/→ solta$/);
  });

  // Com a letra em 32 px no celular, a peça sobe para a linha de cima, e o cordão sai do trilho.
  test('com a letra grande no celular, o cordão da peça sai do trilho', async ({ page }) => {
    // Em inglês com 30 px em 360: "About" é mais largo que "Sobre", e a peça sobe antes.
    const [largura, idioma, raiz] = doProjeto<[number, string, string]>({
      celular: [360, 'pt', '32px'],
      tablet: [360, 'en', '30px'],
      desktop: [320, 'en', '32px'],
    });
    await abrirNaLargura(page, { celular: largura, tablet: largura, desktop: largura }, idioma);
    await mudarALetra(page, raiz);

    expect(await cordoes(page)).toEqual(['peca: trilho → visor', 'trilho: trilho → argola']);
  });
});

test.describe('nada transborda nem se cobre', () => {
  // Os cordões de cada arranjo, abaixo e a partir de 768 px. O reto só aparece quando a argola fica
  // embaixo do título.
  const CORDOES = {
    completo: [
      ['peca', 'trilho'],
      ['peca', 'cracha'],
    ],
    'sem texto e sem soft skills': [['peca'], ['peca']],
    'sem prêmio': [['peca'], ['peca', 'cracha']],
  };
  const semOReto = (pontas: string[]) =>
    pontas.map((ponta) => ponta.split(':')[0]).filter((nome) => nome !== 'reto');

  test('controle: acusa o cordão que some e o que perde a cor', async ({ page }) => {
    await abrirNaLargura(page, { celular: 520, tablet: 800, desktop: 1920 });
    await acrescentarRegra(page, "[data-cordao='peca'] { display: none !important }");
    const [abaixo, acima] = CORDOES.completo;

    expect(semOReto(await cordoes(page))).not.toEqual(
      doProjeto({ celular: abaixo, tablet: acima, desktop: acima }),
    );

    await acrescentarRegra(page, '.sobre-cordao { stroke: none !important }');
    await expect(cordoes(page)).rejects.toThrow('o cordão está sem cor');
  });

  // Os três arranjos que mudam o lugar das coisas.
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
            const caso = `${width} px, letra ${raiz}`;

            expect(await foraDoLugar(page), caso).toEqual([]);
            expect(await textosCobertos(page), caso).toEqual([]);
            const pontas = await cordoes(page);
            expect(semOReto(pontas), caso).toEqual(CORDOES[falta][width < 768 ? 0 : 1]);
            expect(pontas.join('; '), caso).not.toContain('solta');
            const vaos = await vaosDaFita(page);
            expect(vaos, caso).toHaveLength(falta === 'sem prêmio' ? 0 : 4);
            for (const vao of vaos) expect(vao, caso).toBeLessThanOrEqual(0);
          }
        }
      });

  // Do que vem antes (o título e a peça) ao título das certificações.
  const respiro = (pagina: Page) =>
    pagina.locator(SECAO).evaluate((secao) => {
      const antes = [...secao.querySelectorAll('h2, .sobre-peca')].map(
        (elemento) => elemento.getBoundingClientRect().bottom,
      );
      const depois = secao.querySelector('.sobre-titulo')?.getBoundingClientRect().top ?? NaN;
      return depois - Math.max(...antes);
    });

  test('só as certificações: o título delas não encosta no da seção', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await montar(page, 'só as certificações');
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });
        const caso = `${width} px, letra ${raiz}`;

        expect(await respiro(page), caso).toBeGreaterThanOrEqual(24);
        expect(await foraDoLugar(page), caso).toEqual([]);
      }
    }
  });

  test('controle: acusa as certificações coladas na abertura', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await montar(page, 'só as certificações');
    await acrescentarRegra(page, '.sobre-certificacoes { margin-top: 0 !important }');

    expect(await respiro(page)).toBeLessThan(24);
  });

  // As palavras das soft skills cortadas entre duas linhas: não transbordam, mas não se leem.
  const palavrasPartidas = (pagina: Page) =>
    pagina.locator('.sobre-qualidade').evaluateAll((nomes) =>
      nomes.flatMap((nome) => {
        const texto = nome.firstChild;
        if (!texto?.nodeValue) throw new Error('a soft skill está vazia');
        return [...texto.nodeValue.matchAll(/\S+/g)].flatMap(({ 0: palavra, index }) => {
          const trecho = document.createRange();
          trecho.setStart(texto, index);
          trecho.setEnd(texto, index + palavra.length);
          const linhas = new Set([...trecho.getClientRects()].map(({ top }) => Math.round(top)));
          return linhas.size > 1 ? [palavra] : [];
        });
      }),
    );

  test('as palavras das soft skills ficam inteiras com a letra grande', async ({ page }) => {
    const [idioma, larguras] = doProjeto<[string, readonly number[]]>({
      celular: ['pt', [320, 360, 412, 640, 767]],
      tablet: ['en', [768, 780, 800, 900, 1023]],
      desktop: ['pt', [768, 800, 1024, 1200, 1280, 1920]],
    });
    await page.goto(`${site()}/${idioma}/`);
    for (const raiz of ['16px', '20px', '22px', '24px', '32px']) {
      await mudarALetra(page, raiz);
      for (const width of larguras) {
        await page.setViewportSize({ width, height: 720 });

        expect(await palavrasPartidas(page), `${width} px, letra ${raiz}`).toEqual([]);
      }
    }
  });

  test('uma soft skill de palavra comprida fica inteira no celular', async ({ page }) => {
    const [width, raiz] = doProjeto<[number, string]>({
      celular: [320, '16px'],
      tablet: [360, '20px'],
      desktop: [400, '24px'],
    });
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}/pt/`);
    await mudarALetra(page, raiz);
    await page
      .locator('.sobre-qualidade')
      .first()
      .evaluate((nome) => (nome.textContent = 'Comprometimento'));

    expect(await palavrasPartidas(page)).toEqual([]);
  });

  test('controle: acusa a soft skill sem lugar para a palavra', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-qualidade { max-width: 60px }');

    expect(await palavrasPartidas(page)).toContain('Comunicação');
  });

  test('uma palavra longa quebra dentro do crachá, da legenda e do cartão', async ({ page }) => {
    await abrirNaLargura(page, { celular: 320, tablet: 768, desktop: 1024 });
    await page
      .locator(
        ':is(.sobre-faixa, .sobre-texto, .sobre-rotulo, .sobre-qualidade, .sobre-titulo-do-premio, .sobre-frase, .sobre-valor, .sobre-linha-do-emissor, .sobre-tema)',
      )
      .evaluateAll((lista) => {
        for (const texto of lista)
          texto.textContent = 'Infraestruturacomocodigoeobservabilidade'.repeat(3);
      });

    expect(await foraDoLugar(page)).toEqual([]);
    expect(await textosCobertos(page)).toEqual([]);
  });

  for (const [solta, regra, vao] of [
    ['do disco', '.sobre-disco { margin-top: 40px !important }', 1],
    ['da argola', '.sobre-argola { margin-top: -40px !important }', 0],
    ['do meio da argola', '.sobre-fita { margin-left: 0 !important }', 2],
    ['do meio do disco', '.sobre-disco { margin-left: 30px !important }', 3],
  ] as const)
    test(`controle: acusa a fita solta ${solta}`, async ({ page }) => {
      await abrirNaLargura(page, DO_DESENHO);
      await acrescentarRegra(page, regra);

      expect((await vaosDaFita(page))[vao]).toBeGreaterThan(0);
    });

  for (const [desenho, regra, texto] of [
    ['o furo', '.sobre-tema { padding-left: 0 !important }', 'APIs REST'],
    ['a chave', '.sobre-qualidade { margin-left: -40px !important }', 'Comunicação'],
    ['o corte do canto', '.sobre-canto { right: 60% !important; top: 30px !important }', /./],
  ] as const)
    test(`controle: acusa ${desenho} em cima do texto`, async ({ page }) => {
      await abrirNaLargura(page, DO_DESENHO);
      expect(await textosCobertos(page)).toEqual([]);
      await acrescentarRegra(page, regra);

      expect((await textosCobertos(page)).join('; ')).toMatch(texto);
    });

  // No celular, a régua não aparece.
  test('controle: acusa a régua em cima do texto', async ({ page }) => {
    await abrirNaLargura(page, { celular: 800, tablet: 768, desktop: 1280 });
    await acrescentarRegra(page, '.sobre-cartao { padding-top: 0 !important }');

    expect(await textosCobertos(page)).toContain('Testes automatizados');
  });

  test('controle: acusa o tema sem o furo', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-tema::before { content: none !important }');

    await expect(textosCobertos(page)).rejects.toThrow('o tema está sem o furo');
  });

  test('controle: acusa um texto em cima do outro', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-frase { margin-top: -20px !important }');

    expect((await foraDoLugar(page)).join()).toContain(' × 24 horas');
  });

  test('controle: acusa o texto que passa do crachá', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-texto { white-space: nowrap }');

    expect((await foraDoLugar(page)).join()).toContain('vaza: Texto fictício');
  });

  test('controle: acusa a medalha em cima do texto do prêmio', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-legenda { margin: -60px 0 0 -60px }');

    expect(await textosCobertos(page)).not.toEqual([]);
  });

  test('controle: acusa o cordão que passa pelo título', async ({ page }) => {
    await abrirNaLargura(page, { celular: 768, tablet: 800, desktop: 1024 });
    await acrescentarRegra(page, '.sobre { --sobre-argola: -84px !important }');

    expect(await textosCobertos(page)).toContain('Sobre mim');
  });
});

// Quanto falta (ou sobra) entre a linha que sai da peça ou de cada cartão e a borda de fora do trilho.
async function sobrasAteOTrilho(pagina: Page): Promise<number[]> {
  return pagina.locator('.sobre-peca, .sobre-cartao').evaluateAll((elementos) => {
    const trilho = document.querySelector('main [data-trilho]')?.getBoundingClientRect();
    return elementos.map((elemento) => {
      const linha = getComputedStyle(elemento, '::after');
      if (linha.content === 'none' || linha.backgroundColor === 'rgba(0, 0, 0, 0)') return NaN;
      // O left conta da borda de dentro do contorno.
      const inicio = elemento.getBoundingClientRect().left + elemento.clientLeft;
      return (trilho?.right ?? NaN) - (inicio + parseFloat(linha.left) + parseFloat(linha.width));
    });
  });
}

test.describe('ligação ao trilho (R-36)', () => {
  const TRACO = 3;

  test('a peça e o cartão de cada emissor chegam ao trilho', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await montar(page, 'dois emissores');
    const sobras = await sobrasAteOTrilho(page);

    expect(sobras).toHaveLength(3);
    for (const sobra of sobras) {
      expect(sobra).toBeGreaterThanOrEqual(-0.5);
      expect(sobra).toBeLessThanOrEqual(TRACO + 0.5);
    }
  });

  test('controle: acusa a linha que não chega ao trilho', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-cartao::after { width: 4px !important }');

    expect((await sobrasAteOTrilho(page))[1]).toBeGreaterThan(TRACO + 0.5);
  });

  test('controle: acusa a linha sem cor', async ({ page }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-cartao::after { background: transparent !important }');

    expect((await sobrasAteOTrilho(page))[1]).toBeNaN();
  });

  test('a peça aparece ligada, com o nome do idioma', async ({ page }) => {
    const [idioma, nome] = doProjeto({
      celular: ['pt', 'Autenticação com token JWT: libera ou barra a requisição'],
      tablet: ['en', 'Authentication with a JWT token: allows or blocks the request'],
      desktop: ['pt', 'Autenticação com token JWT: libera ou barra a requisição'],
    } as const);
    await page.goto(`${site()}/${idioma}/`);
    const peca = page.getByRole('img', { name: nome, exact: true });

    await expect(peca).toBeVisible();
    await expect(peca).toHaveAttribute('data-estado', 'ligada');
  });

  test('com dois emissores, a linha de cada um fica logo acima do cartão dele', async ({
    page,
  }) => {
    await abrirNaLargura(page, DO_DESENHO);
    await montar(page, 'dois emissores');
    const pares = await page.locator('.sobre-emissor').evaluateAll((emissores) =>
      emissores.map((emissor) => {
        const linha = emissor.querySelector('.sobre-linha-do-emissor')?.getBoundingClientRect();
        const cartao = emissor.querySelector('.sobre-cartao')?.getBoundingClientRect();
        return { linha: linha?.bottom ?? NaN, cartao: cartao?.top ?? NaN };
      }),
    );

    expect(pares).toHaveLength(2);
    for (const { linha, cartao } of pares) {
      expect(cartao).toBeGreaterThan(linha);
      expect(cartao - linha).toBeLessThan(24);
    }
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

// No alto contraste, os desenhos cujo traço ou preenchimento não é o do sistema: sumiriam no fundo
// forçado.
async function desenhosForaDoContraste(pagina: Page): Promise<string[]> {
  return pagina.locator(SECAO).evaluate((secao) => {
    const amostra = document.createElement('i');
    document.body.append(amostra);
    amostra.style.color = 'CanvasText';
    const doTexto = getComputedStyle(amostra).color;
    amostra.style.color = 'Canvas';
    const doFundo = getComputedStyle(amostra).color;
    amostra.remove();
    // O corpo claro da peça sob um traço claro, no tema escuro: o cadeado e a chave sumiriam.
    const corpos = [
      ...secao.querySelectorAll(
        '.autenticacao-corpo, .autenticacao-cadeado, .autenticacao-argola, .autenticacao-caixa-do-rotulo',
      ),
    ]
      .filter((corpo) => getComputedStyle(corpo).fill !== doFundo)
      .map((corpo) => corpo.getAttribute('class') ?? '?');
    const tracos = [
      ...secao.querySelectorAll(
        'svg[role="img"], .sobre-chave, .sobre-cordao, .sobre-fita, .sobre-disco, .sobre-canto-corte',
      ),
    ]
      .filter((desenho) => getComputedStyle(desenho).stroke !== doTexto)
      .map((desenho) => desenho.getAttribute('class') ?? '?');
    const escritos = [
      ...secao.querySelectorAll('.sobre-disco text, .sobre-regua text, .autenticacao-texto'),
    ]
      .filter((escrito) => getComputedStyle(escrito).fill !== doTexto)
      .map((escrito) => `texto de ${escrito.closest('svg')?.getAttribute('class')}`);
    const fundos = [
      ['.sobre-faixa', '::before'],
      ['.sobre-tema', '::before'],
      ['.sobre-peca', '::after'],
      ['.sobre-cartao', '::after'],
    ].flatMap(([seletor = '', pseudo = '']) => {
      const elemento = secao.querySelector(seletor);
      const desenho = elemento && getComputedStyle(elemento, pseudo);
      return desenho?.content !== 'none' && desenho?.backgroundColor === doTexto
        ? []
        : [`${seletor}${pseudo}`];
    });
    return [...tracos, ...corpos, ...escritos, ...fundos];
  });
}

test.describe('acessibilidade da seção', () => {
  test('no alto contraste, os desenhos ficam na cor do texto do sistema', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await abrirNaLargura(page, DO_DESENHO);

    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    await expect(page.locator('.sobre-disco')).toBeVisible();
    expect(await desenhosForaDoContraste(page)).toEqual([]);
  });

  test('controle: no alto contraste, acusa cada desenho com a cor da página', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, '.sobre-disco { stroke: #1b1512 !important }');
    await acrescentarRegra(page, '.autenticacao-cadeado { fill: #f0b323 !important }');
    await acrescentarRegra(page, '.sobre-disco-numero { fill: #1b1512 !important }');
    await acrescentarRegra(page, '.sobre-tema::before { background: #1b1512 !important }');

    expect(await desenhosForaDoContraste(page)).toEqual([
      'sobre-disco',
      'autenticacao-cadeado',
      'texto de sobre-disco',
      '.sobre-tema::before',
    ]);
  });

  const analisar = (pagina: Page) =>
    new AxeBuilder({ page: pagina }).include(SECAO).withTags(TAGS_DO_AXE).analyze();

  // O que está e o que não está na tela em cada caso, afirmado antes do axe.
  const PARTES = {
    texto: '.sobre-texto',
    acessos: '.sobre-acesso',
    premio: '.sobre-premio',
    link: '.sobre-premio a',
    cartao: '.sobre-cartao',
  };
  const NA_TELA: Record<NomeDaFalta, Record<keyof typeof PARTES, number>> = (() => {
    const tudo = { texto: 1, acessos: 5, premio: 1, link: 1, cartao: 1 };
    return {
      completo: tudo,
      'sem soft skills': { ...tudo, acessos: 0 },
      'sem texto': { ...tudo, texto: 0 },
      'sem texto e sem soft skills': { ...tudo, texto: 0, acessos: 0 },
      'prêmio sem link': { ...tudo, link: 0 },
      'sem prêmio': { ...tudo, premio: 0, link: 0 },
      'sem certificações': { ...tudo, cartao: 0 },
      'só as certificações': { texto: 0, acessos: 0, premio: 0, link: 0, cartao: 1 },
      'dois emissores': { ...tudo, cartao: 2 },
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
      tablet: '.sobre-liberado',
      desktop: '.sobre-linha-do-emissor',
    });
    await abrirNaLargura(page, DO_DESENHO);
    await acrescentarRegra(page, `${classe} { color: var(--borda-linha) }`);

    expect((await analisar(page)).violations.map(({ id }) => id)).toEqual(['color-contrast']);
  });
});

// A seção de habilidades no navegador (R-11), com as fixtures: as categorias e os itens nos dois
// idiomas, com e sem JavaScript; a grade de cada largura; nada que transborda, com a letra em 16, 20
// e 32 px e com o espaçamento da WCAG 1.4.12; o contraste, o alto contraste e o axe. Com a ilha: bagunçar,
// montar e escolher com mouse, toque e teclado, e o movimento reduzido. O HTML (section, h3, ul) é conferido em src/secoes/habilidades/Habilidades.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');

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

// Os scripts do site chegam vazios, e a folha, com as perguntas de scripting já respondidas, como em
// tests/tela/estrutura.spec.ts. A lista guarda os que chegaram vazios, para o teste provar que houve
// o que bloquear.
async function semJavaScript(pagina: Page): Promise<string[]> {
  const bloqueados: string[] = [];
  await pagina.route(`${site()}/**`, async (rota) => {
    const tipo = rota.request().resourceType();
    if (tipo === 'script') {
      bloqueados.push(new URL(rota.request().url()).pathname);
      return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    }
    if (tipo !== 'stylesheet') return rota.fallback();
    const resposta = await rota.fetch();
    const folha = await resposta.text();
    const body = folha.replaceAll(/\(scripting: ?enabled\)/g, '(width < 0px)');
    if (body === folha) throw new Error('a folha do site não pergunta por scripting');
    return rota.fulfill({ response: resposta, body });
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

const secao = (pagina: Page, nome: string) => pagina.getByRole('region', { name: nome });

// As fixtures: as categorias do conteúdo de exemplo, menos "Em breve", que não tem itens.
const CATEGORIAS = {
  pt: [
    'Linguagens',
    'Engenharia de Software',
    'Banco de Dados',
    'Frameworks',
    'Ferramentas e DevOps',
    'Metodologias Ágeis',
    'IA Aplicada',
    'Idiomas',
  ],
  en: [
    'Programming languages',
    'Software engineering',
    'Databases',
    'Frameworks',
    'Tools and DevOps',
    'Agile methods',
    'Applied AI',
    'Spoken languages',
  ],
} as const;

test.describe('categorias e itens (R-11)', () => {
  const casos = {
    celular: { caminho: '/pt/', idioma: 'pt', nome: 'Habilidades', comJavaScript: false },
    tablet: { caminho: '/en/', idioma: 'en', nome: 'Skills', comJavaScript: false },
    desktop: { caminho: '/en/', idioma: 'en', nome: 'Skills', comJavaScript: true },
  } as const;

  test('as categorias e todos os itens ficam à vista, na ordem do conteúdo', async ({ page }) => {
    const { caminho, idioma, nome, comJavaScript } = doProjeto<(typeof casos)[Tamanho]>(casos);
    const bloqueados = comJavaScript ? undefined : await semJavaScript(page);
    await page.goto(`${site()}${caminho}`, { waitUntil: 'load' });
    // Sem JavaScript, a página pediu scripts, e todos chegaram vazios.
    if (bloqueados) expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
    const habilidades = secao(page, nome);
    const categorias = habilidades.locator('section');

    await expect(habilidades.getByRole('heading', { level: 3 })).toHaveText([
      ...CATEGORIAS[idioma],
    ]);
    await expect(categorias.getByRole('listitem')).toHaveCount(27);
    for (const item of await categorias.getByRole('listitem').all())
      await expect(item).toBeVisible();
    await expect(habilidades.getByText(/Em breve|Coming soon/)).toHaveCount(0);
    // O lugar guardado para os botões só existe para quem vai ganhar os botões.
    for (const lugar of ['.habilidades-acao', '.habilidades-lugar-da-faixa'])
      await expect(habilidades.locator(lugar)).toHaveCSS(
        'display',
        comJavaScript ? 'block' : 'none',
      );
  });
});

// A posição de cada categoria na grade: a esquerda dela e se o nome está ao lado dos itens.
async function grade(pagina: Page) {
  return pagina.locator('.habilidades > section').evaluateAll((categorias) =>
    categorias.map((categoria) => {
      const nome = categoria.querySelector('h3')?.getBoundingClientRect();
      const itens = categoria.querySelector('li')?.getBoundingClientRect();
      if (!nome || !itens) throw new Error('categoria sem nome ou sem itens');
      return { x: Math.round(nome.x), aoLado: itens.x > nome.x, embaixo: itens.y >= nome.bottom };
    }),
  );
}

test.describe('a grade de cada largura (05-habilidades-parado)', () => {
  // As duas quebras do CSS, 600 e 1000 px, dos dois lados.
  test('o nome fica em cima dos itens no celular e no desktop, e ao lado no tablet', async ({
    page,
  }) => {
    const { larguras, colunas, ...lugar } = doProjeto({
      celular: { larguras: [360, 599], colunas: 1, aoLado: false, embaixo: true },
      tablet: { larguras: [600, 768, 999], colunas: 1, aoLado: true, embaixo: false },
      desktop: { larguras: [1000, 1280], colunas: 3, aoLado: false, embaixo: true },
    });
    await page.goto(`${site()}/pt/`);

    for (const width of larguras) {
      await page.setViewportSize({ width, height: 720 });
      const categorias = await grade(page);

      expect(categorias).toHaveLength(8);
      expect(new Set(categorias.map(({ x }) => x)).size, `colunas em ${width} px`).toBe(colunas);
      for (const { aoLado, embaixo } of categorias)
        expect({ aoLado, embaixo }, `${width} px`).toEqual(lugar);
    }
  });
});

// Os textos cujas letras passam da própria caixa, ou cuja caixa passa da categoria.
async function transbordam(pagina: Page): Promise<string[]> {
  return pagina.locator('.habilidades > section').evaluateAll((categorias) =>
    categorias.flatMap((categoria) => {
      const caixa = categoria.getBoundingClientRect();
      return [...categoria.querySelectorAll('h3, p, li')]
        .filter((texto) => {
          const trecho = document.createRange();
          trecho.selectNodeContents(texto);
          const dele = texto.getBoundingClientRect();
          return (
            trecho.getBoundingClientRect().right > dele.right + 0.5 ||
            dele.left < caixa.left - 0.5 ||
            dele.right > caixa.right + 0.5
          );
        })
        .map((texto) => texto.textContent ?? '?');
    }),
  );
}

test.describe('nada transborda', () => {
  test('uma palavra longa quebra dentro do item, com a letra em 16, 20 e 32 px', async ({
    page,
  }) => {
    const palavra = 'Infraestruturacomocodigoeobservabilidadedistribuida';
    await page.goto(`${site()}/pt/`);
    await page
      .locator('.habilidades li')
      .first()
      .evaluate((item, texto) => (item.textContent = texto), palavra);
    await expect(page.locator('.habilidades').getByText(palavra)).toBeVisible();
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });

        expect(await transbordam(page), `${width} px, letra ${raiz}`).toEqual([]);
      }
    }
  });

  // WCAG 1.4.12: https://www.w3.org/TR/WCAG22/#text-spacing
  test('com o espaçamento de texto da WCAG, nada passa da categoria', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }',
    );

    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 720 });
      expect(await transbordam(page), `${width} px`).toEqual([]);
    }
  });

  test('controle: acusa o texto que passa da caixa da categoria', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.habilidades h3 { white-space: nowrap; font-size: 9rem }');

    expect(await transbordam(page)).toContain('Engenharia de Software');
  });
});

test.describe('acessibilidade da seção', () => {
  test('a seção não tem violação do axe', async ({ page }) => {
    const [caminho, nome, width] = doProjeto({
      celular: ['/pt/', 'Habilidades', 360],
      tablet: ['/en/', 'Skills', 768],
      desktop: ['/pt/', 'Habilidades', 1280],
    } as const);
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}${caminho}`);
    await expect(secao(page, nome).getByRole('heading', { level: 3 })).toHaveCount(8);

    const { violations } = await new AxeBuilder({ page })
      .include('section[aria-labelledby="habilidades"]')
      .withTags(TAGS_DO_AXE)
      .analyze();

    expect(violations).toEqual([]);
  });

  // Os pares do design-system.md, "Contraste": texto comum pede 4,5 (WCAG 1.4.3).
  test('o texto de cada categoria se lê sobre a cor dela', async ({ page }) => {
    await page.goto(`${site()}/pt/`);

    const contrastes = await page.locator('.habilidades li:first-child').evaluateAll((itens) => {
      const luz = (cor: string) => {
        const [r = 0, g = 0, b = 0] = (cor.match(/\d+/g) ?? []).map((texto) => {
          const parte = Number(texto) / 255;
          return parte <= 0.04045 ? parte / 12.92 : ((parte + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return itens.map((item) => {
        const { color, backgroundColor } = getComputedStyle(item);
        const [clara = 0, escura = 0] = [luz(color), luz(backgroundColor)].sort((a, b) => b - a);
        return Number(((clara + 0.05) / (escura + 0.05)).toFixed(2));
      });
    });

    // Na ordem da página: cobalto, mostarda, verdete, sinal, cobalto claro, sinal claro, tinta e
    // verdete claro.
    expect(contrastes).toEqual([6.67, 9.55, 5.28, 4.93, 10.8, 12.01, 16.8, 12.93]);
  });

  test('no alto contraste, cada item continua com contorno', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(`${site()}/pt/`);

    const semContorno = await page.locator('.habilidades li').evaluateAll(
      (itens) =>
        itens.filter((item) => {
          const { borderTopWidth, borderTopColor, backgroundColor } = getComputedStyle(item);
          return borderTopWidth !== '2px' || borderTopColor === backgroundColor;
        }).length,
    );

    expect(semContorno).toBe(0);
  });
});

// A partir daqui, a seção com a ilha montada.
const botao = (pagina: Page, nome: string) =>
  pagina.locator('.secao:has(#habilidades)').getByRole('button', { name: nome, exact: true });

async function abrirMontada(pagina: Page, idioma: 'pt' | 'en' = 'pt'): Promise<void> {
  await pagina.goto(`${site()}/${idioma}/#habilidades`);
  await expect(botao(pagina, idioma === 'pt' ? 'Bagunçar' : 'Mess it up')).toBeVisible();
}

interface Peca {
  nome: string;
  x: number;
  y: number;
  direita: number;
  embaixo: number;
  /** Quanto os cantos do retângulo medido passam da peça, que é redonda, mais 1 px da conta. */
  folga: number;
}
/** Onde cada peça está na seção, em px inteiros. */
const pecas = (pagina: Page) =>
  pagina.locator('.secao:has(#habilidades)').evaluate((secao): Peca[] => {
    const daSecao = secao.getBoundingClientRect();
    return [...secao.querySelectorAll('li')].map((item) => {
      const { left, top, right, bottom } = item.getBoundingClientRect();
      const { a, b } = new DOMMatrix(getComputedStyle(item).transform);
      return {
        folga: Math.ceil((item.offsetHeight / 2) * (Math.abs(a) + Math.abs(b) - 1) + 1),
        nome: item.textContent ?? '',
        x: Math.round(left - daSecao.left),
        y: Math.round(top - daSecao.top),
        direita: Math.round(right - daSecao.left),
        embaixo: Math.round(bottom - daSecao.top),
      };
    });
  });

// As peças fora do lugar delas.
const forasDoLugar = (pagina: Page) => pagina.locator('.habilidades li[style*="translate"]');

/** Espera as peças saírem do lugar e pararem: duas leituras seguidas iguais. */
async function pecasParadas(pagina: Page): Promise<Peca[]> {
  await expect(forasDoLugar(pagina)).not.toHaveCount(0);
  let antes: Peca[] = [];
  let agora: Peca[] = [];
  await expect(async () => {
    [antes, agora] = [agora, await pecas(pagina)];
    expect(agora).toEqual(antes);
  }).toPass({ intervals: [300], timeout: 15_000 });
  return agora;
}

const tamanhoDaSecao = (pagina: Page) =>
  pagina
    .locator('.secao:has(#habilidades)')
    .evaluate(({ clientWidth, clientHeight }) => ({ clientWidth, clientHeight }));

test.describe('a ilha monta sem mexer a página', () => {
  test('as peças e o tamanho da seção são os mesmos antes e depois', async ({ page }) => {
    // Primeiro sem o arquivo da ilha; depois, com ele.
    let segurar = true;
    await page.route(/Habilidades\.ilha/, (rota) => (segurar ? undefined : rota.fallback()));
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => document.fonts.ready);
    const [semIlha, tamanho] = [await pecas(page), await tamanhoDaSecao(page)];
    await expect(botao(page, 'Bagunçar')).toHaveCount(0);

    segurar = false;
    await abrirMontada(page);
    // A página inteira outra vez, numa visita nova. Num reload(), o WebKit devolve a rolagem que
    // gravou, e ele grava com atraso: a página podia voltar ao topo, longe da seção, e a ilha não
    // era pedida (#229).
    await page.goto('about:blank');
    await abrirMontada(page);

    expect(await pecas(page)).toEqual(semIlha);
    expect(await tamanhoDaSecao(page)).toEqual(tamanho);
  });
});

test.describe('bagunçar e montar', () => {
  test('as peças caem dentro da seção, e o mesmo botão as devolve ao lugar', async ({ page }) => {
    await abrirMontada(page);
    const [montadas, ordem] = [
      await pecas(page),
      await page.locator('.habilidades li').allTextContents(),
    ];

    await botao(page, 'Bagunçar').click();
    const caidas = await pecasParadas(page);

    const { clientWidth, clientHeight } = await tamanhoDaSecao(page);
    const deFora = caidas.filter(
      ({ x, direita, embaixo, folga }) =>
        x < -folga || direita > clientWidth + folga || embaixo > clientHeight - 3 + folga,
    );
    expect(deFora, 'peças fora da caixa').toEqual([]);
    // A pilha está no chão, em cima do traço de 3 px, e não parada no ar.
    const maisBaixa = Math.max(...caidas.map(({ embaixo, folga }) => embaixo - folga + 1));
    expect(Math.abs(maisBaixa - (clientHeight - 3)), 'do chão').toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    // Para o leitor de tela, nada mudou de ordem.
    await expect(page.locator('.habilidades li')).toHaveText(ordem);

    await botao(page, 'Montar tudo').click();
    await expect(forasDoLugar(page)).toHaveCount(0);
    expect(await pecas(page)).toEqual(montadas);
  });

  // Uma peça pode parar em cima do lugar de um nome que saiu da vista.
  test('com as peças no chão, o nome escondido de uma categoria não barra o mouse', async ({
    page,
  }) => {
    await abrirMontada(page);
    const queBarram = () =>
      page.locator('.habilidades-nome').evaluateAll((nomes) =>
        nomes
          .filter((nome) => {
            nome.scrollIntoView({ block: 'center', behavior: 'instant' });
            const { x, y, width, height } = nome.getBoundingClientRect();
            return document.elementsFromPoint(x + width / 2, y + height / 2).includes(nome);
          })
          .map((nome) => nome.textContent),
      );
    expect(await queBarram(), 'controle: montada, o mouse encontra os nomes').toEqual(
      CATEGORIAS.pt,
    );

    await botao(page, 'Bagunçar').click();
    await pecasParadas(page);

    expect(await queBarram()).toEqual([]);
  });

  test('com o mouse, uma peça solta pode ser arrastada', async ({ page }) => {
    await abrirMontada(page);
    await botao(page, 'Bagunçar').click();
    await pecasParadas(page);
    const java = page.locator('.habilidades li').first();
    await java.hover();
    const antes = await java.boundingBox();
    if (!antes) throw new Error('a peça não está na página');
    const [x, y] = [antes.x + antes.width / 2, antes.y + antes.height / 2];

    await page.mouse.down();
    await page.mouse.move(x + 40, y - 120, { steps: 5 });

    await expect.poll(async () => (await java.boundingBox())?.y).toBeLessThan(antes.y - 80);
    await page.mouse.up();
  });
});

test.describe('escolher uma categoria', () => {
  // A mais cheia, na tela mais estreita: é onde a fileira do alto e a pilha ficam mais perto.
  test('as peças dela ficam em cima, embaixo do nome, e longe das outras', async ({ page }) => {
    const width = doProjeto({ celular: 320, tablet: 768, desktop: 1000 });
    await page.setViewportSize({ width, height: 720 });
    await abrirMontada(page, 'en');

    await botao(page, 'Applied AI').click();
    const paradas = await pecasParadas(page);

    await expect(botao(page, 'Applied AI')).toHaveAttribute('aria-pressed', 'true');
    const nome = page.locator('.habilidades-destaque');
    await expect(nome).toHaveText('Applied AI');
    const DA_IA = await page
      .locator('.habilidades section')
      .filter({ hasText: 'LLMs' })
      .getByRole('listitem')
      .allTextContents();
    const escolhidas = paradas.filter((peca) => DA_IA.includes(peca.nome));
    const outras = paradas.filter((peca) => !DA_IA.includes(peca.nome));
    expect(escolhidas).toHaveLength(8);
    await expect(botao(page, 'Build it all')).toBeVisible();
    await expect(secao(page, 'Skills').getByRole('group', { name: 'Categories' })).toBeVisible();
    // Em fileiras: nenhuma passa da tela, nem fica em cima de outra.
    for (const { x, direita } of escolhidas) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(direita).toBeLessThanOrEqual(width);
    }
    const juntas = escolhidas.flatMap((p, i) =>
      escolhidas
        .slice(i + 1)
        .filter((q) => p.x < q.direita && q.x < p.direita && p.y < q.embaixo && q.y < p.embaixo),
    );
    expect(juntas).toEqual([]);
    const nomeAte = await nome.evaluate(
      (elemento) => (elemento as HTMLElement).offsetTop + (elemento as HTMLElement).offsetHeight,
    );
    expect(Math.min(...escolhidas.map(({ y }) => y))).toBeGreaterThanOrEqual(Math.floor(nomeAte));
    expect(Math.min(...outras.map(({ y }) => y))).toBeGreaterThan(
      Math.max(...escolhidas.map(({ embaixo }) => embaixo)),
    );
  });

  test('só com o teclado, escolhe, e a escolhida de novo monta tudo', async ({ page }) => {
    await abrirMontada(page);
    const montadas = await pecas(page);
    const frameworks = botao(page, 'Frameworks');

    await frameworks.focus();
    await page.keyboard.press('Enter');
    await expect(frameworks).toHaveAttribute('aria-pressed', 'true');
    await expect(botao(page, 'Montar tudo')).toBeVisible();

    await page.keyboard.press('Space');
    await expect(frameworks).toHaveAttribute('aria-pressed', 'false');
    await expect(botao(page, 'Bagunçar')).toBeVisible();
    await expect(forasDoLugar(page)).toHaveCount(0);
    expect(await pecas(page)).toEqual(montadas);
  });

  test('o leitor de tela recebe os botões, com a escolhida ligada, e a lista na ordem de sempre', async ({
    page,
  }) => {
    await abrirMontada(page);

    await botao(page, 'Frameworks').click();

    await expect(secao(page, 'Habilidades')).toMatchAriaSnapshot(`
      - heading "Habilidades" [level=2]
      - button "Montar tudo"
      - group "Categorias":
        - button "Linguagens"
        - button "Engenharia de Software"
        - button "Banco de Dados"
        - button "Frameworks" [pressed]
      - heading "Linguagens" [level=3]
      - list:
        - listitem: Java
        - listitem: TypeScript
        - listitem: SQL
        - listitem: HTML
        - listitem: CSS
      - heading "Engenharia de Software" [level=3]
    `);
  });

  test('com uma categoria escolhida, a seção não tem violação do axe', async ({ page }) => {
    await abrirMontada(page);
    await botao(page, 'Engenharia de Software').click();
    await pecasParadas(page);

    const { violations } = await new AxeBuilder({ page })
      .include('section[aria-labelledby="habilidades"]')
      .withTags(TAGS_DO_AXE)
      .analyze();

    expect(violations).toEqual([]);
  });

  test('no alto contraste, a escolhida continua diferente das outras', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await abrirMontada(page);
    await botao(page, 'Frameworks').click();
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    const fundo = (nome: string) =>
      botao(page, nome).evaluate((elemento) => getComputedStyle(elemento).backgroundColor);

    expect(await fundo('Frameworks')).not.toBe(await fundo('Linguagens'));
  });

  test('no alto contraste escuro, o anel do foco se vê também na escolhida', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await abrirMontada(page);
    const frameworks = botao(page, 'Frameworks');
    await frameworks.focus();
    await page.keyboard.press('Enter');
    await expect(frameworks).toHaveAttribute('aria-pressed', 'true');

    const { anel, estilo, ...sistema } = await frameworks.evaluate((elemento) => {
      const doSistema = (cor: string) => {
        const amostra = document.createElement('span');
        amostra.style.setProperty('forced-color-adjust', 'none');
        amostra.style.color = cor;
        elemento.append(amostra);
        const { color } = getComputedStyle(amostra);
        amostra.remove();
        return color;
      };
      const { outlineColor, outlineStyle } = getComputedStyle(elemento);
      return {
        anel: outlineColor,
        estilo: outlineStyle,
        destaque: doSistema('Highlight'),
        fundo: doSistema('Canvas'),
      };
    });

    // A cor que o sistema usa para o anel dos outros botões, que se vê no fundo dele.
    expect(estilo).toBe('solid');
    expect(anel).toBe(sistema.destaque);
    expect(anel).not.toBe(sistema.fundo);
  });

  test('com poucas categorias, o nome e a fileira da escolhida cabem na seção', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.habilidades-categoria:nth-child(n + 2) { display: none; }');
    await page.locator('.secao:has(#habilidades)').scrollIntoViewIfNeeded();

    await botao(page, 'Linguagens').click();
    const visiveis = (await pecasParadas(page)).filter(({ x, direita }) => direita > x);

    expect(visiveis).toHaveLength(5);
    const { clientHeight } = await tamanhoDaSecao(page);
    // Sobra lugar embaixo para uma fileira de peças soltas.
    expect(Math.max(...visiveis.map(({ embaixo }) => embaixo))).toBeLessThan(clientHeight - 35);
  });
});

test.describe('o passeio do bot', () => {
  test('espera com o mouse na faixa, e continua quando ele sai', async ({ page }) => {
    await abrirMontada(page);
    await botao(page, 'Linguagens').hover();
    const pisado = page.locator('.habilidades-botao[data-com-o-bot]');
    const onde = await pisado.textContent();

    // Mais que dois passos do passeio, que são de 1,7 s.
    await page.waitForTimeout(3600);
    await expect(pisado).toHaveText(onde ?? '');

    await page.locator('.habilidades li').first().hover();
    await expect(pisado).not.toHaveText(onde ?? '');
  });
});

test.describe('girar o aparelho com tudo bagunçado', () => {
  test('as peças caem de novo na largura nova, sem uma em cima da outra', async ({ page }) => {
    const [antes, depois] = doProjeto({
      celular: [740, 360],
      tablet: [1280, 768],
      desktop: [1920, 1000],
    } as const);
    await page.setViewportSize({ width: antes, height: 800 });
    await abrirMontada(page);
    await botao(page, 'Bagunçar').click();
    await pecasParadas(page);

    await page.setViewportSize({ width: depois, height: 800 });
    // As seções de cima mudam de altura, e esta pode sair da tela. As peças só caem com ela à vista.
    await page.locator('.secao:has(#habilidades)').scrollIntoViewIfNeeded();
    const caidas = await pecasParadas(page);

    // Duas peças no mesmo ponto: o defeito que havia quando elas partiam de fora da parede nova.
    const meios = caidas.map(({ x, y, direita, embaixo }) => [
      (x + direita) / 2,
      (y + embaixo) / 2,
    ]);
    const juntas = meios.flatMap(([x = 0, y = 0], i) =>
      meios
        .slice(i + 1)
        .filter(([outroX = 0, outroY = 0]) => Math.hypot(x - outroX, y - outroY) < 15),
    );
    expect(juntas).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
});

test.describe('com o toque', () => {
  test.use({ hasTouch: true });

  test('bagunça, escolhe e monta', async ({ page }) => {
    await abrirMontada(page);

    await botao(page, 'Bagunçar').tap();
    await expect(page.locator('.habilidades')).toHaveAttribute('data-baguncada', 'true');

    await botao(page, 'Idiomas').tap();
    await expect(page.locator('.habilidades-destaque')).toHaveText('Idiomas');

    await botao(page, 'Montar tudo').tap();
    await expect(page.locator('.habilidades')).not.toHaveAttribute('data-baguncada');
  });
});

test.describe('com movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('fica a lista inteira, montada e sem botões', async ({ page }) => {
    const montou = page.waitForResponse(/Habilidades\.ilha/);
    await page.goto(`${site()}/pt/#habilidades`);
    await montou;
    await expect(page.locator('.habilidades-faixa')).toHaveCount(1);

    await expect(secao(page, 'Habilidades').getByRole('button')).toHaveCount(0);
    for (const item of await page.locator('.habilidades li').all())
      await expect(item).toBeVisible();
  });

  test('pedido no meio da bagunça, devolve tudo ao lugar', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${site()}/pt/#habilidades`);
    await expect(page.locator('.habilidades-faixa')).toHaveCount(1);
    const montadas = await pecas(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await botao(page, 'Bagunçar').click();
    expect(await pecasParadas(page)).not.toEqual(montadas);

    await page.emulateMedia({ reducedMotion: 'reduce' });

    expect(await pecas(page)).toEqual(montadas);
    await expect(secao(page, 'Habilidades').getByRole('heading', { level: 3 }).first()).toHaveCSS(
      'opacity',
      '1',
    );
  });
});

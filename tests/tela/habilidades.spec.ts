// A seção de habilidades no navegador (R-11, 2A), com as fixtures: as categorias, os itens e a
// contagem nos dois idiomas, com e sem JavaScript; a grade sem buraco em cada largura, com a letra
// em 16, 20 e 32 px; as peças CI e Contêiner sem cobrir texto; o alto contraste e o axe no estado
// da seção. O HTML (section, h3, ul, enfeite fora do leitor de tela) é conferido em
// src/secoes/habilidades/Habilidades.test.tsx, e a regra da grade, em bancada.test.ts.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;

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
  tablet: [768, 1023],
  desktop: [1024, 1280, 1920],
} as const;
const LETRAS = ['16px', '20px', '32px'] as const;

// Os scripts do site chegam vazios, como em tests/tela/estrutura.spec.ts.
async function semJavaScript(pagina: Page): Promise<void> {
  await pagina.route(`${site()}/**`, (rota) =>
    rota.request().resourceType() === 'script'
      ? rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
      : rota.fallback(),
  );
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

// As fixtures: as categorias da tela 2A, menos "Em breve", que não tem itens.
const CATEGORIAS = {
  pt: [
    ['Linguagens', '5 itens'],
    ['Engenharia de Software', '3 itens'],
    ['Banco de Dados', '2 itens'],
    ['Frameworks', '2 itens'],
    ['Ferramentas e DevOps', '4 itens'],
    ['Metodologias Ágeis', '1 item'],
    ['IA Aplicada', '8 itens'],
    ['Idiomas', '2 itens'],
  ],
  en: [
    ['Programming languages', '5 items'],
    ['Software engineering', '3 items'],
    ['Databases', '2 items'],
    ['Frameworks', '2 items'],
    ['Tools and DevOps', '4 items'],
    ['Agile methods', '1 item'],
    ['Applied AI', '8 items'],
    ['Spoken languages', '2 items'],
  ],
} as const;

test.describe('categorias e itens (R-11)', () => {
  const casos = {
    celular: { caminho: '/pt/', idioma: 'pt', nome: 'Habilidades', comJavaScript: false },
    tablet: { caminho: '/en/', idioma: 'en', nome: 'Skills', comJavaScript: false },
    desktop: { caminho: '/en/', idioma: 'en', nome: 'Skills', comJavaScript: true },
  } as const;

  test('as categorias, a contagem e todos os itens ficam à vista, na ordem do conteúdo', async ({
    page,
  }) => {
    const { caminho, idioma, nome, comJavaScript } = doProjeto<(typeof casos)[Tamanho]>(casos);
    if (!comJavaScript) await semJavaScript(page);
    await page.goto(`${site()}${caminho}`);
    const habilidades = secao(page, nome);
    const modulos = habilidades.locator('section');

    await expect(habilidades.getByRole('heading', { level: 3 })).toHaveText(
      CATEGORIAS[idioma].map(([categoria]) => categoria),
    );
    await expect(modulos.locator('[data-contagem]')).toHaveText(
      CATEGORIAS[idioma].map(([, contagem]) => contagem),
    );
    await expect(modulos.getByRole('listitem')).toHaveCount(27);
    for (const item of await modulos.getByRole('listitem').all()) await expect(item).toBeVisible();
    await expect(habilidades.getByText(/Em breve|Coming soon/)).toHaveCount(0);
  });

  test('a rede mostra a marca curta abaixo de 768 px e a longa acima', async ({ page }) => {
    const [width, marca] = doProjeto({
      celular: [360, 'em rede'],
      tablet: [768, 'ligados em rede'],
      desktop: [1280, 'ligados em rede'],
    } as const);
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}/pt/`);
    const contagem = page.locator('[data-rede] .habilidades-contagem');

    await expect(contagem).toHaveText(new RegExp(`^8 itens · ${marca}$`, 'i'), {
      useInnerText: true,
    });
  });
});

// Cada célula da grade, no meio, cai dentro de algum módulo: a grade não tem buraco.
async function celulasVazias(pagina: Page): Promise<string[]> {
  return pagina.locator('.habilidades-bancada').evaluate((bancada) => {
    const estilo = getComputedStyle(bancada);
    const medidas = (valor: string) => valor.split(' ').map(parseFloat);
    const caixa = bancada.getBoundingClientRect();
    const vaoX = parseFloat(estilo.columnGap) || 0;
    const vaoY = parseFloat(estilo.rowGap) || 0;
    const centros = (tamanhos: number[], inicio: number, vao: number) => {
      let posicao = inicio;
      return tamanhos.map((tamanho) => {
        const centro = posicao + tamanho / 2;
        posicao += tamanho + vao;
        return centro;
      });
    };
    const xs = centros(medidas(estilo.gridTemplateColumns), caixa.left, vaoX);
    const ys = centros(medidas(estilo.gridTemplateRows), caixa.top, vaoY);
    const modulos = [...bancada.children].map((modulo) => modulo.getBoundingClientRect());
    return ys.flatMap((y, linha) =>
      xs
        .filter(
          (x) => !modulos.some((m) => m.left <= x && x <= m.right && m.top <= y && y <= m.bottom),
        )
        .map((x) => `linha ${linha + 1}, x ${Math.round(x)}`),
    );
  });
}

test.describe('grade da bancada (2A)', () => {
  test('a grade não tem buraco em nenhuma largura, com a letra em 16, 20 e 32 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });

        expect(await celulasVazias(page), `${width} px, letra ${raiz}`).toEqual([]);
      }
    }
  });

  test('o número de colunas é o da largura: uma, duas e três', async ({ page }) => {
    const [width, colunas] = doProjeto({
      celular: [767, 1],
      tablet: [1023, 2],
      desktop: [1024, 3],
    } as const);
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}/pt/`);
    const lidas = await page
      .locator('.habilidades-bancada')
      .evaluate((bancada) => getComputedStyle(bancada).gridTemplateColumns.split(' ').length);

    expect(lidas).toBe(colunas);
  });

  test('controle: acusa o buraco de um módulo fora do lugar', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 768, desktop: 1280 }),
      height: 720,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.habilidades-bancada { grid-auto-flow: row }');
    await acrescentarRegra(page, '.habilidades-modulo:first-child { grid-column-start: 2 }');

    expect(await celulasVazias(page)).not.toEqual([]);
  });
});

test.describe('peças da seção (R-36)', () => {
  type Caixa = { nome: string; x: number; y: number; largura: number; altura: number };
  const caixas = (pagina: Page, seletor: string): Promise<Caixa[]> =>
    pagina.locator(seletor).evaluateAll((elementos) =>
      elementos.map((elemento) => {
        const { x, y, width, height } = elemento.getBoundingClientRect();
        const nome = elemento instanceof SVGElement ? 'peça' : (elemento.textContent ?? '');
        return { nome, x, y, largura: width, altura: height };
      }),
    );
  const cruzamentos = (a: Caixa[], b: Caixa[], folga: number) =>
    a.flatMap((uma) =>
      b
        .filter(
          (outra) =>
            uma.x < outra.x + outra.largura + folga &&
            outra.x - folga < uma.x + uma.largura &&
            uma.y < outra.y + outra.altura + folga &&
            outra.y - folga < uma.y + uma.altura,
        )
        .map((outra) => `${uma.nome} × ${outra.nome}`),
    );
  const PECAS = '#habilidades ~ * svg[role="img"]';
  const TEXTOS = 'section[aria-labelledby="habilidades"] :is(h2, h3, p, li)';

  test('as peças CI e Contêiner aparecem com o nome do idioma', async ({ page }) => {
    const [caminho, nomes] = doProjeto({
      celular: ['/pt/', ['CI: testa, gera o build e publica', 'Contêiner Docker: onde a API roda']],
      tablet: ['/en/', ['CI: tests, builds and publishes', 'Docker container: where the API runs']],
      desktop: ['/pt/', ['CI: testa, gera o build e publica', 'Contêiner Docker: onde a API roda']],
    } as const);
    await page.goto(`${site()}${caminho}`);

    for (const nome of nomes) await expect(page.getByRole('img', { name: nome })).toBeVisible();
  });

  test('as peças não cobrem texto nem o anel do foco do título, com a letra em 16, 20 e 32 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });
        const pecas = await caixas(page, PECAS);

        expect(pecas).toHaveLength(2);
        expect(
          cruzamentos(pecas, await caixas(page, TEXTOS), ANEL),
          `${width} px, letra ${raiz}`,
        ).toEqual([]);
      }
    }
  });

  test('controle: acusa a peça em cima do título', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '.habilidades-pecas { position: absolute; top: var(--espaco-8); left: 0 }',
    );
    await acrescentarRegra(page, '.inicio-secao { position: relative }');

    expect(cruzamentos(await caixas(page, PECAS), await caixas(page, TEXTOS), ANEL)).toContain(
      'peça × Habilidades',
    );
  });
});

test.describe('acessibilidade da seção', () => {
  test('no alto contraste, os itens e o contorno dos módulos continuam à vista', async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 1280 }),
      height: 720,
    });
    await page.goto(`${site()}/pt/`);
    const item = page.locator('.habilidades-item').first();
    const modulo = page.locator('.habilidades-modulo').first();
    await expect(item).toBeVisible();
    const [texto, fundo, contorno] = await item.evaluate((elemento) => {
      const estilo = getComputedStyle(elemento);
      return [estilo.color, estilo.backgroundColor, estilo.borderTopStyle];
    });

    expect(texto).not.toBe(fundo);
    expect(contorno).toBe('solid');
    expect(await modulo.evaluate((elemento) => getComputedStyle(elemento).borderTopStyle)).toBe(
      'solid',
    );
  });

  test('a seção não tem violação do axe', async ({ page }) => {
    const [caminho, nome, width] = doProjeto({
      celular: ['/pt/', 'Habilidades', 360],
      tablet: ['/en/', 'Skills', 768],
      desktop: ['/pt/', 'Habilidades', 1280],
    } as const);
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}${caminho}`);
    await expect(secao(page, nome).getByRole('heading', { level: 3 })).toHaveCount(8);
    await expect(page.locator('[data-rede] .habilidades-item').first()).toBeVisible();

    const { violations } = await new AxeBuilder({ page })
      .include('section[aria-labelledby="habilidades"]')
      .withTags(TAGS_DO_AXE)
      .analyze();

    expect(violations).toEqual([]);
  });
});

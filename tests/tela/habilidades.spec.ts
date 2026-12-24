// A seção de habilidades no navegador (R-11), com as fixtures: as categorias e os itens nos dois
// idiomas, com e sem JavaScript; a grade de cada largura; nada que transborda, com a letra em 16, 20
// e 32 px e com o espaçamento da WCAG 1.4.12; o contraste, o alto contraste e o axe. O HTML (section, h3, ul) é conferido em src/secoes/habilidades/Habilidades.test.tsx.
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

// Os scripts do site chegam vazios, como em tests/tela/estrutura.spec.ts. A lista guarda os
// que chegaram vazios, para o teste provar que houve o que bloquear.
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
  test('o nome fica em cima dos itens no celular e no desktop, e ao lado no tablet', async ({
    page,
  }) => {
    const esperado = doProjeto({
      celular: { colunas: 1, aoLado: false, embaixo: true },
      tablet: { colunas: 1, aoLado: true, embaixo: false },
      desktop: { colunas: 3, aoLado: false, embaixo: true },
    });
    await page.goto(`${site()}/pt/`);

    const categorias = await grade(page);

    expect(categorias).toHaveLength(8);
    expect(new Set(categorias.map(({ x }) => x)).size, 'colunas').toBe(esperado.colunas);
    for (const { aoLado, embaixo } of categorias)
      expect({ aoLado, embaixo }).toEqual({ aoLado: esperado.aoLado, embaixo: esperado.embaixo });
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

// A seção de habilidades no navegador (R-11), com as fixtures: as categorias, os itens e a contagem
// nos dois idiomas, com e sem JavaScript; nada que transborda, com a letra em 16, 20 e 32 px; e o
// axe. O HTML (section, h3, ul) é conferido em src/secoes/habilidades/Habilidades.test.tsx.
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
  tablet: [768, 1023],
  desktop: [1024, 1280, 1920],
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
    const bloqueados = comJavaScript ? undefined : await semJavaScript(page);
    await page.goto(`${site()}${caminho}`, { waitUntil: 'load' });
    // Sem JavaScript, a página pediu scripts, e todos chegaram vazios.
    if (bloqueados) expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
    const habilidades = secao(page, nome);
    const categorias = habilidades.locator('section');

    await expect(habilidades.getByRole('heading', { level: 3 })).toHaveText(
      CATEGORIAS[idioma].map(([categoria]) => categoria),
    );
    await expect(categorias.locator('[data-contagem]')).toHaveText(
      CATEGORIAS[idioma].map(([, contagem]) => contagem),
    );
    await expect(categorias.getByRole('listitem')).toHaveCount(27);
    for (const item of await categorias.getByRole('listitem').all())
      await expect(item).toBeVisible();
    await expect(habilidades.getByText(/Em breve|Coming soon/)).toHaveCount(0);
  });

  test('o leitor de tela recebe a contagem com a marca da rede', async ({ page }) => {
    const [idioma, texto] = doProjeto({
      celular: ['pt', '8 itens · ligados em rede'],
      tablet: ['en', '8 items · linked in a network'],
      desktop: ['pt', '8 itens · ligados em rede'],
    } as const);
    await page.goto(`${site()}/${idioma}/`);

    await expect(
      page.locator('.habilidades-contagem').filter({ hasText: '·' }),
    ).toMatchAriaSnapshot(`- paragraph: ${texto}`);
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
});

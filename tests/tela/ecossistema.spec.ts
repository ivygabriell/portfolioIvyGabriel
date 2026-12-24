// O ecossistema no navegador (R-37), com as fixtures, que têm dois projetos no caminho e o do
// método. Parado: o mapa e as frases à vista, nada que se cobre, o alto contraste e o axe. O HTML é
// conferido em src/secoes/ecossistema/Ecossistema.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
const SECAO = 'section[aria-labelledby="ecossistema"]';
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

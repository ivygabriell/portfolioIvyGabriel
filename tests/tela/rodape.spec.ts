// O rodapé no navegador (R-06), com as fixtures: a volta ao topo com a decolagem, sem JavaScript e
// com movimento reduzido; o bot, que não cobre nada; e o axe. O HTML é conferido em
// src/paginas/Rodape.test.tsx, e a decolagem, em src/secoes/rodape/Rodape.ilha.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 4 px.
const ANEL = 7;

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

const rodape = (pagina: Page) => pagina.getByRole('contentinfo');
const voltar = (pagina: Page) => rodape(pagina).getByRole('link', { name: 'Voltar ao topo' });
const nome = (pagina: Page) => pagina.getByRole('heading', { level: 1 });
const rolagem = (pagina: Page) => pagina.evaluate(() => window.scrollY);

// Os scripts do site chegam vazios. A lista prova que houve o que bloquear.
async function semJavaScript(pagina: Page): Promise<string[]> {
  const bloqueados: string[] = [];
  await pagina.route(`${site()}/**`, (rota) => {
    if (rota.request().resourceType() !== 'script') return rota.fallback();
    bloqueados.push(rota.request().url());
    return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });
  return bloqueados;
}

async function irAoRodape(pagina: Page): Promise<void> {
  await pagina.goto(`${site()}/pt/`);
  await pagina.evaluate(() => document.fonts.ready);
  await voltar(pagina).scrollIntoViewIfNeeded();
  await expect.poll(() => rolagem(pagina)).toBeGreaterThan(200);
}

// Uma regra a mais na folha do site, pelo CSSOM: um <style> novo a CSP bloquearia.
async function acrescentarRegra(pagina: Page, regra: string): Promise<void> {
  await pagina.evaluate((texto) => {
    const folha = document.styleSheets[0];
    if (!folha) throw new Error('a página não tem a folha do site');
    folha.insertRule(texto, folha.cssRules.length);
  }, regra);
}

// A ilha montou, e o rodapé está na tela, com o ponteiro longe do link.
async function esperarOsPulinhos(pagina: Page): Promise<void> {
  await pagina.mouse.move(1, 1);
  await irAoRodape(pagina);
  await expect(voltar(pagina)).toHaveAttribute('data-pulando', 'true');
}

interface Quadro {
  fase: string | undefined;
  cor: string;
  rolagem: number;
  /** O meio do bot, em px do alto da tela. */
  meio: number;
}

// Anota cada quadro da página, até o teste pedir a lista.
async function anotarOsQuadros(pagina: Page): Promise<() => Promise<Quadro[]>> {
  const lista = await pagina.evaluateHandle(() => {
    const quadros: Quadro[] = [];
    const link = document.querySelector<HTMLElement>('footer a[href="#topo"]');
    const bot = link?.querySelector('[data-bot]');
    if (!link || !bot) throw new Error('sem o link ou o bot');
    requestAnimationFrame(function anotar() {
      const { top, bottom } = bot.getBoundingClientRect();
      quadros.push({
        fase: link.dataset.fase,
        cor: bot.getAttribute('class') ?? '',
        rolagem: window.scrollY,
        meio: (top + bottom) / 2,
      });
      requestAnimationFrame(anotar);
    });
    return quadros;
  });
  return () => lista.jsonValue();
}

test.describe('a decolagem (R-06)', () => {
  for (const modo of ['mouse', 'Enter'] as const)
    test(`com ${modo}, o bot sobe com a página, e a rolagem e o foco chegam ao topo`, async ({
      page,
    }) => {
      await esperarOsPulinhos(page);
      const quadros = await anotarOsQuadros(page);

      if (modo === 'mouse') await voltar(page).click();
      else await voltar(page).press('Enter');

      await expect(nome(page)).toBeFocused();
      expect(await rolagem(page)).toBe(0);
      await expect(page).toHaveURL(`${site()}/pt/#topo`);
      const voo = (await quadros()).filter(({ fase }) => fase === 'voa');
      const altura = page.viewportSize()?.height ?? 0;
      // No meio da subida, com a página andando, o bot está no meio da tela.
      const noMeio = voo.filter(({ meio }) => Math.abs(meio - altura / 2) < 30);
      expect(new Set(noMeio.map((quadro) => quadro.rolagem)).size).toBeGreaterThan(3);
      expect(new Set(voo.map(({ cor }) => cor)).size, 'cores do voo').toBe(4);
      // Depois, o bot está de volta ao rodapé.
      await expect(voltar(page)).toHaveAttribute('data-fase', 'pousou');
      expect((await rodape(page).locator('[data-bot]').boundingBox())?.y).toBeGreaterThan(altura);
    });

  test('rolar no meio da subida para ali, e a página fica com quem rolou', async ({ page }) => {
    await esperarOsPulinhos(page);
    await voltar(page).click();
    await expect(voltar(page)).toHaveAttribute('data-fase', 'voa');

    await page.mouse.wheel(0, 40);

    await expect(voltar(page)).toHaveAttribute('data-fase', 'pousou');
    // Mais do que a subida inteira duraria.
    await page.waitForTimeout(1800);
    expect(await rolagem(page)).toBeGreaterThan(200);
    await expect(nome(page)).not.toBeFocused();
  });

  test('com o ponteiro no link, os pulinhos param; sem ele, a cor troca a cada um', async ({
    page,
  }) => {
    await esperarOsPulinhos(page);
    const bot = rodape(page).locator('[data-bot]');
    await expect(bot).toHaveCSS('animation-name', 'rodape-pulinho');
    await expect(bot).toHaveClass(/bot-cor-designer/);
    await expect(bot).toHaveClass(/bot-cor-builder/);

    await voltar(page).hover();

    await expect(bot).toHaveCSS('animation-name', 'none');
  });

  // O lugar da ilha já está no HTML com o tamanho certo: a página não pula quando ela monta.
  test('montar a ilha não muda o tamanho do rodapé', async ({ page }) => {
    let soltar = () => {};
    const solta = new Promise<void>((pronto) => (soltar = pronto));
    await page.route('**/Rodape.ilha-*.js', async (rota) => {
      await solta;
      await rota.continue();
    });
    await irAoRodape(page);
    await expect(voltar(page)).toHaveAttribute('data-pulando', 'false');
    const antes = await rodape(page).boundingBox();

    soltar();

    await expect(voltar(page)).toHaveAttribute('data-pulando', 'true');
    const depois = await rodape(page).boundingBox();
    expect(depois?.height).toBe(antes?.height);
  });
});

test.describe('com movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('o salto é direto, sem decolagem, e o bot não se mexe', async ({ page }) => {
    const ilha = page.waitForResponse(/Rodape\.ilha-.*\.js$/);
    await irAoRodape(page);
    await ilha;
    const quadros = await anotarOsQuadros(page);

    await voltar(page).click();

    await expect(nome(page)).toBeFocused();
    expect(await rolagem(page)).toBe(0);
    const vistos = await quadros();
    expect(vistos.filter(({ fase }) => fase !== undefined)).toEqual([]);
    expect(new Set(vistos.map(({ cor }) => cor)).size).toBe(1);
    await expect(rodape(page).locator('[data-bot]')).toHaveCSS('animation-name', 'none');
  });
});

test.describe('voltar ao topo sem a decolagem (R-06)', () => {
  test('sem JavaScript, o link leva a rolagem e o foco ao nome', async ({ page }) => {
    const bloqueados = await semJavaScript(page);
    await irAoRodape(page);
    expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);

    await voltar(page).click();

    await expect(nome(page)).toBeFocused();
    await expect.poll(() => rolagem(page)).toBe(0);
  });
});

type Caixa = { nome: string; x: number; y: number; direita: number; base: number };

// O que o rodapé mostra: cada texto pelas letras, cada link com o anel do foco, e o bot.
async function caixasDoRodape(pagina: Page): Promise<Caixa[]> {
  return rodape(pagina).evaluate((raiz, anel) => {
    const medir = (nome: string, { x, y, right, bottom }: DOMRect, folga = 0) => ({
      nome,
      x: x - folga,
      y: y - folga,
      direita: right + folga,
      base: bottom + folga,
    });
    const letrasDe = (item: Element) => {
      const letras = document.createRange();
      letras.selectNodeContents(item);
      return letras.getBoundingClientRect();
    };
    return [
      ...[...raiz.querySelectorAll('p, .rodape-voltar')].map((item) =>
        medir(item.textContent ?? '', letrasDe(item)),
      ),
      ...[...raiz.querySelectorAll('.rodape-contato a')].map((item) =>
        medir(item.textContent ?? '', item.getBoundingClientRect(), anel),
      ),
      ...[...raiz.querySelectorAll('.rodape-idioma')].map((item) =>
        medir('idioma', item.getBoundingClientRect(), anel),
      ),
      ...[...raiz.querySelectorAll('[data-bot]')].map((item) =>
        medir('bot', item.getBoundingClientRect()),
      ),
    ];
  }, ANEL);
}

// Os pares que se cobrem e o que passa da tela. Meio px de folga, para o arredondamento.
async function defeitos(pagina: Page): Promise<string[]> {
  const caixas = await caixasDoRodape(pagina);
  const largura = await pagina.evaluate(() => document.documentElement.clientWidth);
  const seCobrem = (uma: Caixa, outra: Caixa) =>
    uma.x < outra.direita - 0.5 &&
    outra.x < uma.direita - 0.5 &&
    uma.y < outra.base - 0.5 &&
    outra.y < uma.base - 0.5;
  return [
    ...caixas.flatMap((uma, i) =>
      caixas
        .slice(i + 1)
        .filter((outra) => seCobrem(uma, outra))
        .map((outra) => `${uma.nome} × ${outra.nome}`),
    ),
    ...caixas.filter(({ x, direita }) => x < 0 || direita > largura).map((um) => `${um.nome} fora`),
  ];
}

test.describe('nada se cobre nem passa da tela', () => {
  test.use({ reducedMotion: 'reduce' });

  test('o bot parado não cobre texto nem link, com a letra em 16, 20 e 32 px', async ({ page }) => {
    await irAoRodape(page);
    for (const raiz of LETRAS) {
      await page.evaluate((tamanho) => {
        document.documentElement.style.fontSize = tamanho;
      }, raiz);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });

        // O nome, o título, "Voltar ao topo", os três contatos, o idioma e o bot.
        expect(await caixasDoRodape(page)).toHaveLength(8);
        expect(await defeitos(page), `${width} px, letra ${raiz}`).toEqual([]);
      }
    }
  });

  // O espaçamento da WCAG 1.4.12, que quem lê pode pedir ao navegador.
  test('com mais espaço entre letras, palavras e linhas, nada se perde', async ({ page }) => {
    await irAoRodape(page);
    await acrescentarRegra(
      page,
      'footer * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }',
    );
    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 720 });

      expect(await defeitos(page), `${width} px`).toEqual([]);
    }
  });

  test('controle: acusa o bot em cima do texto e o link fora da tela', async ({ page }) => {
    await irAoRodape(page);
    expect(await defeitos(page)).toEqual([]);
    await acrescentarRegra(page, '.rodape-bot { position: relative; top: 60px }');
    await acrescentarRegra(page, '.rodape-contato { position: relative; left: 100vw }');

    const achados = await defeitos(page);

    expect(achados).toContain('Voltar ao topo × bot');
    expect(achados).toContain('GitHub fora');
  });
});

test.describe('acessibilidade do rodapé', () => {
  test.use({ reducedMotion: 'reduce' });

  test('o leitor de tela recebe o link com o nome, sem o bot', async ({ page }) => {
    await irAoRodape(page);

    await expect(rodape(page)).toMatchAriaSnapshot(`
      - contentinfo:
        - paragraph: Pessoa Fictícia
        - paragraph: Full Stack Developer
        - list "Contato":
          - listitem:
            - link "E-mail"
          - listitem:
            - link "LinkedIn"
          - listitem:
            - link "GitHub"
        - list "Idioma":
          - listitem:
            - link "PT Português"
          - listitem:
            - link "EN English"
        - link "Voltar ao topo"
    `);
  });

  // O chão é uma borda: no alto contraste, ele ganha a cor do sistema e continua à vista.
  test('no alto contraste, o chão e o texto do link continuam à vista', async ({ page }) => {
    await page.emulateMedia({
      forcedColors: 'active',
      colorScheme: doProjeto({ celular: 'dark', tablet: 'light', desktop: 'dark' } as const),
    });
    await irAoRodape(page);

    const cores = await rodape(page).evaluate((raiz) => {
      const corDe = (seletor: string, qual: 'color' | 'borderBottomColor' | 'backgroundColor') => {
        const item = raiz.querySelector(seletor);
        if (!item) throw new Error(`sem ${seletor}`);
        return getComputedStyle(item)[qual];
      };
      return {
        chao: corDe('.rodape-pista', 'borderBottomColor'),
        texto: corDe('.rodape-voltar', 'color'),
        fundo: getComputedStyle(raiz).backgroundColor,
      };
    });

    expect(cores.chao).not.toBe(cores.fundo);
    expect(cores.texto).not.toBe(cores.fundo);
  });

  test('o axe não acusa nada no rodapé', async ({ page }) => {
    await irAoRodape(page);

    const { violations, passes } = await new AxeBuilder({ page })
      .include('footer')
      .withTags(TAGS_DO_AXE)
      .analyze();

    expect(violations).toEqual([]);
    expect(passes.map(({ id }) => id)).toContain('color-contrast');
  });
});

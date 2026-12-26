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
  /** Quando o quadro chegou, em ms. */
  hora: number;
  fase: string | undefined;
  cor: string;
  rolagem: number;
  /** O meio do bot, em px do alto e da esquerda da tela. */
  meio: number;
  lado: number;
}

// O tempo em que o bot se abaixa e o da subida, em ms (tokens.json), e as cores dele, na ordem em que
// trocam (design-system.md, "10 · Rodapé").
const ABAIXA = 200;
const SUBIDA = 1300;
const CORES = ['topo', 'designer', 'builder', 'revisao'] as const;
const corDaClasse = (classe = '') => /bot-cor-(\w+)/.exec(classe)?.[1] ?? 'sem cor';

/** As cores da subida: a do clique e as das seis trocas. */
function coresDaSubida(noClique: string): string[] {
  const primeira = CORES.findIndex((cor) => cor === noClique);
  if (primeira < 0) throw new Error(`cor desconhecida: ${noClique}`);
  return [0, 1, 2, 3, 4, 5, 6].map((troca) => CORES[(primeira + troca) % 4] ?? '');
}

/** Se as cores vistas cabem na ordem da subida, mesmo que falte alguma. */
function naOrdem(vistas: readonly string[], subida: readonly string[]): boolean {
  let desde = 0;
  return vistas.every((cor) => {
    const onde = subida.indexOf(cor, desde);
    desde = onde + 1;
    return onde >= 0;
  });
}

/** A cor de cada quadro da subida, sem as repetidas em seguida. */
const coresVistas = (voo: readonly Quadro[]): string[] =>
  voo.map(({ cor }) => corDaClasse(cor)).filter((cor, i, todas) => cor !== todas[i - 1]);

/** O maior intervalo entre dois quadros durante a subida, em ms. */
const maiorIntervalo = (todos: readonly Quadro[]): number =>
  Math.max(
    ...todos.map(({ fase, hora }, i) => (fase === 'voa' ? hora - (todos[i - 1]?.hora ?? NaN) : 0)),
  );

// Anota a cor do bot no clique, da qual a subida parte.
async function anotarOClique(pagina: Page): Promise<() => Promise<string>> {
  const anotado = await pagina.evaluateHandle(() => {
    const clique: { classe?: string } = {};
    const link = document.querySelector('footer a[href="#topo"]');
    const anotar = () => {
      clique.classe = link?.querySelector('[data-bot]')?.getAttribute('class') ?? '';
    };
    link?.addEventListener('click', anotar, { capture: true, once: true });
    return clique;
  });
  return async () => corDaClasse((await anotado.jsonValue()).classe);
}

// Anota cada quadro da página, até o teste pedir a lista.
async function anotarOsQuadros(pagina: Page): Promise<() => Promise<Quadro[]>> {
  const lista = await pagina.evaluateHandle(() => {
    const quadros: Quadro[] = [];
    const link = document.querySelector<HTMLElement>('footer a[href="#topo"]');
    const bot = link?.querySelector('[data-bot]');
    if (!link || !bot) throw new Error('sem o link ou o bot');
    requestAnimationFrame(function anotar() {
      const { top, bottom, left, right } = bot.getBoundingClientRect();
      quadros.push({
        hora: performance.now(),
        fase: link.dataset.fase,
        cor: bot.getAttribute('class') ?? '',
        rolagem: window.scrollY,
        meio: (top + bottom) / 2,
        lado: (left + right) / 2,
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
      const noClique = await anotarOClique(page);

      if (modo === 'mouse') await voltar(page).click();
      else await voltar(page).press('Enter');

      await expect(nome(page)).toBeFocused();
      expect(await rolagem(page)).toBe(0);
      await expect(page).toHaveURL(`${site()}/pt/#topo`);
      const todos = await quadros();
      const voo = todos.filter(({ fase }) => fase === 'voa');
      const altura = page.viewportSize()?.height ?? 0;
      // No meio da subida, com a página andando, o bot está no meio da tela.
      const noMeio = voo.filter(({ meio }) => Math.abs(meio - altura / 2) < 30);
      expect(new Set(noMeio.map((quadro) => quadro.rolagem)).size).toBeGreaterThan(3);
      const chao = todos[0]?.lado ?? NaN;
      expect(
        voo.filter(({ lado }) => Math.abs(lado - chao) > 1),
        'sobe em linha reta',
      ).toEqual([]);
      // Cada cor fica 217 ms na tela, e a máquina que perde quadros por mais tempo pula uma (#255).
      // Com os quadros em dia, as quatro aparecem; sem eles, vale a ordem das que chegaram, e quem
      // cobra as quatro é o teste seguinte.
      const vistas = coresVistas(voo);
      const subida = coresDaSubida(await noClique());
      expect(naOrdem(vistas, subida), `cores do voo: ${vistas.join()}, de ${subida.join()}`).toBe(
        true,
      );
      if (maiorIntervalo(todos) < 100) expect(new Set(vistas).size, 'cores do voo').toBe(4);
      // Depois, o bot está de volta ao rodapé.
      await expect(voltar(page)).not.toHaveAttribute('data-fase');
      expect((await rodape(page).locator('[data-bot]').boundingBox())?.y).toBeGreaterThan(altura);
    });

  // O relógio da página só anda quando o teste manda: nenhum quadro se perde, em máquina nenhuma.
  test('na subida, cada cor fica um sexto do tempo, na ordem, e as quatro aparecem', async ({
    page,
  }) => {
    await page.clock.install();
    await esperarOsPulinhos(page);

    try {
      // Um minuto adiante, que passa num salto: a hora de parar precisa chegar antes de o relógio
      // passar dela, mesmo com a máquina travada.
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60_000));
      const quadros = await anotarOsQuadros(page);
      const noClique = await anotarOClique(page);
      const bot = rodape(page).locator('[data-bot]');

      await voltar(page).click();
      await expect(voltar(page)).toHaveAttribute('data-fase', 'abaixa');
      // A sétima só viria no último instante, com o bot já fora da tela.
      const subida = coresDaSubida(await noClique()).slice(0, 6);
      await page.clock.runFor(ABAIXA);

      // No meio do tempo de cada cor.
      const meiaCor = Math.round(SUBIDA / 12);
      for (const cor of subida) {
        await page.clock.runFor(meiaCor);
        await expect(bot).toHaveClass(new RegExp(`bot-cor-${cor}\\b`));
        await expect(voltar(page)).toHaveAttribute('data-fase', 'voa');
        await page.clock.runFor(meiaCor);
      }
      const voo = (await quadros()).filter(({ fase }) => fase === 'voa');
      expect(coresVistas(voo)).toEqual(subida);
      expect(new Set(voo.map(({ cor }) => cor)).size, 'cores do voo').toBe(4);
    } finally {
      // Com o relógio parado, a guarda da tela esperaria a página até o prazo do teste.
      await page.clock.resume();
    }
  });

  // O gesto sai da própria página, num quadro do meio da subida: vindo do teste, poderia chegar tarde.
  test('rolar no meio da subida para ali, e a página fica onde está', async ({ page }) => {
    await esperarOsPulinhos(page);
    // A partida é o lugar da página quando o voo começa: antes disso, ela ainda pode assentar.
    const parou = voltar(page).evaluate(
      (link: HTMLElement) =>
        new Promise<number>((pronto) => {
          let partida = window.scrollY;
          requestAnimationFrame(function esperar() {
            if (link.dataset.fase !== 'voa') partida = window.scrollY;
            if (window.scrollY > partida - 100) return requestAnimationFrame(esperar);
            document.body.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 40 }));
            pronto(window.scrollY);
          });
        }),
    );
    await voltar(page).click();
    const onde = await parou;
    expect(onde).toBeGreaterThan(0);

    await expect(voltar(page)).not.toHaveAttribute('data-fase');
    // Mais do que a subida inteira duraria.
    await page.waitForTimeout(1800);
    expect(await rolagem(page)).toBe(onde);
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

    // Num aparelho só de toque, não há ponteiro para parar em cima do link.
    const temPonteiro = await page.evaluate(() => matchMedia('(hover: hover)').matches);
    await expect(bot).toHaveCSS('animation-name', temPonteiro ? 'none' : 'rodape-pulinho');
  });

  test('com o foco do teclado no link, os pulinhos param, e voltam sem ele', async ({ page }) => {
    await esperarOsPulinhos(page);
    const bot = rodape(page).locator('[data-bot]');
    await expect(bot).toHaveCSS('animation-name', 'rodape-pulinho');

    // Uma tecla antes: o anel, e com ele a pausa, só aparece para quem usa o teclado.
    await page.keyboard.press('Shift');
    await voltar(page).focus();
    await expect(bot).toHaveCSS('animation-name', 'none');

    await voltar(page).blur();
    await expect(bot).toHaveCSS('animation-name', 'rodape-pulinho');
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
    const altura = () => rodape(page).evaluate((raiz) => raiz.getBoundingClientRect().height);
    const antes = await altura();
    const mudou = async () => Math.abs((await altura()) - antes);

    soltar();

    await expect(voltar(page)).toHaveAttribute('data-pulando', 'true');
    // No Firefox, a mesma altura já veio com 0,00003 px de diferença, que é arredondamento.
    expect(await mudou()).toBeLessThan(0.01);

    // Controle: com 1 px a mais, o teste acusa.
    await acrescentarRegra(page, '.rodape { border-bottom: 1px solid !important }');
    expect(await mudou()).toBeGreaterThan(0.9);
  });
});

// Abre com movimento e só depois o reduz: assim, o teste prova que a ilha está montada.
test('com movimento reduzido, o salto é direto, sem decolagem, e o bot não se mexe', async ({
  page,
}) => {
  await esperarOsPulinhos(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(voltar(page)).toHaveAttribute('data-pulando', 'false');
  const quadros = await anotarOsQuadros(page);

  await voltar(page).click();

  await expect(nome(page)).toBeFocused();
  // No WebKit, o foco pode chegar ao nome antes do salto.
  await expect.poll(() => rolagem(page)).toBe(0);
  const vistos = await quadros();
  expect(vistos.filter(({ fase }) => fase !== undefined)).toEqual([]);
  expect(new Set(vistos.map(({ cor }) => cor)).size).toBe(1);
  await expect(rodape(page).locator('[data-bot]')).toHaveCSS('animation-name', 'none');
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

  // O celular deitado tem perto de 390 px de altura; 300 é a janela baixa dos outros testes.
  test('numa janela baixa, o link cabe inteiro, com o anel do foco', async ({ page }) => {
    await irAoRodape(page);
    for (const height of [300, 390])
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height });

        const link = await voltar(page).boundingBox();
        expect((link?.height ?? NaN) + 2 * ANEL, `${width} × ${height}`).toBeLessThanOrEqual(
          height,
        );
        expect(await defeitos(page), `${width} × ${height}`).toEqual([]);
      }
  });

  // O ponto mais alto do salto, parado: 14,5% da volta de 2,3 s.
  test('no alto do pulinho, o bot também não cobre nada', async ({ page }) => {
    await irAoRodape(page);
    // Do alto do rodapé, e não da tela: uma ilha que chega acima dele o tira do lugar.
    const alturaDoBot = () =>
      rodape(page).evaluate((raiz) => {
        const bot = raiz.querySelector('[data-bot]');
        if (!bot) throw new Error('sem o bot');
        return bot.getBoundingClientRect().top - raiz.getBoundingClientRect().top;
      });
    const noChao = await alturaDoBot();
    // A regra vem antes do movimento: o pulinho que já corre guarda o tempo dele, e a pausa cairia
    // depois do alto.
    await acrescentarRegra(
      page,
      '.rodape-bot svg { animation: rodape-pulinho 2300ms -333.5ms paused !important }',
    );
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await alturaDoBot(), 'o bot está no ar').toBeLessThan(noChao - 10);

    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 720 });

      expect(await defeitos(page), `${width} px`).toEqual([]);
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
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    const aVista = () =>
      rodape(page).evaluate((raiz) => {
        const pista = raiz.querySelector('.rodape-pista');
        const texto = raiz.querySelector('.rodape-voltar');
        if (!pista || !texto) throw new Error('sem o chão ou o texto do link');
        const fundo = getComputedStyle(raiz).backgroundColor;
        const chao = getComputedStyle(pista);
        return {
          chao: parseFloat(chao.borderBottomWidth) > 0 && chao.borderBottomColor !== fundo,
          texto: getComputedStyle(texto).color !== fundo,
        };
      });

    expect(await aVista()).toEqual({ chao: true, texto: true });

    // Controle: sem a borda, o teste acusa.
    await acrescentarRegra(page, '.rodape-pista { border-bottom-style: none !important }');
    expect(await aVista()).toEqual({ chao: false, texto: true });
  });

  const analisar = (pagina: Page) =>
    new AxeBuilder({ page: pagina }).include('footer').withTags(TAGS_DO_AXE).analyze();
  // Os textos de que o axe não soube dizer o contraste: ele não acusa, mas também não mediu.
  const semMedida = ({ incomplete }: Awaited<ReturnType<typeof analisar>>) =>
    incomplete
      .filter(({ id }) => id === 'color-contrast')
      .flatMap(({ nodes }) => nodes.map(({ html, any }) => `${html}: ${any[0]?.message}`));

  // O axe reparte a página em células de 200 px, e o que passa por cima de um texto pode ficar fora
  // da conta numa altura de janela e dentro dela em outra.
  test('o axe não acusa nada no rodapé, e mede o contraste de todos os textos', async ({
    page,
  }) => {
    const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
    const alturas = doProjeto<readonly number[]>({
      celular: [height, 500, 740],
      tablet: [height, 720, 900],
      desktop: [height, 500, 900],
    });
    for (const altura of alturas) {
      await page.setViewportSize({ width, height: altura });
      await irAoRodape(page);

      const resultado = await analisar(page);

      expect(resultado.violations, `${altura} px`).toEqual([]);
      expect(semMedida(resultado), `${altura} px`).toEqual([]);
      // O nome, o título, os três contatos, os dois idiomas e o "Voltar ao topo".
      const medidos = resultado.passes.filter(({ id }) => id === 'color-contrast');
      expect(
        medidos.flatMap(({ nodes }) => nodes),
        `${altura} px`,
      ).toHaveLength(8);
    }
  });

  test('controle: acusa os textos que o axe não consegue medir', async ({ page }) => {
    await irAoRodape(page);
    await acrescentarRegra(
      page,
      '.rodape { background-image: linear-gradient(white, white) !important }',
    );

    expect(semMedida(await analisar(page))).not.toEqual([]);
  });
});

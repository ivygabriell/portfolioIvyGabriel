// A seção de projetos no navegador (R-03), com as fixtures: tudo aberto sem JavaScript; um aberto
// por vez, com o clique, o teclado e o mouse; o letreiro que se arruma sem mover o que se lê; o
// disco, que acompanha o aberto; nada que transborda ou se cobre, com a letra em 16, 20 e 32 px; e
// o axe em cada estado. Os alvos de toque são medidos em estrutura.spec.ts, o HTML, em
// Projetos.test.tsx, e as regras da troca, em Projetos.ilha.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 4 px.
const ANEL = 7;
const NO_PROJETO = { celular: 360, tablet: 768, desktop: 1280 } as const;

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
const SECAO = 'section[aria-labelledby="projetos"]';
const PROJETOS = `${SECAO} article`;
const ARQUIVO = /\/assets\/Projetos\.ilha-[\w-]+\.js$/;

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

const quadros = (pagina: Page) =>
  pagina.evaluate(
    () => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))),
  );

const nome = (pagina: Page, qual: number) =>
  pagina.locator(`${PROJETOS} .projetos-botao`).nth(qual);

/** Os projetos abertos, pela posição. */
const abertos = (pagina: Page) =>
  pagina
    .locator(PROJETOS)
    .evaluateAll((projetos) =>
      projetos.flatMap((projeto, i) =>
        projeto.querySelector('.projetos-resumo')?.checkVisibility({ visibilityProperty: true })
          ? [i]
          : [],
      ),
    );

/** A página com o letreiro já arrumado: a seção chega perto, ainda fora da tela, e fica um aberto. */
async function abrirOLetreiro(pagina: Page, idioma = 'pt'): Promise<void> {
  await pagina.goto(`${site()}/${idioma}/`, { waitUntil: 'load' });
  await pagina.locator(SECAO).evaluate((secao) => {
    const topo = secao.getBoundingClientRect().top - window.innerHeight - 10;
    window.scrollBy({ top: topo, behavior: 'instant' });
  });
  await expect(pagina.locator('[data-um-aberto]')).toHaveCount(1);
}

/** Abre um projeto pelo nome. O que já está aberto não tem o que fazer (aria-disabled). */
async function escolher(pagina: Page, qual: number): Promise<void> {
  if ((await abertos(pagina)).join() !== String(qual)) await nome(pagina, qual).click();
  await expect.poll(() => abertos(pagina)).toEqual([qual]);
}

/** O nome no meio da tela, sem rolagem suave. */
async function levarAoMeio(alvo: Locator): Promise<void> {
  await alvo.evaluate((elemento) =>
    elemento.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
}

test.describe('cada projeto (R-03)', () => {
  // As fixtures: o destaque primeiro, depois do mais novo ao mais antigo, e o sem início no fim.
  const casos = {
    pt: {
      frase: 'Dois projetos que formam um sistema financeiro, e o método com que eu construo.',
      projetos: [
        ['Projeto fictício', 'Concluído'],
        ['Projeto com planejada', 'Em construção'],
        ['Outro projeto fictício', 'Em início'],
        ['Projeto mínimo', 'Arquivado'],
      ],
    },
    en: {
      frase: 'Two projects that form a financial system, and the method I build with.',
      projetos: [
        ['Sample project', 'Completed'],
        ['Project with planned items', 'In progress'],
        ['Another sample project', 'Early stage'],
        ['Minimal project', 'Archived'],
      ],
    },
  } as const;

  test('sem JavaScript, todos os projetos estão abertos, na ordem do conteúdo', async ({
    page,
  }) => {
    const idioma = doProjeto({ celular: 'pt', tablet: 'en', desktop: 'pt' } as const);
    const { frase, projetos } = casos[idioma];
    const bloqueados = await semJavaScript(page);
    await page.goto(`${site()}/${idioma}/`, { waitUntil: 'load' });
    expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
    const secao = page.locator(SECAO);

    await expect(secao.getByText(frase, { exact: true })).toBeVisible();
    await expect(secao.getByRole('heading', { level: 3 })).toHaveText(
      projetos.map(([titulo]) => titulo),
    );
    await expect(secao.locator('.projetos-estado')).toHaveText(projetos.map(([, nome]) => nome));
    expect(await abertos(page)).toEqual([0, 1, 2, 3]);
    await expect(secao.getByRole('button')).toHaveCount(0);
  });

  test('se o arquivo da seção não chega, tudo continua aberto', async ({ page }) => {
    let pedidos = 0;
    await page.route(ARQUIVO, () => {
      pedidos += 1;
    });
    await page.goto(`${site()}/pt/#projetos`);

    await expect.poll(() => pedidos).toBe(1);
    expect(await abertos(page)).toEqual([0, 1, 2, 3]);
    await expect(page.locator(SECAO).getByRole('button')).toHaveCount(0);
  });
});

test.describe('um aberto por vez', () => {
  test('o primeiro começa aberto, e cada projeto do motor abre outro de um jeito', async ({
    page,
  }) => {
    await abrirOLetreiro(page);
    expect(await abertos(page)).toEqual([0]);
    const tecla = doProjeto({ celular: undefined, tablet: 'Enter', desktop: 'Space' } as const);
    const botao = nome(page, 2);
    await levarAoMeio(botao);

    await (tecla ? botao.press(tecla) : botao.click());

    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => abertos(page)).toEqual([2]);
  });

  // O que está fechado sai do caminho do Tab: nenhum link escondido recebe o foco.
  test('nenhum link de projeto fechado pode receber o foco', async ({ page }) => {
    await abrirOLetreiro(page);

    const focaveis = await page.locator(`${PROJETOS} a`).evaluateAll((links) =>
      links
        .filter((link) => {
          (link as HTMLElement).focus({ preventScroll: true });
          return link === document.activeElement;
        })
        .map((link) => link.textContent),
    );

    expect(focaveis).toEqual(['Código de Projeto fictício', 'Demonstração de Projeto fictício']);
  });

  // Fechar o de cima levaria o nome para fora da tela.
  test('o nome escolhido continua inteiro na tela, com o anel', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: doProjeto(NO_PROJETO), height: 400 });
    await abrirOLetreiro(page);
    await nome(page, 1).evaluate((botao: HTMLElement, anel) => {
      window.scrollBy({ top: botao.getBoundingClientRect().top - anel - 1, behavior: 'instant' });
      botao.focus({ preventScroll: true });
    }, ANEL);

    await page.keyboard.press('Enter');

    await expect.poll(() => abertos(page)).toEqual([1]);
    await quadros(page);
    const topo = await nome(page, 1).evaluate((botao) => botao.getBoundingClientRect().top);
    expect(topo).toBeGreaterThanOrEqual(ANEL);
    expect(topo).toBeLessThan(400);
  });

  // Quando o de cima fecha, os nomes sobem e passam embaixo do mouse, que não saiu do lugar.
  test('o mouse abre o nome a que chega, e os nomes que passam por ele não abrem', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await abrirOLetreiro(page);
    await page
      .locator('h2#projetos')
      .evaluate((titulo) => titulo.scrollIntoView({ behavior: 'instant' }));
    await page.mouse.move(3, 3);
    for (const qual of [1, 2, 0]) {
      const caixa = await nome(page, qual).boundingBox();
      if (!caixa) throw new Error('o nome não está na tela');
      const [x, y] = [caixa.x + 60, caixa.y + caixa.height / 2];
      await page.mouse.move(3, y);
      await page.mouse.move(x, y);
      // Enquanto tudo se move, o mouse treme 1 px.
      for (let vez = 0; vez < 8; vez += 1) {
        await page.waitForTimeout(90);
        await page.mouse.move(x + (vez % 2), y);
        await expect(nome(page, qual)).toHaveAttribute('aria-expanded', 'true');
      }
    }
  });
});

test.describe('o letreiro se arruma sem mover o que se lê', () => {
  // Quem abre a página no contato e sobe: os projetos fecham acima da tela. Devolve o maior salto
  // de um texto à vista, em px, e se o letreiro fechou no caminho.
  async function subirDoContato(pagina: Page): Promise<{ salto: number; fechou: boolean }> {
    await pagina.emulateMedia({ reducedMotion: 'reduce' });
    await pagina.setViewportSize({ width: doProjeto(NO_PROJETO), height: 500 });
    await pagina.goto(`${site()}/pt/#contato`, { waitUntil: 'load' });
    await expect(pagina.locator('.projetos-botao'), 'a ilha ainda está longe').toHaveCount(0);
    return pagina.evaluate(async () => {
      const lista = document.querySelector('.projetos-lista') as HTMLElement;
      const textos = [...document.querySelectorAll('main :is(h2, h3, p, li, a)')];
      const altura = lista.offsetHeight;
      let salto = 0;
      while (lista.getBoundingClientRect().top < 0) {
        const texto = textos.find((um) => {
          const { top, bottom } = um.getBoundingClientRect();
          return top >= 0 && bottom <= window.innerHeight - 60 && um.checkVisibility();
        });
        const antes = texto?.getBoundingClientRect().top ?? 0;
        window.scrollBy({ top: -60, behavior: 'instant' });
        // O tempo de o arquivo chegar, de o vigia avisar e de o navegador compensar.
        for (let quadro = 0; quadro < 3; quadro += 1)
          await new Promise((pronto) => requestAnimationFrame(pronto));
        const agora = texto?.getBoundingClientRect().top ?? 60;
        if (texto) salto = Math.max(salto, Math.abs(agora - antes - 60));
      }
      return { salto, fechou: lista.offsetHeight < altura };
    });
  }

  test('ao subir do contato, nada à vista salta', async ({ page }) => {
    const { salto, fechou } = await subirDoContato(page);

    expect(fechou).toBe(true);
    expect(salto).toBeLessThanOrEqual(1);
  });

  // O Safari antigo não compensa a rolagem: aqui o navegador deixa de compensar.
  const semAncora = (pagina: Page, oSiteSabe: boolean) =>
    pagina.addInitScript((sabe) => {
      const supports = CSS.supports.bind(CSS) as (...partes: string[]) => boolean;
      if (sabe)
        CSS.supports = (...partes: string[]) =>
          partes[0] !== 'overflow-anchor' && supports(...partes);
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.setProperty('overflow-anchor', 'none');
      });
    }, oSiteSabe);

  test('no navegador que não compensa a rolagem, também não', async ({ page }) => {
    await semAncora(page, true);

    const { salto, fechou } = await subirDoContato(page);

    expect(fechou).toBe(true);
    expect(salto).toBeLessThanOrEqual(1);
  });

  test('controle: sem compensação nenhuma, o texto salta', async ({ page }) => {
    await semAncora(page, false);

    expect((await subirDoContato(page)).salto).toBeGreaterThan(100);
  });

  test('quem chega com os detalhes na tela os lê até sair dela', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // O arquivo só chega com o último projeto já na tela.
    let soltar = () => {};
    const solto = new Promise<void>((pronto) => (soltar = pronto));
    await page.route(ARQUIVO, async (rota) => {
      await solto;
      await rota.continue();
    });
    await page.goto(`${site()}/pt/`, { waitUntil: 'load' });
    await levarAoMeio(page.locator(PROJETOS).nth(2));
    soltar();
    await expect(page.locator('.projetos-botao')).toHaveCount(4);
    await quadros(page);

    expect(await abertos(page)).toEqual([0, 1, 2, 3]);

    await page.evaluate(() => window.scrollTo({ top: 1e6, behavior: 'instant' }));
    await expect.poll(() => abertos(page)).toEqual([0]);
  });
});

test.describe('o disco', () => {
  const disco = (pagina: Page) => pagina.locator(`${SECAO} .projetos-lista > .projetos-disco`);

  test('acompanha o aberto: embaixo do nome no celular, ao lado dele no desktop', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrirOLetreiro(page);
    for (const qual of [0, 1, 2, 3]) {
      await escolher(page, qual);
      await quadros(page);
      const [doNome, doDisco, daLista] = await Promise.all(
        [nome(page, qual), disco(page), page.locator('.projetos-lista')].map((alvo) =>
          alvo.boundingBox(),
        ),
      );
      if (!doNome || !doDisco || !daLista) throw new Error('falta uma medida');
      const abaixoDoNome = doDisco.y - (doNome.y + doNome.height);

      if (doProjeto({ celular: true, tablet: true, desktop: false }))
        expect(abaixoDoNome, `projeto ${qual}`).toBeCloseTo(44, 0);
      else {
        expect(doDisco.y, `projeto ${qual}`).toBeLessThan(doNome.y + doNome.height);
        expect(doDisco.y + doDisco.height).toBeGreaterThan(doNome.y);
        expect(doDisco.y + doDisco.height).toBeLessThanOrEqual(daLista.y + daLista.height + 1);
      }
    }
  });

  test('a montagem roda uma vez a cada troca, e com movimento reduzido não há nenhuma', async ({
    page,
  }) => {
    const montagens = () =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((uma) => (uma as CSSAnimation).animationName?.startsWith('projetos-')).length,
      );
    await abrirOLetreiro(page);
    await levarAoMeio(nome(page, 1));
    await expect.poll(montagens, 'a do primeiro acaba').toBe(0);

    await nome(page, 1).click();
    expect(await montagens()).toBeGreaterThan(0);
    await expect.poll(montagens).toBe(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await nome(page, 2).click();
    expect(await montagens()).toBe(0);
  });
});

test('no alto contraste do sistema, os nomes fechados se leem, sem contorno', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await abrirOLetreiro(page);
  const { cor, fundo, traco } = await nome(page, 1).evaluate((botao) => {
    const { color, webkitTextStrokeWidth } = getComputedStyle(botao);
    const { backgroundColor } = getComputedStyle(document.body);
    return { cor: color, fundo: backgroundColor, traco: webkitTextStrokeWidth };
  });

  expect(cor).not.toBe(fundo);
  expect(traco).toBe('0px');
});

type Caixa = { nome: string; x: number; y: number; largura: number; altura: number };

// As caixas do que se vê na seção, uma por texto, controle ou enfeite, com o anel de foco nos links.
async function caixasDaSecao(pagina: Page): Promise<Caixa[]> {
  return pagina
    .locator(
      `${SECAO} :is(h2, .secao-frase, h3, .projetos-estado, .projetos-resumo, li, .projetos-em-breve, a, .projetos-disco, .projetos-bot)`,
    )
    .evaluateAll(
      (elementos, anel) =>
        elementos
          .filter((elemento) => elemento.checkVisibility({ visibilityProperty: true }))
          .map((elemento) => {
            const { x, y, width, height } = elemento.getBoundingClientRect();
            const folga = elemento.matches('a') ? anel : 0;
            return {
              nome: elemento.textContent || elemento.className,
              x: x - folga,
              y: y - folga,
              largura: width + 2 * folga,
              altura: height + 2 * folga,
            };
          }),
      ANEL,
    );
}

// O Firefox dá as medidas em 32 bits: duas caixas coladas parecem se cruzar por até 0,0001 px.
const ARREDONDAMENTO = 0.01;

/** Os pares de caixas que se cruzam. */
function cruzamentos(caixas: Caixa[]): string[] {
  return caixas.flatMap((uma, i) =>
    caixas
      .slice(i + 1)
      .filter(
        (outra) =>
          uma.x + ARREDONDAMENTO < outra.x + outra.largura &&
          outra.x + ARREDONDAMENTO < uma.x + uma.largura &&
          uma.y + ARREDONDAMENTO < outra.y + outra.altura &&
          outra.y + ARREDONDAMENTO < uma.y + uma.altura,
      )
      .map((outra) => `${uma.nome} × ${outra.nome}`)
      // O bot fica pousado no disco.
      .filter((par) => !/^projetos-disco .* × projetos-bot$/.test(par)),
  );
}

// Os textos cujas letras passam da própria caixa, ou cuja caixa passa da linha do projeto, e o
// projeto que cresce por dentro.
async function transbordam(pagina: Page): Promise<string[]> {
  return pagina.locator(PROJETOS).evaluateAll((projetos) => {
    // O fim do nome dos links, só para quem ouve, fica fora da conta.
    const direitaDasLetras = (texto: Element) => {
      const nos = document.createTreeWalker(texto, NodeFilter.SHOW_TEXT);
      let direita = -Infinity;
      while (nos.nextNode()) {
        if (nos.currentNode.parentElement?.closest('.so-leitor')) continue;
        const trecho = document.createRange();
        trecho.selectNodeContents(nos.currentNode);
        direita = Math.max(direita, trecho.getBoundingClientRect().right);
      }
      return direita;
    };
    return projetos.flatMap((linha) => {
      const caixa = linha.getBoundingClientRect();
      return [...linha.querySelectorAll('h3, p, li, a, .projetos-planejada')]
        .filter((texto) => texto.checkVisibility({ visibilityProperty: true }))
        .filter((texto) => {
          const letras = direitaDasLetras(texto);
          const dele = texto.getBoundingClientRect();
          return (
            letras > dele.right + 0.5 ||
            dele.left < caixa.left - 0.5 ||
            dele.right > caixa.right + 0.5 ||
            dele.bottom > caixa.bottom + 0.5
          );
        })
        .map((texto) => texto.textContent ?? '?');
    });
  });
}

test.describe('nada transborda nem se cobre', () => {
  for (const comJavaScript of [true, false])
    test(`${comJavaScript ? 'com cada projeto aberto' : 'sem JavaScript'}, com a letra em 16, 20 e 32 px`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      if (comJavaScript) await abrirOLetreiro(page);
      else {
        await semJavaScript(page);
        await page.goto(`${site()}/pt/`);
      }
      for (const raiz of LETRAS) {
        await mudarALetra(page, raiz);
        for (const width of doProjeto<readonly number[]>(LARGURAS)) {
          await page.setViewportSize({ width, height: 720 });
          for (const qual of comJavaScript ? [0, 1, 2, 3] : [undefined]) {
            if (qual !== undefined) await escolher(page, qual);
            await quadros(page);
            const caixas = await caixasDaSecao(page);
            const caso = `${width} px, letra ${raiz}, projeto ${qual ?? 'todos'}`;

            expect(caixas.length, 'há o que conferir').toBeGreaterThan(9);
            expect(cruzamentos(caixas), caso).toEqual([]);
            expect(await transbordam(page), caso).toEqual([]);
          }
        }
      }
    });

  test('um nome comprido e uma palavra longa quebram antes do disco', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({
      width: doProjeto({ celular: 320, tablet: 768, desktop: 1000 }),
      height: 900,
    });
    await abrirOLetreiro(page);
    await page
      .locator(`${PROJETOS} :is(.projetos-botao, .projetos-resumo, li)`)
      .evaluateAll((lista) => {
        for (const texto of lista)
          texto.textContent = 'Infraestruturacomocodigoeobservabilidade'.repeat(2);
      });
    await quadros(page);

    expect(await transbordam(page)).toEqual([]);
    expect(cruzamentos(await caixasDaSecao(page))).toEqual([]);
  });

  test('controle: acusa o nome que passa da linha e chega ao disco', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1000, height: 900 });
    await abrirOLetreiro(page);
    await acrescentarRegra(
      page,
      '.projetos-nome { white-space: nowrap; max-width: 100px !important }',
    );
    expect(await transbordam(page)).toContain('Projeto fictício');

    await acrescentarRegra(page, '.projetos-nome { width: 100%; max-width: none !important }');
    expect((await cruzamentos(await caixasDaSecao(page))).join()).toContain('× projetos-disco');
  });

  test('controle: acusa o link em que só o anel do foco encosta no texto de cima', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrirOLetreiro(page);
    await acrescentarRegra(page, '.projetos-link { padding-block: 0 !important }');
    await acrescentarRegra(page, '.projetos-links { margin-top: 2px !important }');

    expect(cruzamentos(await caixasDaSecao(page))).toContain('Java × Código de Projeto fictício');
  });
});

test.describe('acessibilidade da seção', () => {
  const analisar = (pagina: Page) =>
    new AxeBuilder({ page: pagina }).include(SECAO).withTags(TAGS_DO_AXE).analyze();

  // Os quatro estados do projeto, com e sem código, com e sem demonstração e com planejadas estão
  // nas fixtures: um por vez no letreiro, e todos juntos sem JavaScript.
  test('com cada projeto aberto, o axe não acusa nada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrirOLetreiro(page, doProjeto({ celular: 'pt', tablet: 'en', desktop: 'pt' }));
    for (const qual of [0, 1, 2, 3]) {
      await escolher(page, qual);

      expect((await analisar(page)).violations, `projeto ${qual}`).toEqual([]);
    }
  });

  test('sem JavaScript, o axe não acusa nada', async ({ page }) => {
    await semJavaScript(page);
    await page.goto(`${site()}/${doProjeto({ celular: 'en', tablet: 'pt', desktop: 'en' })}/`);
    expect(await abertos(page)).toEqual([0, 1, 2, 3]);

    expect((await analisar(page)).violations).toEqual([]);
  });

  test('controle: o axe acusa um texto com pouco contraste', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrirOLetreiro(page);
    await acrescentarRegra(page, '.projetos-resumo { color: var(--superficie-recuo) }');

    expect((await analisar(page)).violations.map(({ id }) => id)).toEqual(['color-contrast']);
  });
});

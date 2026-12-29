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
  comPrazo(
    pagina,
    'os quadros',
    pagina.evaluate(
      () => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))),
    ),
  );

// Quanto espera cada passo que, sozinho, só pararia no prazo do teste, sem dizer onde (#248).
const PRAZO_MS = 10_000;

/** O que a página mostra quando uma espera estoura: diz se a seção está perto e quem já montou. */
async function ondeEsta(pagina: Page): Promise<string> {
  const medida = pagina.evaluate((secao) => {
    const topoDe = (seletor: string) =>
      Math.round(document.querySelector(seletor)?.getBoundingClientRect().top ?? NaN);
    // O menu fica de fora: não é do carregador, e nunca diz que montou.
    const ilhas = [
      ...document.querySelectorAll<HTMLElement>('[data-ilha]:not([data-ilha="menu"])'),
    ];
    return {
      rolagem: Math.round(window.scrollY),
      tela: window.innerHeight,
      topoDaSecao: topoDe(secao),
      topoDaIlha: topoDe(`${secao} [data-ilha]`),
      montadas: ilhas.filter((ilha) => 'montada' in ilha.dataset).map((ilha) => ilha.dataset.ilha),
      faltam: ilhas.filter((ilha) => !('montada' in ilha.dataset)).map((ilha) => ilha.dataset.ilha),
      pedidos: performance
        .getEntriesByType('resource')
        .map(({ name }) => name.split('/').at(-1))
        .filter((arquivo) => arquivo?.endsWith('.js')),
      letras: document.fonts.status,
      readyState: document.readyState,
      visivel: document.visibilityState,
    };
  }, SECAO);
  // A página que não responde também é uma resposta.
  const semResposta = new Promise<string>((pronto) =>
    setTimeout(() => pronto('a página não responde'), 2000),
  );
  return JSON.stringify(await Promise.race([medida.catch(String), semResposta]));
}

/** Espera o passo até o prazo; depois dele, falha dizendo qual foi e como estava a página. */
async function comPrazo<T>(pagina: Page, passo: string, espera: Promise<T>): Promise<T> {
  let relogio: NodeJS.Timeout | undefined;
  const estourou = new Promise<'estourou'>((pronto) => {
    relogio = setTimeout(() => pronto('estourou'), PRAZO_MS);
  });
  const resultado = await Promise.race([espera.then((valor) => ({ valor })), estourou]).finally(
    () => clearTimeout(relogio),
  );
  if (resultado !== 'estourou') return resultado.valor;
  throw new Error(`${passo}: ${PRAZO_MS} ms sem resposta. ${await ondeEsta(pagina)}`);
}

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

/**
 * Abre a página sem esperar o load, que o arquivo preso segura. Os scripts são async: o
 * domcontentloaded não espera a folha do site, e sem ela a seção fica bem mais abaixo.
 * Quem rolasse antes dela ficaria longe da seção quando ela chegasse (#248).
 */
async function abrirSemOLoad(pagina: Page): Promise<void> {
  await pagina.goto(`${site()}/pt/`, { waitUntil: 'domcontentloaded' });
  // Como em ecossistema.spec.ts: ela já vale quando o cabeçalho tem a caixa dele.
  await expect(pagina.getByRole('banner'), 'a folha do site').toHaveCSS('display', 'flex');
}

/** A seção logo abaixo da tela: perto o bastante para o arquivo dela ser pedido. */
async function chegarPerto(pagina: Page): Promise<void> {
  await pagina.locator(SECAO).evaluate((secao) => {
    const topo = secao.getBoundingClientRect().top - window.innerHeight - 10;
    window.scrollBy({ top: topo, behavior: 'instant' });
  });
}

/** A página com o letreiro já arrumado: a seção chega perto, ainda fora da tela, e fica um aberto. */
async function abrirOLetreiro(pagina: Page, idioma = 'pt'): Promise<void> {
  await pagina.goto(`${site()}/${idioma}/`, { waitUntil: 'load' });
  await chegarPerto(pagina);
  await expect(pagina.locator('[data-um-aberto]')).toHaveCount(1);
}

/** Abre um projeto pelo teclado: o mouse já o abriria no caminho até ele. */
async function escolher(pagina: Page, qual: number): Promise<void> {
  await nome(pagina, qual).press('Enter');
  await expect.poll(() => abertos(pagina)).toEqual([qual]);
}

const analisar = (pagina: Page) =>
  new AxeBuilder({ page: pagina }).include(SECAO).withTags(TAGS_DO_AXE).analyze();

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
    // Sem esperar o load: no Firefox, o arquivo que não chega o segura.
    await page.goto(`${site()}/pt/#projetos`, { waitUntil: 'domcontentloaded' });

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

  // Fechar o de cima levaria o nome para fora da tela. No celular, com o toque e a rolagem suave.
  test('o nome escolhido para a 16 px do alto da tela', async ({ page }) => {
    const comToque = doProjeto({ celular: true, tablet: false, desktop: false });
    await page.emulateMedia({ reducedMotion: comToque ? 'no-preference' : 'reduce' });
    await page.setViewportSize({ width: doProjeto(NO_PROJETO), height: 400 });
    await abrirOLetreiro(page);
    await nome(page, 1).evaluate((botao, anel) => {
      window.scrollBy({ top: botao.getBoundingClientRect().top - anel - 1, behavior: 'instant' });
    }, ANEL);

    if (comToque) await nome(page, 1).dispatchEvent('click');
    else await escolher(page, 1);

    await expect(nome(page, 1)).toHaveAttribute('aria-expanded', 'true');
    // O WebKit só rola px inteiros, e a rolagem suave dele para até 3 px antes do alvo (medido em
    // 2026-12-24). O anel de foco, de 7 px, cabe do mesmo jeito.
    const folga = comToque ? 3 : 1;
    const longeDos16 = () =>
      nome(page, 1).evaluate((botao) => Math.abs(botao.getBoundingClientRect().top - 16));
    await expect.poll(longeDos16).toBeLessThan(folga);
    // E continua ali, com tudo parado.
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document
              .getAnimations()
              .filter((uma) => uma.playState === 'running' && uma instanceof CSSTransition).length,
        ),
      )
      .toBe(0);
    await quadros(page);
    expect(await longeDos16()).toBeLessThan(folga);
  });

  /** A seção no alto da tela, com o mouse ao lado dela. */
  async function comOMouse(pagina: Page): Promise<void> {
    await pagina.emulateMedia({ reducedMotion: 'reduce' });
    await pagina.setViewportSize({
      width: doProjeto({ celular: 1000, tablet: 1280, desktop: 1920 }),
      height: 900,
    });
    await abrirOLetreiro(pagina);
    await pagina
      .locator('h2#projetos')
      .evaluate((titulo) => titulo.scrollIntoView({ behavior: 'instant' }));
    await pagina.mouse.move(2, 2);
  }
  async function meioDoNome(pagina: Page, qual: number): Promise<{ x: number; y: number }> {
    const caixa = await nome(pagina, qual).boundingBox();
    if (!caixa) throw new Error('o nome não está na tela');
    return { x: caixa.x + 60, y: caixa.y + caixa.height / 2 };
  }

  test('o mouse abre o nome a que chega', async ({ page }) => {
    await comOMouse(page);

    for (const qual of [1, 2, 0]) {
      const { x, y } = await meioDoNome(page, qual);
      await page.mouse.move(2, y);
      await page.mouse.move(x, y);

      await expect.poll(() => abertos(page)).toEqual([qual]);
    }
  });

  test('a página que rola debaixo do mouse não abre nada; o mouse que volta ao nome, sim', async ({
    page,
  }) => {
    await comOMouse(page);
    const { x, y } = await meioDoNome(page, 2);
    // O mouse para logo acima da lista, fora dela. Em cima de um nome, ele o abriria, e o teste leria
    // o aberto antes ou depois da troca, conforme a pressa da máquina (#255).
    const foraDaLista = ((await page.locator('.projetos-lista').boundingBox())?.y ?? NaN) - 10;
    await page.mouse.move(2, foraDaLista);
    await page.mouse.move(x, foraDaLista);
    await quadros(page);
    expect(await abertos(page)).toEqual([0]);

    // A página sobe até o meio do nome chegar ao mouse.
    await page.evaluate(
      (quanto) => window.scrollBy({ top: quanto, behavior: 'instant' }),
      y - foraDaLista,
    );
    await quadros(page);
    const sobOMouse = await page.evaluate(
      ([px = 0, py = 0]) => document.elementFromPoint(px, py)?.textContent,
      [x, foraDaLista],
    );
    expect(sobOMouse, 'o nome chegou ao mouse').toBe(await nome(page, 2).textContent());

    await page.mouse.move(x + 1, foraDaLista);
    await quadros(page);
    expect(await abertos(page)).toEqual([0]);

    await page.mouse.move(2, foraDaLista);
    await page.mouse.move(x, foraDaLista);
    await expect.poll(() => abertos(page)).toEqual([2]);
  });

  // O nome que abre sobe, e o link do código para onde ele estava.
  test('quem passa o mouse por um nome e clica não sai do site', async ({ page }) => {
    await comOMouse(page);
    const { y } = await meioDoNome(page, 1);
    const doLink = await page.locator(`${PROJETOS} .projetos-link`).first().boundingBox();
    const x = (doLink?.x ?? 0) + 20;
    const cliques: string[] = [];
    await page.exposeFunction('anotarOClique', (onde: string) => cliques.push(onde));
    await page.evaluate(() => {
      window.addEventListener('click', (evento) => {
        const link = (evento.target as Element).closest('a');
        void (window as unknown as { anotarOClique: (onde: string) => void }).anotarOClique(
          `${link ? 'link' : 'outro'} ${evento.defaultPrevented ? 'barrado' : 'solto'}`,
        );
        evento.preventDefault();
      });
    });
    await page.mouse.move(2, y);
    await page.mouse.move(x, y);
    await expect.poll(() => abertos(page)).toEqual([1]);
    const link = page.locator(`${PROJETOS} .projetos-link:visible`).first();
    const caixa = await link.boundingBox();
    if (!caixa) throw new Error('falta o link');

    await page.mouse.click(caixa.x + 10, caixa.y + 10);
    await expect.poll(() => cliques).toEqual(['link barrado']);
    await page.waitForTimeout(800);
    await page.mouse.click(caixa.x + 10, caixa.y + 10);
    await expect.poll(() => cliques).toEqual(['link barrado', 'link solto']);
  });
});

test.describe('o letreiro se arruma sem mover o que se lê', () => {
  // O arquivo da seção fica preso até o teste soltar.
  async function segurarOArquivo(
    pagina: Page,
  ): Promise<{ pedido: Promise<true>; soltar: () => void }> {
    const { promise: solto, resolve: soltar } = Promise.withResolvers<true>();
    const { promise: pedido, resolve: pedir } = Promise.withResolvers<true>();
    await pagina.route(ARQUIVO, async (rota) => {
      pedir(true);
      await solto;
      await rota.continue();
    });
    return { pedido, soltar: () => soltar(true) };
  }
  // Os quadros de o vigia avisar, o React desenhar e o navegador rolar.
  const assentar = async (pagina: Page) => {
    for (let vez = 0; vez < 3; vez += 1) await quadros(pagina);
  };
  const alturaDoContato = (pagina: Page) =>
    pagina.evaluate(() => document.getElementById('contato')?.getBoundingClientRect().top ?? NaN);

  /**
   * A rede lenta: o arquivo é pedido com a seção abaixo da tela e só chega com a pessoa no contato.
   * Devolve onde o título dele estava na tela.
   */
  async function chegarAoContatoAntesDoArquivo(pagina: Page): Promise<number> {
    await pagina.emulateMedia({ reducedMotion: 'reduce' });
    await pagina.setViewportSize(
      doProjeto({
        celular: { width: 360, height: 740 },
        tablet: { width: 768, height: 600 },
        desktop: { width: 1280, height: 500 },
      }),
    );
    const { pedido, soltar } = await segurarOArquivo(pagina);
    await abrirSemOLoad(pagina);
    await chegarPerto(pagina);
    await comPrazo(pagina, 'o pedido do arquivo da seção', pedido);
    const topoDaSecao = await pagina
      .locator(SECAO)
      .evaluate((secao) => secao.getBoundingClientRect().top);
    expect(topoDaSecao, 'a página não passou da seção').toBeGreaterThan(0);
    // Pelo estado: antes do load, a promessa document.fonts.ready às vezes não termina no WebKit.
    await expect.poll(() => pagina.evaluate(() => document.fonts.status)).toBe('loaded');
    await pagina
      .locator('#contato')
      .evaluate((titulo) => titulo.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await assentar(pagina);
    const antes = await alturaDoContato(pagina);
    expect(antes, 'o contato está à vista').toBeGreaterThanOrEqual(0);
    expect(antes, 'o contato está à vista').toBeLessThan(pagina.viewportSize()?.height ?? 0);
    soltar();
    await expect(pagina.locator('.projetos-botao')).toHaveCount(4);
    await assentar(pagina);
    return antes;
  }

  // A causa provável das paradas no CI (#248): o HTML inteiro chega antes da folha do site. Quem
  // rola sem ela acaba abaixo da seção: no desktop, tão longe que ela não pede o arquivo.
  test('com a folha do site atrasada, a seção ainda pede o arquivo dela', async ({ page }) => {
    const atrasadas: string[] = [];
    const html = page.waitForEvent('domcontentloaded');
    await page.route(`${site()}/assets/*.css`, async (rota) => {
      atrasadas.push(rota.request().url());
      await html;
      // O tempo de uma rolagem apressada acontecer antes da folha.
      await page.waitForTimeout(500);
      await rota.continue();
    });

    await chegarAoContatoAntesDoArquivo(page);

    expect(atrasadas, 'a folha atrasou').toHaveLength(1);
    expect(await abertos(page)).toEqual([0, 1, 2, 3]);
  });

  // O WebKit não compensa a página que encurta mais do que resta abaixo da tela: ele para no fim
  // dela, e o contato sairia do lugar.
  test('o arquivo que chega com a pessoa no contato não move o contato', async ({ page }) => {
    const antes = await chegarAoContatoAntesDoArquivo(page);

    expect(await alturaDoContato(page)).toBeCloseTo(antes, 1);
    expect(await abertos(page)).toEqual([0, 1, 2, 3]);
  });

  test('controle: a página que encurta acima da tela, sem compensação, move o contato', async ({
    page,
  }) => {
    const antes = await chegarAoContatoAntesDoArquivo(page);
    // Só no <html>, ela não desliga a compensação do Chromium e do Firefox no celular.
    await acrescentarRegra(page, '* { overflow-anchor: none }');
    await acrescentarRegra(page, '.projetos-lista { height: 300px; overflow: hidden }');
    await assentar(page);

    expect(Math.abs((await alturaDoContato(page)) - antes)).toBeGreaterThan(50);
  });

  test('quem sobe do contato vê todos abertos, até passar acima da lista', async ({ page }) => {
    await chegarAoContatoAntesDoArquivo(page);
    const pe = (alvo: Locator) => alvo.evaluate((um) => um.getBoundingClientRect().bottom);
    const ultimo = page.locator(PROJETOS).last();
    await ultimo.evaluate((um) => um.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await assentar(page);
    expect(await pe(ultimo), 'a lista está na tela').toBeGreaterThan(0);
    expect(await abertos(page)).toEqual([0, 1, 2, 3]);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));

    await expect.poll(() => abertos(page)).toEqual([0]);
  });

  // Numa tela alta, os detalhes aparecem já com a página no alto: a lista nunca fica abaixo dela.
  test('na tela alta, os projetos fecham quando a seção sai por cima, e nada à vista salta', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(
      doProjeto({
        celular: { width: 1080, height: 1920 },
        tablet: { width: 1024, height: 1366 },
        desktop: { width: 2560, height: 1600 },
      }),
    );
    await page.goto(`${site()}/pt/`, { waitUntil: 'load' });
    await expect(page.locator('.projetos-botao')).toHaveCount(4);
    await assentar(page);
    expect(await abertos(page), 'os detalhes já estão na tela').toEqual([0, 1, 2, 3]);
    await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
    // Põe o pé da lista, ou o da seção, 2 px acima da tela, e mede no mesmo passo, antes de a
    // página saber que a rolagem parou.
    const passarDe = (qual: 'lista' | 'secao') =>
      page.evaluate((qual) => {
        const lista = document.querySelector('.projetos-lista');
        const secao = lista?.closest('section');
        const peDe = (um?: Element | null) => um?.getBoundingClientRect().bottom ?? NaN;
        const top = peDe(qual === 'lista' ? lista : secao) + 2;
        window.scrollBy({ top, behavior: 'instant' });
        const habilidades = document.getElementById('habilidades');
        return {
          habilidades: habilidades?.getBoundingClientRect().top ?? NaN,
          peDaSecao: peDe(secao),
        };
      }, qual);
    const topoDasHabilidades = () =>
      page.evaluate(
        () => document.getElementById('habilidades')?.getBoundingClientRect().top ?? NaN,
      );

    // Com o pé da seção à vista, o navegador se guia por ela, e não compensaria.
    const semALista = await passarDe('lista');
    expect(semALista.peDaSecao, 'o pé da seção está à vista').toBeGreaterThan(0);
    await assentar(page);
    expect(Math.abs((await topoDasHabilidades()) - semALista.habilidades)).toBeLessThanOrEqual(1);
    expect(await abertos(page)).toEqual([0, 1, 2, 3]);

    const semASecao = await passarDe('secao');
    await expect.poll(() => abertos(page)).toEqual([0]);
    await assentar(page);
    expect(Math.abs((await topoDasHabilidades()) - semASecao.habilidades)).toBeLessThanOrEqual(1);

    // E o mouse volta a abrir o nome a que chega.
    await levarAoMeio(nome(page, 1));
    await page.mouse.move(1, 1);
    await nome(page, 1).hover();
    await expect.poll(() => abertos(page)).toEqual([1]);
  });

  test('na tela alta, o menu leva a Habilidades, mesmo com os projetos fechando no caminho', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize(
      doProjeto({
        celular: { width: 1080, height: 1920 },
        tablet: { width: 1024, height: 1366 },
        desktop: { width: 2560, height: 1600 },
      }),
    );
    await page.goto(`${site()}/pt/`, { waitUntil: 'load' });
    await expect(page.locator('.projetos-botao')).toHaveCount(4);
    // Daqui em diante a rolagem é suave (src/ilhas/ilhas.tsx).
    await expect(page.locator('html[data-carregada]')).toHaveCount(1);
    expect(await abertos(page), 'os detalhes já estão na tela').toEqual([0, 1, 2, 3]);

    await page.getByRole('banner').getByRole('link', { name: 'Habilidades' }).click();

    await expect.poll(() => abertos(page)).toEqual([0]);
    await assentar(page);
    // Os 32 px de respiro acima do título (base.css), com a folga da rolagem suave do WebKit.
    const longeDos32 = () =>
      page
        .locator('#habilidades')
        .evaluate((titulo) => Math.abs(titulo.getBoundingClientRect().top - 32));
    await expect.poll(longeDos32).toBeLessThanOrEqual(3);
  });

  test('os projetos que fecham abaixo da tela não movem o primeiro nem o nome do segundo', async ({
    page,
  }) => {
    await chegarAoContatoAntesDoArquivo(page);
    expect(await abertos(page)).toEqual([0, 1, 2, 3]);
    // Rola, se for o caso, e mede no mesmo passo, antes de o vigia poder fechar os projetos.
    const medir = (levarOSegundoParaBaixo: boolean) =>
      page.evaluate((levar) => {
        const topoDe = (seletor: string, qual: number) =>
          document.querySelectorAll(seletor)[qual]?.getBoundingClientRect().top ?? NaN;
        const top = topoDe('.projetos-detalhe', 1) - window.innerHeight - 2;
        if (levar) window.scrollBy({ top, behavior: 'instant' });
        return {
          primeiroNome: topoDe('.projetos-nome', 0),
          primeiroResumo: topoDe('.projetos-resumo', 0),
          segundoNome: topoDe('.projetos-nome', 1),
        };
      }, levarOSegundoParaBaixo);
    const antes = await medir(true);

    await expect.poll(() => abertos(page)).toEqual([0]);

    const depois = await medir(false);
    expect(Math.abs(depois.primeiroNome - antes.primeiroNome)).toBeLessThanOrEqual(1);
    expect(Math.abs(depois.primeiroResumo - antes.primeiroResumo)).toBeLessThanOrEqual(1);
    expect(Math.abs(depois.segundoNome - antes.segundoNome)).toBeLessThanOrEqual(1);
  });

  test('quem chega com os detalhes na tela os lê até eles ficarem abaixo dela', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // O arquivo só chega com o último projeto já na tela.
    const { pedido, soltar } = await segurarOArquivo(page);
    await abrirSemOLoad(page);
    await levarAoMeio(page.locator(PROJETOS).nth(2));
    await comPrazo(page, 'o pedido do arquivo da seção', pedido);
    soltar();
    await expect(page.locator('.projetos-botao')).toHaveCount(4);
    await quadros(page);

    expect(await abertos(page)).toEqual([0, 1, 2, 3]);
    expect((await analisar(page)).violations, 'com todos abertos').toEqual([]);

    await page.evaluate(() => window.scrollTo({ top: 1e6, behavior: 'instant' }));
    await assentar(page);
    expect(await abertos(page), 'acima da tela, eles esperam').toEqual([0, 1, 2, 3]);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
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

  test('a montagem espera a seção chegar, e roda uma vez a cada troca', async ({ page }) => {
    await page.addInitScript(() => {
      document.addEventListener('animationstart', ({ animationName }) => {
        if (animationName !== 'projetos-cresce') return;
        const { dataset } = document.documentElement;
        dataset.montagens = String(Number(dataset.montagens ?? 0) + 1);
      });
    });
    // Baixa: numa tela alta, a seção já aparece quando a página abre.
    await page.setViewportSize({ width: doProjeto(NO_PROJETO), height: 500 });
    const montagens = () =>
      page.evaluate(() => Number(document.documentElement.dataset.montagens ?? 0));
    await abrirOLetreiro(page);
    const estados = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((uma) => (uma as CSSAnimation).animationName?.startsWith('projetos-'))
        .map(({ playState }) => playState),
    );
    expect(estados.length, 'a peça, a malha, o chão e a cor').toBe(4);
    expect(new Set(estados)).toEqual(new Set(['paused']));

    await levarAoMeio(nome(page, 1));
    await expect.poll(montagens).toBe(1);
    await escolher(page, 1);
    await expect.poll(montagens).toBe(2);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await escolher(page, 2);
    await quadros(page);
    expect(await montagens(), 'com movimento reduzido').toBe(2);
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
  // O aberto não depende da cor.
  await expect(page.locator(`${PROJETOS} h3`).first()).toHaveCSS(
    'text-decoration-line',
    'underline',
  );
  await expect(page.locator(`${PROJETOS} h3`).nth(1)).toHaveCSS('text-decoration-line', 'none');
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

// O navegador arredonda cada medida a 1/64 de px (0,0156): duas caixas coladas parecem se cruzar
// por até um passo desses.
const ARREDONDAMENTO = 0.02;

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
          const baixos = page
            .locator('.projetos-botao')
            .evaluateAll((botoes) =>
              botoes
                .map((botao) => botao.getBoundingClientRect().height)
                .filter((alto) => alto < 44),
            );
          expect(await baixos, 'o alvo de toque de cada nome').toEqual([]);
        }
      }
    });

  // https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html
  test('com o espaçamento da WCAG 1.4.12, nada transborda nem se cobre', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({
      width: doProjeto({ celular: 320, tablet: 768, desktop: 1000 }),
      height: 900,
    });
    await abrirOLetreiro(page);
    // A altura da caixa não serve: no desktop, o resumo estica até a coluna ao lado.
    const espacamento = () =>
      page
        .locator('.projetos-resumo')
        .first()
        .evaluate((texto) => {
          const { lineHeight, letterSpacing } = getComputedStyle(texto);
          return { linha: parseFloat(lineHeight), letras: parseFloat(letterSpacing) };
        });
    const antes = await espacamento();
    await acrescentarRegra(
      page,
      `${SECAO} * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }`,
    );
    await acrescentarRegra(page, `${SECAO} p { margin-bottom: 2em !important }`);
    for (const qual of [0, 1, 2, 3]) {
      await escolher(page, qual);
      await quadros(page);

      expect(cruzamentos(await caixasDaSecao(page)), `projeto ${qual}`).toEqual([]);
      expect(await transbordam(page), `projeto ${qual}`).toEqual([]);
    }
    await escolher(page, 0);
    const depois = await espacamento();
    expect(depois.linha, 'o espaçamento das linhas valeu').toBeGreaterThan(antes.linha);
    expect(depois.letras, 'o espaçamento das letras valeu').toBeGreaterThan(antes.letras);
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
  // O axe não mede quem tem aria-disabled, e o nome aberto tem.
  // https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
  const letraDoNome = (pagina: Page, qual: number) =>
    nome(pagina, qual).evaluate((botao) => {
      const luminancia = (cor: string) => {
        const [r = 0, g = 0, b = 0] = (cor.match(/[\d.]+/g) ?? [])
          .slice(0, 3)
          .map((valor) => Number(valor) / 255)
          .map((valor) => (valor <= 0.04045 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const fundo = getComputedStyle(document.body).backgroundColor;
      const contraste = (cor: string) => {
        // O transparente deixa ver o fundo.
        const [menor = 0, maior = 0] = [
          luminancia(/, 0\)$/.test(cor) ? fundo : cor),
          luminancia(fundo),
        ].sort((a, b) => a - b);
        return (maior + 0.05) / (menor + 0.05);
      };
      const estilo = getComputedStyle(botao);
      return {
        contraste: contraste(estilo.color),
        tamanho: parseFloat(estilo.fontSize),
        peso: Number(estilo.fontWeight),
        // Sem largura, o contorno não aparece, seja qual for a cor.
        contorno:
          parseFloat(estilo.webkitTextStrokeWidth) > 0
            ? contraste(estilo.webkitTextStrokeColor)
            : 1,
      };
    });

  // Os quatro estados do projeto, com e sem código, com e sem demonstração e com planejadas estão
  // nas fixtures: um por vez no letreiro, e todos juntos sem JavaScript.
  // Na menor largura de cada tamanho, onde os nomes são menores: o do projeto em sinal tem 3,4:1, que
  // só basta para letra grande (24 px, ou 18,66 px em negrito).
  test('com cada projeto aberto, o axe não acusa nada, e mede o contraste do nome', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({
      width: doProjeto<readonly [number, ...number[]]>(LARGURAS)[0],
      height: 900,
    });
    await abrirOLetreiro(page, doProjeto({ celular: 'pt', tablet: 'en', desktop: 'pt' }));
    for (const qual of [0, 1, 2, 3]) {
      await escolher(page, qual);

      expect((await analisar(page)).violations, `projeto ${qual}`).toEqual([]);
      const { contraste, tamanho, peso } = await letraDoNome(page, qual);
      expect(contraste, `projeto ${qual}`).toBeGreaterThanOrEqual(3);
      expect(tamanho, `projeto ${qual}`).toBeGreaterThanOrEqual(18.66);
      expect(peso, `projeto ${qual}`).toBeGreaterThanOrEqual(700);
      // O nome fechado tem a letra na cor do fundo: só o contorno o mostra, e o axe não o acusa.
      const fechado = await letraDoNome(page, (qual + 1) % 4);
      expect(fechado.contraste, 'a letra do fechado é a do fundo').toBeCloseTo(1);
      expect(fechado.contorno, `ao lado do projeto ${qual}`).toBeGreaterThanOrEqual(3);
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

  test('controle: a medida do nome acusa uma cor clara demais', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrirOLetreiro(page);
    await acrescentarRegra(page, '.projetos-botao { color: var(--bot-designer) !important }');

    expect((await letraDoNome(page, 0)).contraste).toBeLessThan(3);
  });

  for (const [caso, regra] of [
    ['transparente', '-webkit-text-stroke-color: transparent'],
    ['sem largura', '-webkit-text-stroke-width: 0'],
  ] as const)
    test(`controle: a medida do nome fechado acusa o contorno ${caso}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await abrirOLetreiro(page);
      expect((await letraDoNome(page, 1)).contorno).toBeGreaterThanOrEqual(3);
      await acrescentarRegra(page, `.projetos-nome { ${regra} !important }`);

      expect((await letraDoNome(page, 1)).contorno).toBeLessThan(3);
    });
});

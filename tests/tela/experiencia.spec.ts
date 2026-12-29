// A experiência no navegador (R-05), com as fixtures, que têm duas, e com uma, três e quatro feitas a
// partir delas: tudo à vista sem JavaScript; no desktop, uma porta aberta por vez, com clique, toque,
// teclado e mouse; no celular, todas abertas, e o bot na que está sendo lida; o movimento reduzido; nada
// cortado na porta aberta, com a letra em 16, 20 e 32 px e com o espaçamento da WCAG 1.4.12; o alto
// contraste e o axe. O HTML é conferido em src/secoes/experiencia/Experiencia.test.tsx, e a ilha, em
// Experiencia.ilha.test.tsx.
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
// A largura do projeto e as bordas da quebra do CSS perto dela, de 320 a 1920 px.
const LARGURAS = {
  celular: [320, 360, 767],
  tablet: [768, 999],
  desktop: [1000, 1280, 1920],
} as const;
const LETRAS = ['16px', '20px', '32px'] as const;
// Os dois arranjos passam pelos três projetos, cada um numa largura.
const LADO_A_LADO = { celular: 1000, tablet: 1280, desktop: 1920 };
const EMPILHADAS = { celular: 360, tablet: 768, desktop: 999 };

const SECAO = 'section[aria-labelledby="experiencia"]';
const portas = (pagina: Page) => pagina.locator(`${SECAO} article`);
const botoes = (pagina: Page) => pagina.locator(SECAO).getByRole('button');
const bot = (pagina: Page) => pagina.locator('.experiencia-bot');

async function alargar(pagina: Page, larguras: Record<Tamanho, number>): Promise<void> {
  await pagina.setViewportSize({ width: doProjeto(larguras), height: 900 });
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

// Uma porta por nome, no HTML e nas propriedades da ilha, com o conteúdo das duas das fixtures. Ao
// montar, o React só confere o texto; que as classes são as do componente, prova o Experiencia.test.tsx.
const CORES = ['topo', 'builder', 'revisao'];
async function comAsPortas(pagina: Page, nomes: readonly string[]): Promise<void> {
  await pagina.route(`${site()}/pt/`, async (rota) => {
    const resposta = await rota.fetch();
    const html = await resposta.text();
    const [, propriedades = ''] =
      /data-ilha="experiencia" data-propriedades="([^"]+)"/.exec(html) ?? [];
    const originais = JSON.parse(propriedades.replaceAll('&quot;', '"')) as {
      portas: { id: string; nome: { texto: string } }[];
    };
    const artigos = html.match(/<article class="experiencia-porta.*?<\/article>/gs) ?? [];
    if (originais.portas.length !== 2 || artigos.length !== 2)
      throw new Error('as fixtures não têm mais duas experiências');

    const novas = nomes.map((nome, i) => {
      const {
        id,
        nome: antigo,
        ...resto
      } = originais.portas[i % 2] as (typeof originais.portas)[0];
      const artigo = (artigos[i % 2] as string)
        .replace(/experiencia-porta-\w+/, `experiencia-porta-${CORES[i % 3]}`)
        .replace(`id="experiencia-${id}"`, `id="experiencia-${id}-${i}"`)
        .replace(
          /<h3 class="[^"]+"/,
          `<h3 class="experiencia-nome${nome.length > 9 ? ' experiencia-nome-comprido' : ''}"`,
        )
        .replace(`>${antigo.texto}</h3>`, `>${nome}</h3>`);
      return { artigo, porta: { ...resto, id: `${id}-${i}`, nome: { texto: nome } } };
    });
    const arranjo =
      nomes.length > 3 ? '' : ` experiencia-lado-a-lado experiencia-lado-a-lado-${nomes.length}`;
    const body = html
      .replace(
        propriedades,
        JSON.stringify({ portas: novas.map(({ porta }) => porta) }).replaceAll('"', '&quot;'),
      )
      .replace(/ experiencia-lado-a-lado experiencia-lado-a-lado-2/, arranjo)
      .replace(artigos.join(''), novas.map(({ artigo }) => artigo).join(''));
    return rota.fulfill({ response: resposta, body });
  });
}

/**
 * Chega à seção e espera a ilha: só ela põe a vez numa porta. A abertura do topo cobre a página na
 * chegada, e o mouse não passaria dela.
 */
async function chegar(pagina: Page, caminho = '/pt/'): Promise<void> {
  await pagina.goto(`${site()}${caminho}`);
  await expect(pagina.locator('.topo-abertura')).toBeHidden();
  await pagina.locator(SECAO).scrollIntoViewIfNeeded();
  await expect(pagina.locator('[data-porta="da-vez"]')).toHaveCount(1);
}

/** Com movimento reduzido nada tem vez ao chegar: a ilha está pronta quando os botões aparecem. */
async function chegarSemMovimento(pagina: Page, quantosBotoes: number): Promise<void> {
  await pagina.emulateMedia({ reducedMotion: 'reduce' });
  const chegou = pagina.waitForResponse(/Experiencia\.ilha-[\w-]+\.js$/);
  await pagina.goto(`${site()}/pt/`);
  await pagina.locator(SECAO).scrollIntoViewIfNeeded();
  await chegou;
  await expect(botoes(pagina)).toHaveCount(quantosBotoes);
}

const larguras = (pagina: Page) =>
  portas(pagina).evaluateAll((todas) =>
    todas.map((porta) => Math.round(porta.getBoundingClientRect().width)),
  );

/** Só a porta `aberta` diz que está aberta, mostra os itens e tem 2,9 vezes a largura das outras. */
async function conferirAberta(pagina: Page, aberta: number): Promise<void> {
  await expect(botoes(pagina).first()).toBeVisible();
  const quantas = await botoes(pagina).count();
  for (let i = 0; i < quantas; i += 1) {
    await expect(botoes(pagina).nth(i)).toHaveAttribute('aria-expanded', String(i === aberta));
    await expect(portas(pagina).nth(i).getByRole('listitem').first()).toBeVisible({
      visible: i === aberta,
    });
  }
  await expect(async () => {
    const medidas = await larguras(pagina);
    const fechada = medidas[(aberta + 1) % quantas] as number;
    expect((medidas[aberta] as number) / fechada).toBeCloseTo(2.9, 1);
  }).toPass();
}

/** O bot pisa na borda de cima da porta, 3 px para dentro, na cor dela. */
async function conferirOBot(pagina: Page, porta: number, onde: number): Promise<void> {
  await expect(async () => {
    const [doBot, daPorta] = [
      await bot(pagina).boundingBox(),
      await portas(pagina).nth(porta).boundingBox(),
    ];
    if (!doBot || !daPorta) throw new Error('sem bot ou sem porta');
    expect(Math.abs(doBot.x + doBot.width / 2 - (daPorta.x + daPorta.width * onde))).toBeLessThan(
      2,
    );
    expect(Math.abs(doBot.y + doBot.height - 3 - daPorta.y)).toBeLessThan(1.5);
    const cor = await portas(pagina)
      .nth(porta)
      .evaluate((e) => getComputedStyle(e).backgroundColor);
    const doCorpo = await bot(pagina)
      .locator('circle')
      .evaluate((e) => getComputedStyle(e).fill);
    expect(doCorpo).toBe(cor);
  }).toPass();
}

test.describe('sem JavaScript', () => {
  // Os scripts chegam vazios, e a folha, como a vê quem desligou o JavaScript.
  async function semJavaScript(pagina: Page): Promise<void> {
    await pagina.route(`${site()}/**`, async (rota) => {
      const tipo = rota.request().resourceType();
      if (tipo === 'script')
        return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
      if (tipo !== 'stylesheet') return rota.fallback();
      const resposta = await rota.fetch();
      const folha = await resposta.text();
      const body = folha.replaceAll(/\(scripting: ?enabled\)/g, '(width < 0px)');
      if (body === folha) throw new Error('a folha do site não pergunta por scripting');
      return rota.fulfill({ response: resposta, body });
    });
  }

  for (const [arranjo, larguraDaTela] of [
    ['lado a lado', LADO_A_LADO],
    ['uma sobre a outra', EMPILHADAS],
  ] as const)
    test(`${arranjo}, todas abertas, inteiras e sem botão, com a altura do conteúdo`, async ({
      page,
    }) => {
      await alargar(page, larguraDaTela);
      await semJavaScript(page);
      await page.goto(`${site()}/pt/`);

      await expect(portas(page).getByRole('heading', { level: 3 })).toHaveText([
        'Freelance',
        'CLT',
      ]);
      await expect(portas(page).getByRole('listitem')).toHaveCount(7);
      for (const item of await portas(page).getByRole('listitem').all())
        await expect(item).toBeVisible();
      await expect(botoes(page)).toHaveCount(0);
      expect(await defeitos(page)).toEqual([]);
      const sobra = await portas(page).evaluateAll((todas) => {
        const altura = (e: Element | null) => e?.getBoundingClientRect().height ?? 0;
        return (
          Math.max(...todas.map(altura)) -
          Math.max(...todas.map((porta) => altura(porta.firstElementChild)))
        );
      });
      expect(Math.abs(sobra)).toBeLessThan(1);
    });
});

test.describe('lado a lado, uma aberta por vez', () => {
  test.beforeEach(async ({ page }) => alargar(page, LADO_A_LADO));

  test('ao aparecer, a primeira abre; o clique abre a outra e leva o bot', async ({ page }) => {
    await chegar(page);
    await conferirAberta(page, 0);
    await conferirOBot(page, 0, 0.5);

    await botoes(page).nth(1).click();

    await conferirAberta(page, 1);
    await conferirOBot(page, 1, 0.5);
  });

  test('com três, cada uma abre, e a porta inteira responde ao clique', async ({ page }) => {
    await comAsPortas(page, ['Primeira', 'Segunda', 'Terceira']);
    await chegar(page);

    for (const i of [2, 1, 0]) {
      // No meio da porta, longe do nome.
      await portas(page).nth(i).click();

      await conferirAberta(page, i);
      await conferirOBot(page, i, 0.5);
    }
  });

  test('o clique em cima de um item também escolhe a porta', async ({ page }) => {
    await chegar(page);
    const item = await portas(page).first().getByRole('listitem').nth(1).boundingBox();
    if (!item) throw new Error('sem item');

    await page.mouse.click(item.x + 20, item.y + item.height / 2);

    await expect(portas(page).first()).toHaveAttribute('data-porta', 'escolhida');
  });

  test('o Tab passa pelas portas, com o anel dentro delas, e Enter e espaço abrem', async ({
    page,
  }) => {
    await chegar(page);
    await botoes(page).first().focus();
    // O foco dado por script só mostra o anel se veio do teclado.
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(botoes(page).nth(0)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(botoes(page).nth(1)).toBeFocused();

    const anel = await portas(page)
      .nth(1)
      .evaluate((porta) => {
        const { outlineStyle, outlineWidth, outlineOffset, outlineColor, color } =
          getComputedStyle(porta);
        return { outlineStyle, outlineWidth, outlineOffset, daLetra: outlineColor === color };
      });
    expect(anel).toEqual({
      outlineStyle: 'solid',
      outlineWidth: '3px',
      outlineOffset: '-13px',
      daLetra: true,
    });

    await page.keyboard.press('Enter');
    await conferirAberta(page, 1);
    await expect(botoes(page).nth(1)).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Space');
    await conferirAberta(page, 0);
  });

  test('o mouse abre a porta em que entra, e a roda dele continua rolando a página', async ({
    page,
  }) => {
    await chegar(page);
    await conferirAberta(page, 0);
    const caixa = await portas(page).nth(1).boundingBox();
    if (!caixa) throw new Error('sem porta');

    await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + 200);
    await page.mouse.move(caixa.x + caixa.width / 2 + 10, caixa.y + 200);
    await conferirAberta(page, 1);

    const antes = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 200);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(antes + 100);
  });

  test('a porta que chega ao mouse parado com a rolagem não abre', async ({ page }) => {
    await chegar(page);
    await conferirAberta(page, 0);
    // No alto da página, o mouse para onde a segunda porta vai chegar.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const segunda = portas(page).nth(1);
    const caixa = await segunda.boundingBox();
    if (!caixa) throw new Error('a segunda porta não está na página');
    await page.mouse.move(caixa.x + caixa.width / 2, 450);
    await segunda.evaluate((porta) => {
      porta.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    await expect
      .poll(() => segunda.evaluate((porta) => porta.matches(':hover')), 'o mouse está na porta')
      .toBe(true);

    await conferirAberta(page, 0);
    await expect(portas(page).first()).toHaveAttribute('data-porta', 'da-vez');
  });

  test('o bot salta em 760 ms, e a porta cresce em 750', async ({ page }) => {
    await chegar(page);
    await conferirAberta(page, 0);
    await conferirOBot(page, 0, 0.5);

    const { salto, subiu, porta, paraOLado, cor } = await page.evaluate(async () => {
      const lugar = document.querySelector('.experiencia-bot');
      const corpo = document.querySelector('.experiencia-corpo');
      const circulo = corpo?.querySelector('circle');
      const segunda = document.querySelectorAll('.experiencia-porta')[1];
      if (!lugar || !corpo || !circulo || !segunda) throw new Error('sem bot ou sem porta');
      const transicao = (elemento: Element, propriedade: string) => {
        const estilo = getComputedStyle(elemento);
        const qual = estilo.transitionProperty.split(', ').indexOf(propriedade);
        const [duracao, atraso] = [estilo.transitionDuration, estilo.transitionDelay].map(
          (tempos) => tempos.split(', ').at(qual % tempos.split(', ').length),
        );
        return qual < 0 ? 'nenhuma' : `${duracao}, depois de ${atraso}`;
      };
      const chao = corpo.getBoundingClientRect().y;
      segunda.querySelector('button')?.click();
      while (corpo.getAnimations().length === 0) await new Promise(requestAnimationFrame);
      const animacoes = corpo.getAnimations();
      const [subida] = animacoes;
      // No meio do salto, sem depender da pressa da máquina.
      for (const animacao of animacoes) animacao.pause();
      if (subida) subida.currentTime = 380;
      return {
        salto: subida?.effect?.getTiming().duration,
        subiu: Math.round(chao - corpo.getBoundingClientRect().y),
        porta: getComputedStyle(segunda).transitionDuration,
        paraOLado: transicao(lugar, 'left'),
        cor: transicao(circulo, 'fill'),
      };
    });

    expect({ salto, porta }).toEqual({ salto: 760, porta: '0.75s' });
    expect(subiu).toBeGreaterThan(50);
    expect(paraOLado, 'o caminho para o lado dura o salto').toBe('0.76s, depois de 0s');
    expect(cor, 'a cor muda de uma vez, no meio').toBe('0s, depois de 0.38s');
  });

  // Na aberta, o nome comprido também aparece inteiro: a fechada é que o corta.
  test('a porta fechada corta o nome na borda', async ({ page }) => {
    await chegar(page);
    await botoes(page).nth(1).click();
    await conferirAberta(page, 1);

    const fechada = portas(page).first();
    const sobra = await fechada.evaluate((porta) => {
      const nome = document.createRange();
      nome.selectNodeContents(porta.querySelector('h3') ?? porta);
      return nome.getBoundingClientRect().right - porta.getBoundingClientRect().right;
    });
    expect(sobra, 'o nome é mais largo que a porta').toBeGreaterThan(1);
    await expect(fechada).toHaveCSS('overflow-x', 'clip');
  });

  test('a porta que muda no meio do salto faz o bot partir de onde está', async ({ page }) => {
    await comAsPortas(page, ['Primeira', 'Segunda', 'Terceira']);
    await chegar(page);
    await conferirAberta(page, 0);

    const { subida, partida } = await page.evaluate(async () => {
      const corpo = document.querySelector('.experiencia-corpo');
      const abrir = document.querySelectorAll<HTMLElement>('.experiencia-botao');
      if (!corpo) throw new Error('sem bot');
      const saltoNovo = async (antigo?: Animation) => {
        while (!corpo.getAnimations()[0] || corpo.getAnimations()[0] === antigo)
          await new Promise(requestAnimationFrame);
        return corpo.getAnimations()[0] as Animation;
      };
      abrir[1]?.click();
      const primeiro = await saltoNovo();
      primeiro.pause();
      primeiro.currentTime = 380;
      const noAlto = getComputedStyle(corpo).translate;
      abrir[2]?.click();
      const segundo = await saltoNovo(primeiro);
      const [inicio] = (segundo.effect as KeyframeEffect).getKeyframes();
      return { subida: noAlto, partida: inicio?.translate };
    });

    expect(subida, 'o bot está no alto').toMatch(/^0px -\d/);
    expect(partida).toBe(subida);
  });

  // O conteúdo das fixtures passa um pouco da altura guardada, a do desenho.
  test('a ilha chega sem mexer a página', async ({ page }) => {
    const altura = () => page.locator(SECAO).evaluate((e) => e.getBoundingClientRect().height);
    let soltar: () => void = () => undefined;
    const solto = new Promise<void>((resolve) => (soltar = resolve));
    await page.route(/Experiencia\.ilha-[\w-]+\.js$/, async (rota) => {
      await solto;
      await rota.fallback();
    });
    await page.goto(`${site()}/pt/`);
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    await expect(botoes(page)).toHaveCount(0);
    const antes = await altura();

    soltar();
    await conferirAberta(page, 0);

    expect(Math.abs((await altura()) - antes)).toBeLessThan(12);
  });

  test('uma porta só ocupa a largura toda e não tem botão', async ({ page }) => {
    await comAsPortas(page, ['Primeira']);
    await chegar(page);

    await expect(botoes(page)).toHaveCount(0);
    await expect(portas(page).getByRole('listitem')).toHaveCount(3);
    const todas = await page.locator('.experiencia-portas').boundingBox();
    expect((await portas(page).boundingBox())?.width).toBeCloseTo(todas?.width ?? 0, 0);
    await conferirOBot(page, 0, 0.5);
  });
});

test.describe('com o toque', () => {
  test.use({ hasTouch: true });

  test('lado a lado, o toque abre a porta', async ({ page }) => {
    await alargar(page, LADO_A_LADO);
    await chegar(page);
    // Enquanto a primeira cresce, ela passa por baixo do dedo. Se isso acontece entre o toque e o click,
    // o click não é de nenhuma das duas, e nada abre.
    await conferirAberta(page, 0);

    await botoes(page).nth(1).tap();

    await conferirAberta(page, 1);
  });

  test('uma sobre a outra, o toque na porta chama o bot', async ({ page }) => {
    await alargar(page, EMPILHADAS);
    await chegar(page);

    await portas(page).nth(1).tap();

    await expect(portas(page).nth(1)).toHaveAttribute('data-porta', 'escolhida');
    await conferirOBot(page, 1, 0.8);
  });
});

test.describe('uma sobre a outra, todas abertas', () => {
  test('sem botão, e o bot vai para a que passa pelo meio da tela', async ({ page }) => {
    await alargar(page, EMPILHADAS);
    await chegar(page);
    await expect(botoes(page)).toHaveCount(0);

    for (const i of [1, 0]) {
      await portas(page)
        .nth(i)
        .evaluate((porta) => porta.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await conferirOBot(page, i, 0.8);
    }
    for (const item of await portas(page).getByRole('listitem').all())
      await expect(item).toBeVisible();
  });

  test('com quatro, também no desktop', async ({ page }) => {
    await alargar(page, LADO_A_LADO);
    await comAsPortas(page, ['Primeira', 'Segunda', 'Terceira', 'Quarta']);
    await chegar(page);

    await expect(botoes(page)).toHaveCount(0);
    const topos = await portas(page).evaluateAll((todas) =>
      todas.map((porta) => porta.getBoundingClientRect().top),
    );
    expect(topos).toEqual(topos.toSorted((a, b) => a - b));
    expect(new Set(topos).size).toBe(4);
    await portas(page)
      .nth(3)
      .evaluate((porta) => porta.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await conferirOBot(page, 3, 0.8);
  });
});

test('a tela que gira troca de arranjo com a seção montada', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await chegar(page);
  await expect(botoes(page)).toHaveCount(0);

  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(botoes(page)).toHaveCount(2);
  await botoes(page).nth(1).click();
  await conferirAberta(page, 1);
  await conferirOBot(page, 1, 0.5);

  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(botoes(page)).toHaveCount(0);
  for (const item of await portas(page).getByRole('listitem').all())
    await expect(item).toBeVisible();
});

test.describe('olhos do bot', () => {
  /** Se os olhos mudaram de desenho depois de o mouse andar pela seção. */
  async function osOlhosSeguem(pagina: Page): Promise<boolean> {
    const olhos = () =>
      bot(pagina)
        .locator('[data-olho]')
        .evaluateAll((todos) => todos.map((olho) => olho.getAttribute('d')).join());
    const caixa = await bot(pagina).boundingBox();
    if (!caixa) throw new Error('sem bot');
    const antes = await olhos();
    await pagina.mouse.move(caixa.x - 100, caixa.y + 20);
    await pagina.mouse.move(caixa.x - 110, caixa.y + 20);
    // Tempo de sobra para os olhos chegarem ao mouse: eles andam a cada quadro.
    await pagina.waitForTimeout(500);
    return (await olhos()) !== antes;
  }

  test('com movimento reduzido, ficam parados', async ({ page }) => {
    await alargar(page, LADO_A_LADO);
    await chegarSemMovimento(page, 2);

    expect(await osOlhosSeguem(page)).toBe(false);
  });

  test('controle: sem o pedido, seguem o mouse', async ({ page }) => {
    await alargar(page, LADO_A_LADO);
    await chegar(page);

    expect(await osOlhosSeguem(page)).toBe(true);
  });
});

test.describe('com movimento reduzido', () => {
  test('lado a lado, todas chegam abertas, o mouse não troca, e a escolha abre na hora', async ({
    page,
  }) => {
    await alargar(page, LADO_A_LADO);
    await chegarSemMovimento(page, 2);
    for (const i of [0, 1])
      await expect(botoes(page).nth(i)).toHaveAttribute('aria-expanded', 'true');
    const [primeira, segunda] = await larguras(page);
    expect(primeira).toBe(segunda);

    // Dois avisos em cada porta: o primeiro só diz onde o mouse está.
    const passarPelaPorta = async (qual: number) => {
      const caixa = await portas(page).nth(qual).boundingBox();
      if (!caixa) throw new Error('sem porta');
      await page.mouse.move(caixa.x + 60, caixa.y + 200);
      await page.mouse.move(caixa.x + 70, caixa.y + 200);
    };
    await passarPelaPorta(1);
    await expect(botoes(page).nth(0)).toHaveAttribute('aria-expanded', 'true');

    // Cada clique cai na porta dele, também com todas abertas.
    for (const i of [0, 1]) {
      await portas(page).nth(i).click();
      await conferirAberta(page, i);
    }
    await passarPelaPorta(0);
    await conferirAberta(page, 1);
    const mexendo = await page
      .locator(SECAO)
      .evaluate((secao) => secao.getAnimations({ subtree: true }).length);
    expect(mexendo).toBe(0);
  });

  test('uma sobre a outra, o bot não anda com a leitura', async ({ page }) => {
    await alargar(page, EMPILHADAS);
    await chegarSemMovimento(page, 0);

    await portas(page)
      .nth(1)
      .evaluate((porta) => porta.scrollIntoView({ block: 'center', behavior: 'instant' }));

    await expect(page.locator('[data-porta]')).toHaveCount(0);
    await conferirOBot(page, 0, 0.8);
  });
});

test('três paradas: cada nome cabe numa linha', async ({ page }) => {
  const linhas = () =>
    portas(page)
      .getByRole('heading')
      .evaluateAll((nomes) =>
        nomes.map((nome) => {
          const trecho = document.createRange();
          // O texto está no botão, e a caixa do botão não é uma linha.
          trecho.selectNodeContents(nome.querySelector('button') ?? nome);
          return new Set([...trecho.getClientRects()].map(({ top }) => Math.round(top))).size;
        }),
      );
  await alargar(page, LADO_A_LADO);
  await comAsPortas(page, ['Freelance', 'CLT', 'Suporte']);
  await chegarSemMovimento(page, 3);

  expect(await linhas()).toEqual([1, 1, 1]);

  await acrescentarRegra(page, '.experiencia-lado-a-lado-3 { --nome: calc(7 * var(--u)) }');
  expect(await linhas(), 'controle: no tamanho de duas portas, quebram').toEqual([2, 1, 2]);
});

// O texto que passa da porta ou cobre o de baixo, e o que o bot parado cobre. A porta fechada não
// conta: ela corta o nome no desenho, e o nome inteiro está no botão.
async function defeitos(pagina: Page): Promise<string[]> {
  return pagina.locator(SECAO).evaluate(async (secao) => {
    const achados: string[] = [];
    const oBot = secao.querySelector('.experiencia-bot');
    if (!oBot) throw new Error('sem bot');
    // Ele mede a porta no quadro em que ela muda de tamanho, e só então vai para o lugar.
    for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
    await Promise.allSettled(oBot.getAnimations().map(({ finished }) => finished));
    const doBot = oBot.getBoundingClientRect();
    for (const texto of secao.querySelectorAll('h2, h3, p, li')) {
      const { left, right, top, bottom } = texto.getBoundingClientRect();
      const longe =
        doBot.right <= left || doBot.left >= right || doBot.bottom <= top || doBot.top >= bottom;
      if (!longe) achados.push(`o bot cobre ${texto.textContent}`);
    }
    if (document.documentElement.scrollWidth > innerWidth) achados.push('a página rola de lado');
    const algumaTemAVez = secao.querySelector('.experiencia-uma-por-vez [data-porta]') !== null;
    for (const porta of secao.querySelectorAll('article')) {
      if (algumaTemAVez && !porta.hasAttribute('data-porta')) continue;
      const caixa = porta.getBoundingClientRect();
      let fim = caixa.top;
      for (const texto of porta.querySelectorAll('h3, p, li')) {
        const trecho = document.createRange();
        trecho.selectNodeContents(texto);
        const { left, right } = trecho.getBoundingClientRect();
        const { top, bottom } = texto.getBoundingClientRect();
        const nome = texto.textContent ?? '';
        if (left < caixa.left || right > caixa.right || bottom > caixa.bottom)
          achados.push(`${nome} passa da porta`);
        if (top < fim - 0.5) achados.push(`${nome} cobre o de cima`);
        fim = bottom;
      }
    }
    return achados;
  });
}

test.describe('nada cortado nem coberto na porta aberta', () => {
  // O nome mais largo que ainda fica no tamanho cheio, um comprido e uma palavra comprida.
  const NOMES = ['MMWWMMWWM', 'Empresa Fictícia de Exemplo', 'Desenvolvimentos', 'CLT'];

  for (const quantas of [1, 2, 3, 4])
    test(`com ${quantas}, com a letra em 16, 20 e 32 px`, async ({ page }) => {
      await comAsPortas(page, NOMES.slice(0, quantas));
      const comBotao = quantas > 1 && quantas < 4;
      const [primeira = 0, ...outras] = doProjeto<readonly number[]>(LARGURAS);
      await page.setViewportSize({ width: primeira, height: 900 });
      await chegarSemMovimento(page, comBotao && primeira >= 1000 ? quantas : 0);

      // Primeiro todas abertas, como chegam; depois, cada uma escolhida.
      for (let escolhida = -1; escolhida < quantas; escolhida += 1) {
        if (escolhida >= 0)
          await portas(page)
            .nth(escolhida)
            .click({ position: { x: 30, y: 60 } });
        for (const width of [primeira, ...outras, primeira]) {
          await page.setViewportSize({ width, height: 900 });
          for (const raiz of LETRAS) {
            await mudarALetra(page, raiz);
            expect
              .soft(await defeitos(page), `${width} px, letra ${raiz}, porta ${escolhida}`)
              .toEqual([]);
          }
        }
      }
    });

  // https://www.w3.org/TR/WCAG22/#text-spacing
  test('com o espaçamento de texto da WCAG 1.4.12', async ({ page }) => {
    const [primeira = 0, ...outras] = doProjeto<readonly number[]>(LARGURAS);
    await page.setViewportSize({ width: primeira, height: 900 });
    await chegarSemMovimento(page, primeira >= 1000 ? 2 : 0);
    await acrescentarRegra(
      page,
      `${SECAO} * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }`,
    );
    await acrescentarRegra(page, `${SECAO} p { margin-bottom: 2em !important }`);
    const aplicado = await portas(page)
      .getByRole('listitem')
      .first()
      .evaluate((item) => {
        const { letterSpacing, fontSize } = getComputedStyle(item);
        return parseFloat(letterSpacing) / parseFloat(fontSize);
      });
    expect(aplicado, 'o espaçamento foi aplicado').toBeCloseTo(0.12, 2);

    for (const escolhida of [-1, 0, 1]) {
      if (escolhida >= 0)
        await portas(page)
          .nth(escolhida)
          .click({ position: { x: 30, y: 60 } });
      for (const width of [primeira, ...outras, primeira]) {
        await page.setViewportSize({ width, height: 900 });
        expect.soft(await defeitos(page), `${width} px, porta ${escolhida}`).toEqual([]);
      }
    }
  });

  test('controle: acusa o nome que passa da porta e o texto que cobre outro', async ({ page }) => {
    await chegarSemMovimento(page, doProjeto({ celular: 0, tablet: 0, desktop: 2 }));
    expect(await defeitos(page)).toEqual([]);

    await acrescentarRegra(page, '.experiencia-nome { font-size: 40vw; white-space: nowrap }');
    await acrescentarRegra(page, '.experiencia-item { margin-top: -30px }');

    const achados = await defeitos(page);
    expect(achados).toContain('Freelance passa da porta');
    expect(achados).toContain('Exemplo de entrega 2 cobre o de cima');
  });

  test('controle: acusa o bot em cima do título e da porta de cima', async ({ page }) => {
    await alargar(page, EMPILHADAS);
    await chegarSemMovimento(page, 0);
    await acrescentarRegra(page, '.experiencia-portas { --chao: 0px; --vao: 0px; margin-top: 0 }');

    expect((await defeitos(page)).join()).toMatch(/^o bot cobre/);

    await portas(page)
      .nth(1)
      .click({ position: { x: 30, y: 60 } });
    await expect(portas(page).nth(1)).toHaveAttribute('data-porta', 'escolhida');
    // O último item da porta de cima.
    expect(await defeitos(page)).toContain('o bot cobre O que fiz e o resultado');
  });
});

test.describe('acessibilidade da seção', () => {
  const violacoes = async (pagina: Page) =>
    (await new AxeBuilder({ page: pagina }).include(SECAO).withTags(TAGS_DO_AXE).analyze())
      .violations;

  test('o axe não acusa nada com três, ao chegar e depois da escolha', async ({ page }) => {
    await alargar(page, { celular: 360, tablet: 1000, desktop: 1280 });
    await comAsPortas(page, ['Primeira', 'Segunda', 'Terceira']);
    await chegarSemMovimento(page, doProjeto({ celular: 0, tablet: 3, desktop: 3 }));
    expect(await violacoes(page)).toEqual([]);

    await portas(page)
      .nth(2)
      .click({ position: { x: 30, y: 60 } });
    await expect(portas(page).nth(2)).toHaveAttribute('data-porta', 'escolhida');
    expect(await violacoes(page)).toEqual([]);
  });

  test('no alto contraste, cada porta tem borda', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await chegar(page);

    for (const i of [0, 1]) {
      await expect(portas(page).nth(i)).toHaveCSS('border-top-style', 'solid');
      await expect(portas(page).nth(i)).toHaveCSS('border-top-width', '2px');
    }
  });
});

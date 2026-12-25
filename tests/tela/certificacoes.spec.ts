// A seção de certificações no navegador (R-19), com as fixtures: tudo à vista sem JavaScript, nada
// que passe da fita ou entre embaixo do bot, com a letra em 16, 20 e 32 px e com o espaçamento da
// WCAG, as fitas que se desenrolam, o alto contraste e o axe. O HTML é conferido em
// src/secoes/certificacoes/Certificacoes.test.tsx, e quem se mexe e quando, em
// Certificacoes.ilha.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
const SECAO = 'section[aria-labelledby="certificacoes"]';
const secao = (pagina: Page) => pagina.locator(SECAO);
const fitas = (pagina: Page) => pagina.locator('.certificacoes-fita');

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

// Uma regra a mais na folha do site, pelo CSSOM: um <style> novo a CSP bloquearia.
async function acrescentarRegra(pagina: Page, regra: string): Promise<void> {
  await pagina.evaluate((texto) => {
    const folha = document.styleSheets[0];
    if (!folha) throw new Error('a página não tem a folha do site');
    folha.insertRule(texto, folha.cssRules.length);
  }, regra);
}

// O corte de cada fita, como o navegador o calcula: 'none' é a fita inteira.
const cortes = (pagina: Page) =>
  pagina
    .locator('.certificacoes-tira')
    .evaluateAll((tiras) => tiras.map((tira) => getComputedStyle(tira).clipPath));
const ABERTAS = ['none', 'none', 'none', 'none'];

for (const [idioma, titulo, emissor, grupo] of [
  ['pt', 'Certificações', 'Escola Fictícia · 60 horas de cursos.', 'Grupo'],
  ['en', 'Certifications', 'Escola Fictícia · 60 hours of courses.', 'Group'],
] as const)
  test(`em /${idioma}/, sem JavaScript, o emissor, as horas e os temas ficam à vista`, async ({
    page,
  }) => {
    await page.route(`${site()}/**`, (rota) =>
      rota.request().resourceType() === 'script'
        ? rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
        : rota.fallback(),
    );
    await page.goto(`${site()}/${idioma}/`);
    const certificacoes = page.getByRole('region', { name: titulo, exact: true });

    await expect(certificacoes.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
    await expect(certificacoes.getByText(emissor, { exact: true })).toBeVisible();
    for (const letra of ['A', 'B', 'C', 'D'])
      await expect(
        certificacoes.getByRole('list', { name: `${grupo} ${letra}`, exact: true }),
      ).toBeVisible();
    await expect(certificacoes.getByRole('listitem')).toHaveCount(15);
    for (const tema of await certificacoes.getByRole('listitem').all())
      await expect(tema).toBeVisible();
    // O toBeVisible não vê o corte: um tema cortado passaria por visível.
    expect(await cortes(page)).toEqual(ABERTAS);
  });

// Os textos cujas letras saem da fita ou entram no quadrado do bot dela.
async function foraDoLugar(pagina: Page): Promise<string[]> {
  return fitas(pagina).evaluateAll((todas) =>
    todas.flatMap((fita) => {
      const tira = fita.querySelector('.certificacoes-tira')?.getBoundingClientRect();
      const bot = fita.querySelector('svg')?.getBoundingClientRect();
      if (!tira || !bot) throw new Error('fita sem tira ou sem bot');
      return [...fita.querySelectorAll('p, li')]
        .filter((texto) => {
          const trecho = document.createRange();
          trecho.selectNodeContents(texto);
          const letras = trecho.getBoundingClientRect();
          return (
            letras.left < tira.left ||
            letras.right > bot.left + 0.5 ||
            letras.top < tira.top - 0.5 ||
            letras.bottom > tira.bottom + 0.5
          );
        })
        .map((texto) => texto.textContent ?? '?');
    }),
  );
}

test.describe('nada sai da fita', () => {
  test('nome e tema compridos quebram antes do bot, com a letra em 16, 20 e 32 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await fitas(page).evaluateAll((todas) => {
      for (const texto of todas.flatMap((fita) => [...fita.querySelectorAll('p, li')]))
        texto.textContent = `Infraestrutura como ${'codigoeobservabilidade'.repeat(4)}`;
    });

    for (const letra of ['16px', '20px', '32px']) {
      await page.evaluate(async (tamanho) => {
        document.documentElement.style.fontSize = tamanho;
        await document.fonts.ready;
      }, letra);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });

        expect(await foraDoLugar(page), `${width} px, letra ${letra}`).toEqual([]);
        const sobra = await secao(page).evaluate((lugar) => lugar.scrollWidth - lugar.clientWidth);
        expect(sobra, `sobra em ${width} px, letra ${letra}`).toBe(0);
      }
    }
  });

  // Sem isto, o teste de cima passaria também com a letra parada, que nunca sai da fita.
  test('com a letra do navegador em 32 px, a das fitas também cresce', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => (document.documentElement.style.fontSize = '32px'));

    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 720 });
      const menor = (seletor: string) =>
        page
          .locator(seletor)
          .evaluateAll((textos) =>
            Math.min(...textos.map((texto) => parseFloat(getComputedStyle(texto).fontSize))),
          );

      expect(await menor('.certificacoes-temas'), `temas em ${width} px`).toBeGreaterThanOrEqual(
        32,
      );
      expect(await menor('.certificacoes-grupo'), `nome em ${width} px`).toBeGreaterThanOrEqual(50);
    }
  });

  test('com o espaçamento de texto da WCAG 1.4.12, nada se perde', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      `${SECAO} * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }`,
    );

    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 720 });

      expect(await foraDoLugar(page), `${width} px`).toEqual([]);
    }
  });

  test('controle: acusa o texto que entra embaixo do bot', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.certificacoes-grupo { white-space: nowrap; font-size: 40rem }');

    expect(await foraDoLugar(page)).toContain('Grupo A');
  });
});

const ENROLADA = 'inset(0px 100% 0px 0px)';
const ENROLADAS = [ENROLADA, ENROLADA, ENROLADA, ENROLADA];

// Deixa a seção logo abaixo da tela: perto o bastante para o carregador pedir o arquivo dela.
async function chegarPerto(pagina: Page): Promise<void> {
  await pagina.locator('.certificacoes').evaluate((lugar) => {
    const { top } = lugar.getBoundingClientRect();
    scrollBy({ top: top - innerHeight - 40, behavior: 'instant' });
  });
}
async function entrar(pagina: Page): Promise<void> {
  await pagina
    .locator('.certificacoes')
    .evaluate((lugar) => lugar.scrollIntoView({ block: 'center', behavior: 'instant' }));
}

// As animações nascem paradas, e o teste as leva a cada instante, sem depender do relógio.
async function pararORelogio(pagina: Page): Promise<void> {
  await pagina.evaluate(() => {
    const animar = Element.prototype.animate;
    Element.prototype.animate = function (...pedido) {
      const animacao = animar.apply(this, pedido);
      animacao.pause();
      return animacao;
    };
  });
}

/** Em cada fita, num instante: o quanto está aberta, o giro do bot e a distância entre os dois. */
async function medirAos(pagina: Page, instante: number) {
  return fitas(pagina).evaluateAll((todas, ms) => {
    for (const animacao of document.getAnimations()) animacao.currentTime = ms;
    return todas.map((fita) => {
      const tira = fita.querySelector('.certificacoes-tira');
      const bot = fita.querySelector('.certificacoes-bot');
      const corpo = bot?.querySelector('svg')?.getBoundingClientRect();
      if (!tira || !bot || !corpo) throw new Error('fita sem tira ou sem bot');
      // inset(0px 500px 0px 0px): o segundo número é o quanto falta da direita.
      const falta = Number(/inset\(0px ([\d.]+)px/.exec(getComputedStyle(tira).clipPath)?.[1]);
      const { left, width, right } = tira.getBoundingClientRect();
      return {
        aberta: width - falta,
        giro: parseFloat(getComputedStyle(bot).rotate),
        longe: Math.abs(right - falta - (corpo.left + corpo.right) / 2),
        botNaFita: corpo.right > left,
      };
    });
  }, instante);
}

test.describe('as fitas que se desenrolam (R-19)', () => {
  test('enroladas fora da tela, abrem quando a seção entra, e os bots terminam em pé', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    expect(await cortes(page)).toEqual(ABERTAS);

    await chegarPerto(page);
    await expect.poll(() => cortes(page)).toEqual(ENROLADAS);

    await entrar(page);
    await expect.poll(() => cortes(page), { timeout: 15_000 }).toEqual(ABERTAS);
    const longeDaPonta = await fitas(page).evaluateAll((todas) =>
      todas.map((fita) => {
        const bot = fita.querySelector('.certificacoes-bot');
        if (!bot) throw new Error('fita sem bot');
        const { rotate, translate } = getComputedStyle(bot);
        const falta = fita.getBoundingClientRect().right - bot.getBoundingClientRect().right;
        return [rotate, translate, Math.round(Math.abs(falta))];
      }),
    );
    expect(longeDaPonta).toEqual([
      ['none', 'none', 0],
      ['none', 'none', 0],
      ['none', 'none', 0],
      ['none', 'none', 0],
    ]);
  });

  test('em todo o caminho, o corte da fita fica embaixo do meio do bot, e a página não alarga', async ({
    page,
  }) => {
    for (const letra of ['16px', '32px']) {
      await page.goto(`${site()}/pt/`);
      await page.evaluate((tamanho) => (document.documentElement.style.fontSize = tamanho), letra);
      await chegarPerto(page);
      await expect.poll(() => cortes(page)).toEqual(ENROLADAS);
      await pararORelogio(page);
      await entrar(page);
      await expect(page.locator('[data-enroladas]')).toHaveCount(0);

      for (const instante of [300, 700, 1000, 1200, 1300, 1400, 1490]) {
        const [primeira] = await medirAos(page, instante);
        const sobra = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(primeira?.longe, `corte aos ${instante} ms, letra ${letra}`).toBeLessThan(1);
        expect(sobra, `sobra aos ${instante} ms, letra ${letra}`).toBe(0);
      }
    }
  });

  test('na fila, a fita espera enrolada, com o bot fora dela, e ele gira para a direita', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await chegarPerto(page);
    await expect.poll(() => cortes(page)).toEqual(ENROLADAS);
    await expect(page.locator('.certificacoes-bot').first()).toBeHidden();
    await pararORelogio(page);
    await entrar(page);
    await expect(page.locator('[data-enroladas]')).toHaveCount(0);

    // Aos 200 ms, a primeira já rola, e as outras esperam a vez: 230, 460 e 690 ms.
    const [primeira, ...outras] = await medirAos(page, 200);

    expect(primeira?.aberta).toBeGreaterThan(0);
    expect(primeira?.botNaFita).toBe(true);
    expect(primeira?.giro).toBeLessThan(0);
    expect(outras).toHaveLength(3);
    expect(outras.filter(({ aberta }) => aberta > 0)).toEqual([]);
    expect(outras.filter(({ botNaFita }) => botNaFita)).toEqual([]);
    expect(outras.filter(({ giro }) => !(giro < 0))).toEqual([]);
  });

  test('os olhos dos bots seguem o ponteiro, e voltam para a frente com menos movimento', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    const olho = page.locator('.certificacoes [data-olho="1"]').first();
    const deFrente = (await olho.getAttribute('d')) ?? '';
    await entrar(page);
    await expect(page.locator('.certificacoes[data-anima]')).toHaveCount(1);

    await page.mouse.move(5, 5);
    await expect.poll(() => olho.getAttribute('d')).not.toBe(deFrente);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(() => olho.getAttribute('d')).toBe(deFrente);
  });

  test('no papel, as fitas saem abertas, mesmo sem ter passado por elas', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await chegarPerto(page);
    await expect.poll(() => cortes(page)).toEqual(ENROLADAS);

    await page.emulateMedia({ media: 'print' });

    expect(await cortes(page)).toEqual(ABERTAS);
    await expect(fitas(page).first().locator('svg')).toBeVisible();
  });

  test('com movimento reduzido, as fitas nunca se enrolam', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${site()}/pt/`);
    await chegarPerto(page);
    await expect(page.locator('[data-ilha="certificacoes"][data-montada]')).toHaveCount(1);
    expect(await cortes(page)).toEqual(ABERTAS);

    await entrar(page);

    expect(await cortes(page)).toEqual(ABERTAS);
    // Só conta depois de a ilha também ter sido avisada de que está na tela.
    const animacoes = await page.locator('.certificacoes').evaluate(async (lugar) => {
      await new Promise<void>((pronto) => {
        new IntersectionObserver((entradas, vigia) => {
          if (!entradas.at(-1)?.isIntersecting) return;
          vigia.disconnect();
          requestAnimationFrame(() => requestAnimationFrame(() => pronto()));
        }).observe(lugar);
      });
      return lugar.getAnimations({ subtree: true }).length;
    });
    expect(animacoes).toBe(0);
  });
});

test.describe('acessibilidade da seção', () => {
  // O alto contraste troca o fundo pelo da página, e aí quem mostra a forma é o contorno. O WebKit
  // não tem esse modo: nele, o fundo continua.
  test('no alto contraste, a fita ainda se distingue da página', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(`${site()}/pt/`);

    const { daPagina, daFita } = await fitas(page)
      .first()
      .evaluate((fita) => {
        const tira = fita.querySelector('.certificacoes-tira');
        if (!tira) throw new Error('fita sem tira');
        const { backgroundColor, outlineColor, outlineStyle, outlineWidth } =
          getComputedStyle(tira);
        const temTraco = outlineStyle !== 'none' && parseFloat(outlineWidth) > 0;
        return {
          daPagina: getComputedStyle(document.body).backgroundColor,
          // Sem o traço, a cor do contorno existe no estilo, e não na tela.
          daFita: temTraco ? [backgroundColor, outlineColor] : [backgroundColor],
        };
      });
    const TRANSPARENTE = 'rgba(0, 0, 0, 0)';
    expect(daFita.filter((cor) => cor !== daPagina && cor !== TRANSPARENTE)).not.toEqual([]);
  });

  test('a seção não tem violação do axe', async ({ page }) => {
    const [caminho, width] = doProjeto({
      celular: ['/pt/', 360],
      tablet: ['/en/', 768],
      desktop: ['/pt/', 1280],
    } as const);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}${caminho}`);
    await expect(fitas(page)).toHaveCount(4);

    const { violations } = await new AxeBuilder({ page })
      .include(SECAO)
      .withTags(TAGS_DO_AXE)
      .analyze();

    expect(violations).toEqual([]);
  });
});

// TEMPORÁRIO (#201): diz por que a ilha não se move no WebKit do Linux. Sai no próximo commit.
test('diagnóstico: a ilha que só monta na chegada', async ({ context }) => {
  test.setTimeout(120_000);
  if (test.info().project.name !== 'webkit-celular') return;
  const vez = async (nome: string, preso: boolean, outra: boolean, topo: string) => {
    const pagina = await context.newPage();
    const inicio = Date.now();
    const rede: string[] = [];
    const anotar = (o: string, url: string) => {
      if (url.includes('.ilha-')) rede.push(`${o} ${url.split('/').at(-1)} ${Date.now() - inicio}`);
    };
    pagina.on('request', (r) => anotar('pede', r.url()));
    pagina.on('requestfinished', (r) => anotar('chega', r.url()));
    pagina.on('requestfailed', (r) => anotar('falha', r.url()));
    if (preso) await pagina.route(/Contato\.ilha/, () => undefined);
    await pagina.addInitScript((comeco) => {
      const trilha: string[] = [];
      Object.assign(window, { trilha });
      let antes = '';
      const passo = () => {
        const agora = `${Math.round(scrollY)}${document.hidden ? ' oculta' : ''}`;
        if (agora !== antes) trilha.push(`${Date.now() - comeco}: ${agora}`);
        antes = agora;
        requestAnimationFrame(passo);
      };
      passo();
      document.addEventListener('visibilitychange', () =>
        trilha.push(`${Date.now() - comeco}: ${document.visibilityState}`),
      );
    }, inicio);
    await pagina.goto(`${site()}/pt/`);
    if (topo !== 'sem') {
      const menu = pagina.locator('[data-ilha="menu"]');
      await expect(menu.locator('[data-estado="fechado"]')).toBeVisible();
      await menu.getByRole('button', { name: 'Menu' }).click();
      await menu.getByRole('link').first().click();
      await expect(pagina.getByRole('heading', { level: 2 }).first()).toBeFocused();
      await expect(menu.locator('[data-estado="fechado"]')).toBeVisible();
      await pagina.getByRole('contentinfo').locator('a[href="#topo"]').click();
      await expect(pagina.getByRole('heading', { level: 1 })).toBeFocused();
      if (topo === 'espera') await expect.poll(() => pagina.evaluate(() => scrollY)).toBe(0);
    }
    const chegou = Date.now() - inicio;
    await entrar(pagina);
    if (outra) {
      const segunda = await context.newPage();
      await segunda.goto(`${site()}/pt/`);
      await segunda.close();
    }
    const move = await pagina
      .locator('.certificacoes[data-anima]')
      .waitFor({ timeout: 4000 })
      .then(
        () => true,
        () => false,
      );
    const fim = await pagina.evaluate(() => ({
      y: Math.round(scrollY),
      oculta: document.hidden,
      montada: document.querySelector('[data-ilha="certificacoes"]')?.hasAttribute('data-montada'),
      trilha: (window as unknown as { trilha: string[] }).trilha.slice(-14),
    }));
    await pagina.close();
    return JSON.stringify({ nome, move, chegou, ...fim, rede });
  };
  const linhas: string[] = [];
  for (const rodada of [1, 2]) {
    linhas.push(await vez(`igual ao teste ${rodada}`, true, true, 'corre'));
    linhas.push(await vez(`Contato livre ${rodada}`, false, true, 'corre'));
    linhas.push(await vez(`sem segunda página ${rodada}`, true, false, 'corre'));
    linhas.push(await vez(`espera o topo ${rodada}`, true, true, 'espera'));
    linhas.push(await vez(`sem voltar ao topo ${rodada}`, true, true, 'sem'));
  }
  expect(linhas.join('\n')).toBe('');
});

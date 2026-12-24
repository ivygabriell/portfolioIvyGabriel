// A seção de contato e o currículo no navegador (R-06 e R-12), com as fixtures: só o português tem
// o PDF. O e-mail e os perfis com e sem JavaScript; o arquivo baixado nos três lugares, com o nome
// legível; o copiar de verdade e a alternativa sem permissão, nos três motores; nada que se
// cobre, com a letra em 16, 20 e 32 px; o alto contraste e o axe em cada estado. O HTML é conferido
// em src/secoes/contato/Contato.test.tsx, e a ilha, em src/ilhas/ilhas.test.tsx.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;
const EMAIL = 'contato@exemplo.test';
const EMAIL_COMPRIDO = 'uma.pessoa.com.um.nome.muito.comprido@um-dominio-tambem-comprido.test';
const COPIADO = 'E-mail copiado.';
const NAO_COPIADO = 'Não deu para copiar. Copie manualmente: o e-mail já está selecionado.';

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

const SECAO = 'section[aria-labelledby="contato"]';
const secao = (pagina: Page) => pagina.locator(SECAO);
const mensagem = (pagina: Page) => secao(pagina).getByRole('status');
const curriculos = (pagina: Page) => pagina.locator('a[href^="/curriculo/"]');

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

// O Chromium só deixa copiar com a permissão, que o teste dá; o WebKit e o Firefox deixam a partir
// do clique, e não conhecem essa permissão.
async function permitirCopiar(pagina: Page): Promise<void> {
  if (test.info().project.name.startsWith('chromium'))
    await pagina.context().grantPermissions(['clipboard-write'], { origin: site() });
}

// No Chromium, sem a permissão, a recusa é a do navegador. Os outros dois não têm como recusar
// num teste: o writeText recusa com o mesmo erro que eles dariam.
async function recusarACopia(pagina: Page): Promise<void> {
  if (test.info().project.name.startsWith('chromium')) return;
  await pagina.addInitScript(() => {
    navigator.clipboard.writeText = () =>
      Promise.reject(new DOMException('recusado', 'NotAllowedError'));
  });
}

async function copiar(pagina: Page): Promise<void> {
  await secao(pagina).getByRole('button', { name: 'Copiar e-mail' }).click();
}

test.describe('destinos (R-06)', () => {
  test('sem JavaScript, o e-mail, os perfis e o currículo estão à vista, e o botão de copiar não existe', async ({
    page,
  }) => {
    const bloqueados: string[] = [];
    await page.route(`${site()}/**`, (rota) => {
      if (rota.request().resourceType() !== 'script') return rota.fallback();
      bloqueados.push(rota.request().url());
      return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    });
    await page.goto(`${site()}/pt/`, { waitUntil: 'load' });

    expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
    for (const [nome, destino] of [
      [EMAIL, `mailto:${EMAIL}`],
      ['Currículo (PDF)', '/curriculo/pt.pdf'],
      ['LinkedIn', 'https://exemplo.test/linkedin'],
      ['GitHub', 'https://exemplo.test/github'],
    ] as const) {
      const link = secao(page).getByRole('link', { name: nome });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', destino);
    }
    await expect(secao(page).getByRole('button')).toHaveCount(0);
    await expect(mensagem(page)).toHaveCount(0);
    // Sem a ilha do menu, o currículo não entra na lista do cabeçalho: já está no topo.
    await expect(curriculos(page).filter({ visible: true })).toHaveCount(2);
  });
});

test.describe('currículo (R-12)', () => {
  test('o arquivo baixado é o PDF do idioma, com um nome legível', async ({ page }) => {
    const lugar = doProjeto({ celular: 'menu', tablet: 'topo', desktop: 'contato' });
    await page.goto(`${site()}/pt/`);
    if (lugar === 'menu') await page.getByRole('button', { name: 'Menu' }).click();
    const link = page.locator(`.${lugar}`).getByRole('link', { name: 'Currículo (PDF)' });

    const [baixado] = await Promise.all([page.waitForEvent('download'), link.click()]);

    expect(baixado.suggestedFilename()).toBe('pessoa-ficticia-curriculo-pt.pdf');
    const original = readFileSync('tests/fixtures/curriculo/pt.pdf');
    expect(readFileSync(await baixado.path()).equals(original), 'o mesmo arquivo').toBe(true);
    if (lugar === 'menu') {
      await expect(page.locator('.menu[data-estado="fechado"]')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused();
    }
  });

  test('no idioma sem o PDF, o botão some nos três lugares, e Contato é o principal do topo', async ({
    page,
  }) => {
    await page.goto(`${site()}/en/`);
    await expect(secao(page).getByRole('button', { name: 'Copy email' })).toBeVisible();

    await expect(curriculos(page)).toHaveCount(0);
    await expect(page.getByText('Résumé (PDF)')).toHaveCount(0);
    await expect(page.locator('main .botao-principal')).toHaveText(['Contact']);
  });

  test('no menu, o currículo só aparece com ele aberto, abaixo de 1024 px', async ({ page }) => {
    const [estreita, larga] = doProjeto({
      celular: [320, 1024],
      tablet: [768, 1280],
      desktop: [1023, 1920],
    } as const);
    const noMenu = page.locator('.menu').getByRole('link', { name: 'Currículo (PDF)' });
    await page.setViewportSize({ width: estreita, height: 900 });
    await page.goto(`${site()}/pt/`);
    const botao = page.getByRole('button', { name: 'Menu' });
    await expect(botao).toBeVisible();
    await expect(noMenu).toHaveCount(0);

    await botao.click();
    await expect(noMenu).toBeVisible();

    await page.setViewportSize({ width: larga, height: 900 });
    await expect(page.locator('.menu').getByRole('link', { name: 'Contato' })).toBeVisible();
    await expect(noMenu).toHaveCount(0);
  });
});

test.describe('copiar e-mail (R-06)', () => {
  test('copia o e-mail que está na página e avisa', async ({ page }) => {
    const [caminho, botao, texto] = doProjeto({
      celular: ['/pt/', 'Copiar e-mail', COPIADO],
      tablet: ['/en/', 'Copy email', 'Email copied.'],
      desktop: ['/pt/', 'Copiar e-mail', COPIADO],
    } as const);
    // Um e-mail só deste projeto: o que outro teste copiou não passaria por ele.
    const email = `${test.info().project.name}@exemplo.test`;
    await permitirCopiar(page);
    await page.goto(`${site()}${caminho}`);
    await page.locator('#contato-email').evaluate((link, novo) => {
      link.textContent = novo;
    }, email);
    await secao(page).getByRole('button', { name: botao }).click();

    await expect(mensagem(page)).toHaveText(texto);
    // Colar num campo mostra o que foi copiado, sem pedir a permissão de leitura.
    await page.evaluate(() => {
      const campo = document.createElement('textarea');
      campo.setAttribute('aria-label', 'Colar aqui');
      document.querySelector('main')?.append(campo);
    });
    const campo = page.getByRole('textbox', { name: 'Colar aqui' });
    await campo.press('ControlOrMeta+V');
    await expect(campo).toHaveValue(email);
  });

  test('sem permissão, seleciona o e-mail e diz como copiar', async ({ page }) => {
    const [caminho, botao, texto] = doProjeto({
      celular: ['/pt/', 'Copiar e-mail', NAO_COPIADO],
      tablet: [
        '/en/',
        'Copy email',
        'Could not copy. Copy it by hand: the email is already selected.',
      ],
      desktop: ['/pt/', 'Copiar e-mail', NAO_COPIADO],
    } as const);
    await recusarACopia(page);
    await page.goto(`${site()}${caminho}`);
    // Pelo teclado, para quem o foco importa: no Mac, o WebKit nem o dá ao botão clicado.
    await secao(page).getByRole('button', { name: botao }).press('Enter');

    await expect(mensagem(page)).toHaveText(texto);
    expect(await page.evaluate(() => getSelection()?.toString().trim())).toBe(EMAIL);
    // O foco continua no botão: a seleção não o leva para outro lugar.
    await expect(secao(page).getByRole('button')).toBeFocused();
  });
});

type Caixa = { nome: string; x: number; y: number; largura: number; altura: number };

// A caixa de cada coisa da seção, com o anel do foco em quem o recebe: os botões pela borda; o
// resto, pelas letras.
async function caixasDaSecao(pagina: Page): Promise<Caixa[]> {
  return secao(pagina).evaluate(
    (raiz, anel) =>
      [...raiz.querySelectorAll('h2, p, a, button')]
        .filter((item) => item.textContent !== '')
        .map((item) => {
          const letras = document.createRange();
          letras.selectNodeContents(item);
          const { x, y, width, height } = (
            item.matches('.botao') ? item : letras
          ).getBoundingClientRect();
          const folga = item.matches('a, button') ? anel : 0;
          return {
            nome: (item.textContent ?? '').trim(),
            x: x - folga,
            y: y - folga,
            largura: width + 2 * folga,
            altura: height + 2 * folga,
          };
        }),
    ANEL,
  );
}

const seCruzam = (uma: Caixa, outra: Caixa) =>
  uma.x < outra.x + outra.largura &&
  outra.x < uma.x + uma.largura &&
  uma.y < outra.y + outra.altura &&
  outra.y < uma.y + uma.altura;

// Os pares que se cobrem e o que passa da tela.
async function defeitos(pagina: Page): Promise<string[]> {
  const caixas = await caixasDaSecao(pagina);
  const largura = await pagina.evaluate(() => document.documentElement.clientWidth);
  return [
    ...caixas.flatMap((uma, i) =>
      caixas
        .slice(i + 1)
        .filter((outra) => seCruzam(uma, outra))
        .map((outra) => `${uma.nome} × ${outra.nome}`),
    ),
    ...caixas
      .filter((um) => um.x < 0 || um.x + um.largura > largura)
      .map((um) => `${um.nome} fora`),
  ];
}

test.describe('nada transborda nem se cobre', () => {
  for (const [estado, email] of [
    ['com o e-mail das fixtures', EMAIL],
    ['com um e-mail comprido', EMAIL_COMPRIDO],
  ] as const)
    test(`${estado}, nada se cobre nem passa da tela, com a mensagem mais longa e a letra em 16, 20 e 32 px`, async ({
      page,
    }) => {
      await recusarACopia(page);
      await page.goto(`${site()}/pt/`);
      await page.locator('#contato-email').evaluate((link, texto) => {
        link.textContent = texto;
      }, email);
      await copiar(page);
      await expect(mensagem(page)).toHaveText(NAO_COPIADO);
      for (const raiz of LETRAS) {
        await mudarALetra(page, raiz);
        for (const width of doProjeto<readonly number[]>(LARGURAS)) {
          await page.setViewportSize({ width, height: 720 });

          expect(await caixasDaSecao(page)).toHaveLength(9);
          expect(await defeitos(page), `${width} px, letra ${raiz}`).toEqual([]);
        }
      }
    });

  test('controle: acusa dois textos juntos e o que passa da tela', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await expect(secao(page).getByRole('button')).toBeVisible();
    await acrescentarRegra(page, `${SECAO} { position: relative }`);
    await acrescentarRegra(page, '.contato-links { position: relative; left: 100vw }');
    await acrescentarRegra(
      page,
      '.contato > .rotulo, .contato > [data-ilha] { position: absolute; top: 0; left: 0; display: block }',
    );

    const achados = await defeitos(page);

    expect(achados).toContain('GitHub fora');
    expect(achados).toContain(`E-mail × Copiar e-mail`);
  });

  test('controle: acusa os dois botões em que só os anéis do foco se cruzam', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await expect(secao(page).getByRole('button')).toBeVisible();
    expect(await defeitos(page)).toEqual([]);
    await acrescentarRegra(page, '.contato { gap: 8px !important }');

    expect(await defeitos(page)).toContain('Copiar e-mail × Currículo (PDF)');
  });
});

test.describe('acessibilidade da seção', () => {
  test.use({ reducedMotion: 'reduce' });

  // O ✓ do selo da mensagem contra o fundo dele, pela razão de contraste da WCAG: 3 para o desenho
  // (1.4.11). No alto contraste, o SVG não troca de cor sozinho.
  const contrasteDoSelo = (pagina: Page) =>
    secao(pagina).evaluate((raiz) => {
      const cor = (seletor: string, qual: 'fill' | 'stroke') => {
        const elemento = raiz.querySelector(seletor);
        if (!elemento) throw new Error(`sem ${seletor}`);
        return getComputedStyle(elemento)[qual];
      };
      const luminancia = (lida: string) => {
        const canais =
          lida
            .match(/[\d.]+/g)
            ?.slice(0, 3)
            .map(Number) ?? [];
        if (!lida.startsWith('rgb') || canais.length !== 3) throw new Error(`cor ${lida}`);
        const [r = 0, g = 0, b = 0] = canais
          .map((canal) => canal / 255)
          .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const razao = (uma: string, outra: string) => {
        const [menor = 0, maior = 0] = [luminancia(uma), luminancia(outra)].sort((a, b) => a - b);
        return (maior + 0.05) / (menor + 0.05);
      };
      return razao(cor('.copiar-email-selo path', 'stroke'), cor('.copiar-email-selo', 'fill'));
    });

  test('no alto contraste, o selo da mensagem se lê, no tema claro e no escuro', async ({
    page,
  }) => {
    await page.emulateMedia({
      forcedColors: 'active',
      colorScheme: doProjeto({ celular: 'dark', tablet: 'light', desktop: 'dark' } as const),
    });
    await permitirCopiar(page);
    await page.goto(`${site()}/pt/`);
    await copiar(page);
    await expect(mensagem(page)).toHaveText(COPIADO);

    expect(await contrasteDoSelo(page)).toBeGreaterThanOrEqual(3);
    // As cores normais também passariam: o fundo do selo tem de ser o do sistema.
    const [selo, doSistema] = await secao(page).evaluate((raiz) => {
      const prova = document.createElement('p');
      prova.style.color = 'Canvas';
      raiz.append(prova);
      const desenho = raiz.querySelector('.copiar-email-selo');
      const lidas = [desenho && getComputedStyle(desenho).fill, getComputedStyle(prova).color];
      prova.remove();
      return lidas;
    });
    expect(selo, 'o fundo do selo é o do sistema').toBe(doSistema);
  });

  test('controle: acusa o ✓ quase da cor do selo', async ({ page }) => {
    await permitirCopiar(page);
    await page.goto(`${site()}/pt/`);
    await copiar(page);
    await expect(mensagem(page)).toHaveText(COPIADO);
    await acrescentarRegra(page, '.copiar-email-selo path { stroke: rgb(20 90 60) !important }');

    expect(await contrasteDoSelo(page)).toBeLessThan(3);
  });

  const analisar = async (pagina: Page) =>
    (await new AxeBuilder({ page: pagina }).include(SECAO).withTags(TAGS_DO_AXE).analyze())
      .violations;

  // Cada projeto põe a seção num estado na largura dele, e os três estados passam por todos.
  for (const estado of ['inicial', 'copiado', 'nao-copiado'] as const)
    test(`o axe não acusa nada na seção, no estado ${estado}`, async ({ page }) => {
      if (estado === 'copiado') await permitirCopiar(page);
      if (estado === 'nao-copiado') await recusarACopia(page);
      await page.goto(`${site()}/pt/`);
      await expect(secao(page).getByRole('button', { name: 'Copiar e-mail' })).toBeVisible();
      if (estado === 'inicial') await expect(mensagem(page)).toBeEmpty();
      else {
        await copiar(page);
        await expect(mensagem(page)).toHaveAttribute('data-resultado', estado);
        await expect(mensagem(page)).toHaveText(estado === 'copiado' ? COPIADO : NAO_COPIADO);
      }

      expect(await analisar(page)).toEqual([]);
    });

  test('controle: o axe acusa a mensagem sem contraste', async ({ page }) => {
    await permitirCopiar(page);
    await page.goto(`${site()}/pt/`);
    await copiar(page);
    await expect(mensagem(page)).toHaveText(COPIADO);
    await acrescentarRegra(
      page,
      '.copiar-email-mensagem { color: var(--superficie-peca) !important }',
    );

    expect((await analisar(page)).map(({ id }) => id)).toContain('color-contrast');
  });
});

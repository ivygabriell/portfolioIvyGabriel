// A seção de contato e o currículo no navegador (R-06 e R-12), com as fixtures: só o português tem
// o PDF. Os destinos com e sem JavaScript; o arquivo baixado; o copiar de verdade e a alternativa
// sem permissão; o e-mail numa linha; nada que se cobre, com a letra em 16, 20 e 32 px e com o
// espaçamento da WCAG 1.4.12; as quatro cores, com o contraste de cada uma; os olhos; o alto
// contraste e o axe em cada estado. O HTML é conferido em src/secoes/contato/Contato.test.tsx, e a
// ilha, em Contato.ilha.test.tsx.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 4 px.
const ANEL = 7;
const EMAIL = 'contato@exemplo.test';
// Cheio de letras largas: cada uma ocupa em média 0,500 em, e as dos outros, menos.
const EMAIL_LARGO = 'mariana.gomes@exemplo.test';
const EMAIL_COMPRIDO = 'uma.pessoa.de.nome.comprido@exemplo.test';
const EMAIL_ENORME = 'uma.pessoa.com.um.nome.muito.comprido@um-dominio-tambem-comprido.test';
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
  tablet: [768, 999],
  desktop: [1000, 1280, 1920],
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

// O botão de copiar só chega quando a seção está perto (src/ilhas/carregador.ts).
async function abrirNoContato(pagina: Page, caminho = '/pt/'): Promise<void> {
  await pagina.goto(`${site()}${caminho}`);
  await pagina.locator('#contato').scrollIntoViewIfNeeded();
  await expect(secao(pagina).getByRole('button')).toBeVisible();
  // A abertura do topo cobre a página por pouco mais de um segundo, e o mouse pararia nela.
  await expect(pagina.locator('.topo-abertura')).toBeHidden();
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
      // O desenho dos olhos é maior que a tela, e passa por cima: o clique tem de chegar ao link.
      await link.click({ trial: true });
    }
    await expect(secao(page).getByRole('button')).toHaveCount(0);
    await expect(mensagem(page)).toHaveCount(0);
    // No topo e no contato.
    await expect(curriculos(page).filter({ visible: true })).toHaveCount(2);
  });
});

test('com a ilha, cada opção e o e-mail recebem o clique', async ({ page }) => {
  await abrirNoContato(page);
  for (const alvo of await secao(page).locator('a, button').all())
    await alvo.click({ trial: true });
  expect(await secao(page).locator('a, button').count()).toBe(5);
});

test.describe('currículo (R-12)', () => {
  test('o arquivo baixado é o PDF do idioma, com um nome legível', async ({ page }) => {
    const lugar = doProjeto({ celular: 'topo', tablet: 'contato', desktop: 'topo' });
    await page.goto(`${site()}/pt/`);
    const link = page.locator(`.${lugar}`).getByRole('link', { name: 'Currículo (PDF)' });

    const [baixado] = await Promise.all([page.waitForEvent('download'), link.click()]);

    expect(baixado.suggestedFilename()).toBe('pessoa-ficticia-curriculo-pt.pdf');
    const original = readFileSync('tests/fixtures/curriculo/pt.pdf');
    expect(readFileSync(await baixado.path()).equals(original), 'o mesmo arquivo').toBe(true);
  });

  test('no idioma sem o PDF, o botão some nos dois lugares', async ({ page }) => {
    await abrirNoContato(page, '/en/');
    await expect(secao(page).getByRole('button', { name: 'Copy email' })).toBeVisible();

    await expect(curriculos(page)).toHaveCount(0);
    await expect(page.getByText('Résumé (PDF)')).toHaveCount(0);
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
    await abrirNoContato(page, caminho);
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
    await abrirNoContato(page, caminho);
    // Pelo teclado, para quem o foco importa: no Mac, o WebKit nem o dá ao botão clicado.
    await secao(page).getByRole('button', { name: botao }).press('Enter');

    await expect(mensagem(page)).toHaveText(texto);
    expect(await page.evaluate(() => getSelection()?.toString().trim())).toBe(EMAIL);
    // O foco continua no botão: a seleção não o leva para outro lugar.
    await expect(secao(page).getByRole('button')).toBeFocused();
  });
});

/** Troca o e-mail da página, com o número de letras que o build escreveria (Contato.tsx). */
async function trocarOEmail(pagina: Page, email: string): Promise<void> {
  await pagina.locator('#contato-email').evaluate((link, texto) => {
    link.textContent = texto;
    const [dezenas, unidades] = String(texto.length).padStart(2, '0');
    Object.assign((link as HTMLElement).dataset, { dezenas, unidades });
  }, email);
}

// Os scripts do site chegam vazios, como em tests/tela/habilidades.spec.ts.
async function semJavaScript(pagina: Page): Promise<string[]> {
  const bloqueados: string[] = [];
  await pagina.route(`${site()}/**`, (rota) => {
    if (rota.request().resourceType() !== 'script') return rota.fallback();
    bloqueados.push(rota.request().url());
    return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });
  return bloqueados;
}

type Caixa = { nome: string; x: number; y: number; largura: number; altura: number };

// A caixa de cada coisa da seção, com o anel do foco em quem o recebe: os botões pela borda; os
// olhos, pelo desenho; o resto, pelas letras. O aviso fica de fora: ele é por cima da página.
async function caixasDaSecao(pagina: Page): Promise<Caixa[]> {
  return secao(pagina).evaluate(
    (raiz, anel) =>
      [...raiz.querySelectorAll('h2, .secao-frase, a, button, [data-olho]')].map((item) => {
        const letras = document.createRange();
        letras.selectNodeContents(item);
        const { x, y, width, height } = (
          item.matches('.botao, [data-olho]') ? item : letras
        ).getBoundingClientRect();
        const folga = item.matches('a, button') ? anel : 0;
        return {
          nome: (item.textContent ?? '').trim() || 'olho',
          x: x - folga,
          y: y - folga,
          largura: width + 2 * folga,
          altura: height + 2 * folga,
        };
      }),
    ANEL,
  );
}

// Um décimo de px de folga, para a fração que cada motor arredonda de um jeito.
const FOLGA = 0.1;
const seCruzam = (uma: Caixa, outra: Caixa) =>
  uma.x + FOLGA < outra.x + outra.largura &&
  outra.x + FOLGA < uma.x + uma.largura &&
  uma.y + FOLGA < outra.y + outra.altura &&
  outra.y + FOLGA < uma.y + uma.altura;

// Os botões em que as letras passam da borda: a caixa do botão sozinha não o mostra.
const comOTextoCortado = (pagina: Page, folga: number) =>
  secao(pagina)
    .locator('.contato-botao')
    .evaluateAll(
      (botoes, sobra) =>
        botoes
          .filter((botao) => {
            const letras = document.createRange();
            letras.selectNodeContents(botao);
            const [dentro, fora] = [letras.getBoundingClientRect(), botao.getBoundingClientRect()];
            return (
              dentro.left < fora.left - sobra ||
              dentro.right > fora.right + sobra ||
              dentro.top < fora.top - sobra ||
              dentro.bottom > fora.bottom + sobra
            );
          })
          .map((botao) => `${botao.textContent ?? ''} cortado`),
      folga,
    );

// Os pares que se cobrem, o que passa da tela e o texto cortado.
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
    ...(await comOTextoCortado(pagina, FOLGA)),
  ];
}

test.describe('nada transborda nem se cobre', () => {
  // Parados, os olhos ficam à frente, e o passeio não troca nada no meio da medida.
  test.use({ reducedMotion: 'reduce' });

  for (const [estado, email] of [
    ['com o e-mail das fixtures', EMAIL],
    ['com um e-mail comprido', EMAIL_COMPRIDO],
    ['com um e-mail enorme', EMAIL_ENORME],
  ] as const)
    test(`${estado}, nada se cobre nem passa da tela, com a letra em 16, 20 e 32 px`, async ({
      page,
    }) => {
      await abrirNoContato(page);
      await trocarOEmail(page, email);
      for (const raiz of LETRAS) {
        await mudarALetra(page, raiz);
        for (const width of doProjeto<readonly number[]>(LARGURAS)) {
          await page.setViewportSize({ width, height: 720 });

          // O título, a frase, o e-mail, as quatro opções e os dois olhos.
          expect(await caixasDaSecao(page)).toHaveLength(9);
          expect(await defeitos(page), `${width} px, letra ${raiz}`).toEqual([]);
        }
      }
    });

  test('com o espaçamento de texto da WCAG 1.4.12, nada se cobre nem passa da tela', async ({
    page,
  }) => {
    await abrirNoContato(page);
    await acrescentarRegra(
      page,
      `${SECAO} * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }`,
    );
    await acrescentarRegra(page, `${SECAO} p { margin-bottom: 2em !important }`);
    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 720 });

      expect(await defeitos(page), `${width} px`).toEqual([]);
    }
  });

  test('controle: acusa o texto que não cabe no botão', async ({ page }) => {
    await abrirNoContato(page);
    await page.setViewportSize({ width: 320, height: 720 });
    expect(await defeitos(page)).toEqual([]);

    await acrescentarRegra(
      page,
      '.contato-botao { letter-spacing: 1em !important; overflow: hidden; white-space: nowrap }',
    );

    expect(await defeitos(page)).toContain('Currículo (PDF) cortado');
  });

  // As linhas em que as letras do e-mail se dividem.
  const linhasDoEmail = (pagina: Page) =>
    pagina.locator('#contato-email').evaluate((link) => {
      const letras = document.createRange();
      letras.selectNodeContents(link);
      return new Set([...letras.getClientRects()].map(({ y }) => Math.round(y))).size;
    });

  test('o e-mail cabe numa linha, o das fixtures, um de letras largas e um comprido', async ({
    page,
  }) => {
    await abrirNoContato(page);
    for (const email of [EMAIL, EMAIL_LARGO, EMAIL_COMPRIDO]) {
      await trocarOEmail(page, email);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });

        expect(await linhasDoEmail(page), `${email} em ${width} px`).toBe(1);
      }
    }
  });

  test('controle: com o número de letras errado, o e-mail comprido quebra', async ({ page }) => {
    await abrirNoContato(page);
    await page.locator('#contato-email').evaluate((link, texto) => {
      link.textContent = texto;
    }, EMAIL_COMPRIDO);

    expect(await linhasDoEmail(page)).toBeGreaterThan(1);
  });

  test('o aviso mais longo cabe na tela', async ({ page }) => {
    await recusarACopia(page);
    await abrirNoContato(page);
    await copiar(page);
    await expect(mensagem(page)).toHaveText(NAO_COPIADO);
    const largura = page.viewportSize()?.width ?? 0;
    const altura = page.viewportSize()?.height ?? 0;

    const caixa = await mensagem(page).boundingBox();

    expect(caixa?.x).toBeGreaterThanOrEqual(20);
    expect((caixa?.x ?? 0) + (caixa?.width ?? largura)).toBeLessThanOrEqual(largura - 20);
    expect(altura - (caixa?.y ?? 0) - (caixa?.height ?? 0)).toBeCloseTo(24, 0);
  });

  test('controle: acusa dois textos juntos e o que passa da tela', async ({ page }) => {
    await abrirNoContato(page);
    await acrescentarRegra(page, '[data-opcao="github"] { position: relative; left: 100vw }');
    await acrescentarRegra(page, '.secao-frase { position: absolute; top: 0 }');
    await acrescentarRegra(page, '#contato { position: absolute; top: 0 }');

    const achados = await defeitos(page);

    expect(achados).toContain('GitHub fora');
    expect(achados).toContain('Contato × Vamos conversar sobre uma vaga?');
  });

  test('controle: acusa os dois botões em que só os anéis do foco se cruzam', async ({ page }) => {
    await abrirNoContato(page);
    await acrescentarRegra(page, '.contato-opcoes { gap: 8px !important }');

    expect(await defeitos(page)).toContain('Copiar e-mail × Currículo (PDF)');
  });
});

test.describe('a chegada da ilha', () => {
  test.use({ reducedMotion: 'reduce' });

  const medir = (pagina: Page) =>
    pagina.locator('.contato').evaluate((contato) => {
      const { top, height } = contato.getBoundingClientRect();
      const links = [...contato.querySelectorAll('.contato-opcoes a')].map((link) => {
        const { x, y, width } = link.getBoundingClientRect();
        return [link.textContent, Math.round(x), Math.round(y - top), Math.round(width)];
      });
      return { altura: Math.round(height), links };
    });

  // Só o português tem o currículo: com ele e sem ele, o número de opções muda a grade.
  for (const [caminho, quantos] of [
    ['/pt/', 3],
    ['/en/', 2],
  ] as const)
    test(`em ${caminho}, o copiar entra sem mexer nas outras opções nem na altura`, async ({
      page,
    }) => {
      const bloqueados = await semJavaScript(page);
      await page.goto(`${site()}${caminho}`);
      await page.evaluate(() => document.fonts.ready);
      expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
      const antes = await medir(page);
      expect(antes.links).toHaveLength(quantos);

      // Outra aba: na mesma, o WebKit reaproveita da memória os scripts vazios.
      const comAIlha = await page.context().newPage();
      await abrirNoContato(comAIlha, caminho);
      await comAIlha.evaluate(() => document.fonts.ready);

      expect(await medir(comAIlha)).toEqual(antes);
    });
});

// A cor lida como o navegador a escreve, rgb(r g b) ou rgb(r, g, b), e a razão da WCAG.
const canais = (cor: string) => (cor.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
function luminancia(cor: string): number {
  if (!cor.startsWith('rgb')) throw new Error(`cor ${cor}`);
  const [r = 0, g = 0, b = 0] = canais(cor)
    .map((canal) => canal / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function razao(uma: string, outra: string): number {
  const [menor = 0, maior = 0] = [luminancia(uma), luminancia(outra)].sort((a, b) => a - b);
  return (maior + 0.05) / (menor + 0.05);
}

const OPCOES = ['Copiar e-mail', 'Currículo (PDF)', 'LinkedIn', 'GitHub'] as const;
const FUNDOS = {
  'Copiar e-mail': 'rgb(242, 74, 29)',
  'Currículo (PDF)': 'rgb(240, 179, 35)',
  LinkedIn: 'rgb(45, 79, 209)',
  GitHub: 'rgb(27, 22, 19)',
} as const;
const opcao = (pagina: Page, nome: string) =>
  secao(pagina).getByRole('listitem').getByText(nome, { exact: true });
const rosto = (pagina: Page) => pagina.locator('.contato');

test.describe('as cores', () => {
  // O contraste de cada texto e do anel de foco com o que está atrás dele: o fundo da opção ligada
  // é o dela; o dos outros, o da seção.
  const contrastes = (pagina: Page) =>
    secao(pagina).evaluate((raiz) => {
      const fundoDaSecao = getComputedStyle(raiz.closest('.contato') as Element).backgroundColor;
      const TRANSPARENTE = 'rgba(0, 0, 0, 0)';
      return [...raiz.querySelectorAll('h2, .secao-frase, a, button')].map((item) => {
        const { color, backgroundColor, outlineColor, outlineStyle } = getComputedStyle(item);
        return {
          nome: item.textContent ?? '',
          texto: color,
          atras: backgroundColor === TRANSPARENTE ? fundoDaSecao : backgroundColor,
          fundoDaSecao,
          anel: outlineStyle === 'none' ? undefined : outlineColor,
        };
      });
    });

  for (const nome of OPCOES)
    test(`com o foco em ${nome}, o fundo é o dela, e tudo se lê com contraste AA`, async ({
      page,
    }) => {
      await abrirNoContato(page);
      await opcao(page, nome).press('Shift');
      await expect(rosto(page)).toHaveCSS('background-color', FUNDOS[nome]);

      const lidos = await contrastes(page);

      expect(lidos).toHaveLength(7);
      for (const { nome: qual, texto, atras } of lidos)
        expect(razao(texto, atras), `${qual}: ${texto} sobre ${atras}`).toBeGreaterThanOrEqual(4.5);
      const aneis = lidos.filter(({ anel }) => anel);
      expect(aneis.map(({ nome: qual }) => qual)).toEqual([nome]);
      for (const { anel = '', fundoDaSecao } of aneis)
        expect(razao(anel, fundoDaSecao), 'anel de foco').toBeGreaterThanOrEqual(3);
      // Os olhos e a borda das opções também aparecem sobre o fundo.
      const desenhos = await secao(page).evaluate((raiz) => [
        ...[...raiz.querySelectorAll('[data-olho]')].map((olho) => getComputedStyle(olho).fill),
        ...[...raiz.querySelectorAll('.contato-botao')].map(
          (botao) => getComputedStyle(botao).borderTopColor,
        ),
      ]);
      expect(desenhos).toHaveLength(6);
      for (const desenho of desenhos)
        expect(razao(desenho, FUNDOS[nome]), `olho ou borda: ${desenho}`).toBeGreaterThanOrEqual(3);
      // A cor não é a única pista: só a ligada tem o fundo cheio.
      expect(
        lidos.filter(({ atras, fundoDaSecao }) => atras !== fundoDaSecao).map((um) => um.nome),
      ).toEqual([nome]);
    });

  test('controle: a conta acusa a tinta sobre o cobalto', () => {
    expect(razao('rgb(27, 22, 19)', FUNDOS.LinkedIn)).toBeCloseTo(2.69, 2);
  });

  test('o ponteiro escolhe a cor, e ela fica quando ele sai', async ({ page }) => {
    await abrirNoContato(page);

    await opcao(page, 'LinkedIn').hover();
    await expect(rosto(page)).toHaveCSS('background-color', FUNDOS.LinkedIn);
    await page.getByRole('heading', { name: 'Contato' }).hover();

    // Mais que os 260 ms da troca: se ela voltasse, já teria voltado.
    await page.waitForTimeout(400);
    expect(await rosto(page).evaluate((um) => getComputedStyle(um).backgroundColor)).toBe(
      FUNDOS.LinkedIn,
    );
  });

  test('sem JavaScript, a cor segue o ponteiro e o foco, e volta ao laranja', async ({ page }) => {
    const bloqueados = await semJavaScript(page);
    await page.goto(`${site()}/pt/`);
    expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);

    await opcao(page, 'Currículo (PDF)').focus();
    await expect(rosto(page)).toHaveCSS('background-color', FUNDOS['Currículo (PDF)']);
    await opcao(page, 'Currículo (PDF)').blur();
    await expect(rosto(page)).toHaveCSS('background-color', FUNDOS['Copiar e-mail']);
    await opcao(page, 'GitHub').hover();
    await expect(rosto(page)).toHaveCSS('background-color', FUNDOS.GitHub);
  });
});

test.describe('a grade das opções, abaixo de 1000 px', () => {
  // Aqui a folha também chega como a quem desligou o JavaScript, como em estrutura.spec.ts.
  async function comoSemScripting(pagina: Page): Promise<void> {
    await semJavaScript(pagina);
    await pagina.route(`${site()}/**`, async (rota) => {
      if (rota.request().resourceType() !== 'stylesheet') return rota.fallback();
      const resposta = await rota.fetch();
      const folha = await resposta.text();
      const body = folha
        .replaceAll(/\(scripting: ?enabled\)/g, '(width < 0px)')
        .replaceAll(/\(scripting: ?none\)/g, '(width >= 0px)');
      if (body === folha) throw new Error('a folha do site não pergunta por scripting');
      return rota.fulfill({ response: resposta, body });
    });
  }
  /** As opções de cada linha, na ordem. */
  const linhas = (pagina: Page) =>
    secao(pagina)
      .locator('.contato-opcao')
      .filter({ visible: true })
      .evaluateAll((opcoes) => {
        const porAltura = new Map<number, string[]>();
        for (const uma of opcoes) {
          const altura = Math.round(uma.getBoundingClientRect().y);
          porAltura.set(altura, [...(porAltura.get(altura) ?? []), uma.textContent ?? '']);
        }
        return [...porAltura.values()];
      });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 999 }),
      height: 720,
    });
  });

  for (const [caminho, comAIlha, semScript] of [
    [
      '/pt/',
      [
        ['Copiar e-mail', 'Currículo (PDF)'],
        ['LinkedIn', 'GitHub'],
      ],
      [['Currículo (PDF)'], ['LinkedIn', 'GitHub']],
    ],
    ['/en/', [['Copy email'], ['LinkedIn', 'GitHub']], [['LinkedIn', 'GitHub']]],
  ] as const) {
    test(`em ${caminho}, com a ilha, a que sobra ocupa a linha toda`, async ({ page }) => {
      await abrirNoContato(page, caminho);

      expect(await linhas(page)).toEqual(comAIlha);
    });

    test(`em ${caminho}, sem JavaScript, o lugar do copiar some`, async ({ page }) => {
      await comoSemScripting(page);
      await page.goto(`${site()}${caminho}`);

      expect(await linhas(page)).toEqual(semScript);
    });
  }
});

test.describe('a subida da seção', () => {
  // Cada começo da subida, com quanto a seção está fora do lugar e se o título já aparecia.
  async function anotarAsSubidas(pagina: Page): Promise<void> {
    await pagina.addInitScript(() => {
      const subidas: { fora: number; tituloAVista: boolean }[] = [];
      Object.assign(window, { subidas });
      document.addEventListener('animationstart', ({ animationName, target }) => {
        if (animationName !== 'contato-sobe' || !(target instanceof HTMLElement)) return;
        // O offsetTop não conta a subida: é o lugar da seção parada.
        const lugar = target.offsetTop - scrollY;
        const titulo = target.querySelector('h2');
        subidas.push({
          fora: target.getBoundingClientRect().top - lugar,
          tituloAVista: lugar + (titulo?.offsetTop ?? 0) < innerHeight,
        });
      });
    });
  }
  const subidas = (pagina: Page) =>
    pagina.evaluate(
      () => (window as unknown as { subidas: { fora: number; tituloAVista: boolean }[] }).subidas,
    );
  const foraDoLugar = (pagina: Page) =>
    rosto(pagina).evaluate((secaoInteira: HTMLElement) =>
      Math.abs(secaoInteira.getBoundingClientRect().top + scrollY - secaoInteira.offsetTop),
    );

  // A subida para em 30 ms, com a seção ainda longe do lugar: o que vem depois não corre contra ela.
  async function pararASubida(pagina: Page): Promise<void> {
    await pagina.addInitScript(() => {
      document.addEventListener('animationstart', ({ animationName, target }) => {
        if (animationName !== 'contato-sobe' || !(target instanceof HTMLElement)) return;
        for (const animacao of target.getAnimations()) {
          if (!(animacao instanceof CSSAnimation) || animacao.animationName !== animationName)
            continue;
          animacao.pause();
          animacao.currentTime = 30;
        }
      });
    });
  }

  async function irAoContatoPeloMenu(pagina: Page): Promise<void> {
    // Rolagem direta: a suave pode parar antes da seção no WebKit (#261), e não é o caso daqui.
    await acrescentarRegra(pagina, 'html { scroll-behavior: auto !important }');
    const cabecalho = pagina.getByRole('banner');
    await expect(cabecalho.locator('[data-estado="fechado"]')).toBeVisible();
    if ((pagina.viewportSize()?.width ?? 0) < 1000)
      await cabecalho.getByRole('button', { name: 'Menu' }).click();
    await cabecalho.getByRole('link', { name: 'Contato' }).click();
    await expect(pagina.locator('#contato')).toBeFocused();
  }

  test('começa antes de o título aparecer, e uma vez só', async ({ page }) => {
    await anotarAsSubidas(page);
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => document.fonts.ready);
    // Perto o bastante para a ilha chegar, com a seção ainda abaixo da tela.
    await rosto(page).evaluate((secaoInteira: HTMLElement) =>
      window.scrollTo({ top: secaoInteira.offsetTop - innerHeight - 60, behavior: 'instant' }),
    );
    await expect(page.locator('.copiar-email-botao')).toBeAttached();
    expect(await subidas(page), 'fora da tela, ela espera').toEqual([]);

    // Devagar, como quem rola a página.
    await expect(async () => {
      await page.evaluate(() => window.scrollBy({ top: 20, behavior: 'instant' }));
      expect(await subidas(page)).toHaveLength(1);
    }).toPass({ intervals: [50] });

    const [subida] = await subidas(page);
    expect(subida?.fora, 'vem de baixo').toBeGreaterThan(20);
    expect(subida?.tituloAVista).toBe(false);
    await expect.poll(() => foraDoLugar(page), 'chega ao lugar').toBeLessThanOrEqual(1);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('#contato').scrollIntoViewIfNeeded();
    expect(await subidas(page), 'na volta, não sobe de novo').toHaveLength(1);
  });

  // Um translate que sobrasse na seção prenderia o aviso a ela: ele sairia da tela.
  test('depois da subida, o aviso do copiar aparece embaixo da tela', async ({ page }) => {
    await anotarAsSubidas(page);
    await recusarACopia(page);
    await abrirNoContato(page);
    await expect.poll(() => subidas(page), 'controle: a seção subiu').toHaveLength(1);
    // O botão perto do fim da tela, com boa parte da seção ainda abaixo dela.
    await secao(page)
      .getByRole('button')
      .evaluate((botao) => botao.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await copiar(page);
    await expect(mensagem(page)).toHaveText(NAO_COPIADO);

    await expect
      .poll(async () => {
        const caixa = await mensagem(page).boundingBox();
        const altura = page.viewportSize()?.height ?? 0;
        return caixa && Math.round(altura - caixa.y - caixa.height);
      }, 'do aviso ao fim da tela')
      .toBe(24);
  });

  // O ponteiro dá o foco ao botão antes do clique: se a seção fosse ao lugar aí, o botão sairia de
  // baixo dele, e o clique cairia no rosto (#260). A subida parada no meio torna o caso exato.
  test('durante a subida, o clique numa opção chega a ela', async ({ page }) => {
    await pararASubida(page);
    await page.addInitScript(() => {
      document.addEventListener('click', ({ target }) => {
        document.documentElement.dataset.cliqueEm = (target as Element).className;
      });
    });
    await permitirCopiar(page);
    await abrirNoContato(page);
    const botao = secao(page).getByRole('button', { name: 'Copiar e-mail' });
    await botao.evaluate((ele) => ele.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect.poll(() => foraDoLugar(page), 'a subida está no meio').toBeGreaterThan(20);
    const antes = await foraDoLugar(page);
    const caixa = await botao.boundingBox();
    if (!caixa) throw new Error('o botão não está na tela');

    await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await page.mouse.down();
    expect.soft(await foraDoLugar(page), 'a seção não pula sob o ponteiro').toBeCloseTo(antes, 0);
    await page.mouse.up();

    await expect(page.locator('html'), 'onde o clique caiu').toHaveAttribute(
      'data-clique-em',
      /copiar-email-botao/,
    );
    await expect(mensagem(page)).toHaveText(COPIADO);
  });

  // O foco que vem de um clique no menu não casa com :focus-visible no Chromium. E a subida acaba ali
  // mesmo: se ficasse só escondida, voltaria quando o ponteiro levasse o foco a uma opção.
  test('pelo menu, com o ponteiro, a seção já está no lugar, e fica nele', async ({ page }) => {
    await page.addInitScript(() => {
      const medidas = { maisFora: 0 };
      Object.assign(window, { medidas });
      const medir = () => {
        const contato = document.querySelector<HTMLElement>('.contato');
        if (contato) {
          const fora = contato.getBoundingClientRect().top + scrollY - contato.offsetTop;
          medidas.maisFora = Math.max(medidas.maisFora, Math.abs(fora));
        }
        requestAnimationFrame(medir);
      };
      requestAnimationFrame(medir);
    });
    await page.goto(`${site()}/pt/`);
    await expect(page.locator('.topo-abertura')).toBeHidden();
    await irAoContatoPeloMenu(page);
    await expect(page.locator('#contato')).toBeInViewport();
    await expect(page.locator('.copiar-email-botao')).toBeAttached();
    // Mais que o tempo da subida, para ela aparecer na medida se acontecer.
    await page.waitForTimeout(1000);

    const maisFora = () =>
      page.evaluate(
        () => (window as unknown as { medidas: { maisFora: number } }).medidas.maisFora,
      );
    expect(await maisFora(), 'o mais longe que ela esteve do lugar').toBeLessThanOrEqual(1);
    await expect(rosto(page), 'a subida acabou').toHaveCSS('translate', 'none');

    await acrescentarRegra(page, '.contato { translate: 0 40px !important }');
    await expect.poll(maisFora, 'controle: a medida vê a seção fora do lugar').toBeGreaterThan(20);
  });

  // Aqui o foco chega com a subida em andamento, e quem leva a seção ao lugar é o Contato.css.
  test('pelo menu, no meio da subida, a seção vai ao lugar na hora', async ({ page }) => {
    await pararASubida(page);
    await abrirNoContato(page);
    await expect.poll(() => foraDoLugar(page), 'controle: no meio da subida').toBeGreaterThan(20);

    await irAoContatoPeloMenu(page);

    expect(await foraDoLugar(page)).toBeLessThanOrEqual(1);
  });

  // A página rola até o foco: com a seção no meio do caminho, pararia fora do lugar.
  test('com o foco dentro dela, a seção vai ao lugar na hora, e não sobe de novo', async ({
    page,
  }) => {
    await anotarAsSubidas(page);
    await page.addInitScript(() => {
      document.addEventListener('animationstart', ({ animationName }) => {
        if (animationName === 'contato-sobe')
          document.getElementById('contato-email')?.focus({ preventScroll: true });
      });
    });
    await page.goto(`${site()}/pt/`);
    await page.locator('#contato').scrollIntoViewIfNeeded();
    await expect(page.locator('#contato-email')).toBeFocused();
    const noFoco = await rosto(page).evaluate(
      (secaoInteira) =>
        secaoInteira.getAnimations().filter((uma) => uma.playState !== 'finished').length,
    );

    expect(noFoco, 'a subida já acabou').toBe(0);
    expect(await foraDoLugar(page)).toBeLessThanOrEqual(1);
    // Passado o tempo dela, sair da seção não a traz de volta.
    await page.waitForTimeout(1000);
    await page.locator('#contato-email').evaluate((email) => email.blur());
    await page.evaluate(
      () => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))),
    );
    const vezes = await subidas(page);
    expect(vezes).toHaveLength(1);
    expect(vezes[0]?.fora, 'controle: ela estava fora do lugar').toBeGreaterThan(20);
  });
});

// O desenho dos olhos é bem maior que o lugar deles. Se a caixa dele passar do fim da seção, fica por
// cima do rodapé para o axe, que deixa de medir o contraste de lá (tests/tela/rodape.spec.ts).
test('o desenho dos olhos acaba no fim da seção, e eles continuam grandes e inteiros', async ({
  page,
}) => {
  await abrirNoContato(page);
  const passaDoFim = () =>
    rosto(page).evaluate((inteira) => {
      const desenho = inteira.querySelector('.contato-olhos > svg');
      if (!desenho) throw new Error('sem os olhos');
      return desenho.getBoundingClientRect().bottom - inteira.getBoundingClientRect().bottom;
    });
  // A altura de um olho, em relação à largura do desenho.
  const tamanho = () =>
    rosto(page).evaluate((inteira) => {
      const [desenho, olho] = ['.contato-olhos > svg', '[data-olho]'].map((seletor) =>
        inteira.querySelector(seletor)?.getBoundingClientRect(),
      );
      return (olho?.height ?? NaN) / (desenho?.width ?? NaN);
    });
  const larguras = doProjeto<readonly number[]>({
    celular: [320, 360, 547, 767],
    tablet: [768, 999],
    desktop: [1000, 1280, 1920],
  });
  for (const width of larguras) {
    await page.setViewportSize({ width, height: 720 });
    expect(Math.abs(await passaDoFim()), `${width} px`).toBeLessThan(0.1);
    // Sem o "slice" do Bot.tsx, seriam um terço disto. Numa piscada também: por isso, a espera.
    await expect.poll(tamanho, `${width} px`).toBeGreaterThan(0.2);
  }
  // Virados para cima, os olhos passam um pouco do alto do desenho. E o rosto, se cortasse o que
  // passa dele, cortaria o anel de foco das opções no celular.
  await expect(secao(page).locator('.contato-olhos > svg')).toHaveCSS('overflow', 'visible');
  await expect(secao(page).locator('.contato-olhos')).toHaveCSS('overflow', 'visible');
  await expect(secao(page).locator('.contato-rosto')).toHaveCSS('overflow', 'visible');

  // Controle: um desenho mais alto passa do fim.
  await acrescentarRegra(page, '.contato-olhos > svg { height: 150% !important }');
  expect(await passaDoFim()).toBeGreaterThan(50);
});

test.describe('o movimento', () => {
  /** Quanto os olhos já viraram: o desenho deles muda a cada quadro. */
  const olhos = (pagina: Page) =>
    secao(pagina)
      .locator('[data-olho]')
      .evaluateAll((desenhos) => desenhos.map((desenho) => desenho.getAttribute('d')));

  // Quanto o meio dos dois olhos está à direita do meio da seção: piscar não muda isso.
  const paraADireita = (pagina: Page) =>
    secao(pagina).evaluate((raiz) => {
      const meio = (item: Element) => {
        const { x, width } = item.getBoundingClientRect();
        return x + width / 2;
      };
      const dosOlhos = [...raiz.querySelectorAll('[data-olho]')].map(meio);
      return dosOlhos.reduce((soma, um) => soma + um, 0) / dosOlhos.length - meio(raiz);
    });

  test('a cor passeia sozinha enquanto ninguém mexe, e os olhos vão com ela', async ({ page }) => {
    await abrirNoContato(page);
    // O copiar fica à esquerda, e o GitHub, à direita.
    await expect.poll(() => paraADireita(page), 'olham o copiar').toBeLessThan(-5);

    await expect(rosto(page)).toHaveCSS('background-color', FUNDOS.GitHub, { timeout: 15_000 });
    await expect.poll(() => paraADireita(page), 'olham o GitHub').toBeGreaterThan(5);
  });

  test('com o ponteiro em qualquer opção, os olhos não cobrem nenhuma delas', async ({ page }) => {
    await abrirNoContato(page);
    const [primeira, ...outras] = OPCOES;
    // O primeiro gesto acaba com o passeio da cor. Ele não entra no laço: se os olhos já olhassem
    // essa opção, não teriam para onde ir.
    await opcao(page, primeira).hover();
    await page.waitForTimeout(700);
    for (const nome of [...outras, primeira]) {
      const antes = await olhos(page);
      await opcao(page, nome).hover();
      await expect.poll(() => olhos(page), 'os olhos se mexeram').not.toEqual(antes);
      // O tempo de os olhos chegarem: eles andam cada vez menos até o alvo.
      await page.waitForTimeout(700);

      const [maisAlto, fimDasOpcoes] = await secao(page).evaluate((raiz) => {
        const alturas = [...raiz.querySelectorAll('[data-olho]')].map(
          (olho) => olho.getBoundingClientRect().top,
        );
        const opcoes = raiz.querySelector('.contato-opcoes');
        return [Math.min(...alturas), opcoes?.getBoundingClientRect().bottom ?? Infinity] as const;
      });
      expect(maisAlto, nome).toBeGreaterThanOrEqual(fimDasOpcoes);
    }
  });

  test.describe('com menos movimento', () => {
    test.use({ reducedMotion: 'reduce' });

    test('os olhos ficam à frente, e a cor troca sem transição', async ({ page }) => {
      await abrirNoContato(page);
      const parados = await olhos(page);

      await opcao(page, 'GitHub').hover();

      const animacoes = await rosto(page).evaluate(
        (contato) => contato.getAnimations({ subtree: true }).length,
      );
      expect(animacoes).toBe(0);
      expect(await rosto(page).evaluate((um) => getComputedStyle(um).backgroundColor)).toBe(
        FUNDOS.GitHub,
      );
      expect(await olhos(page)).toEqual(parados);
    });
  });
});

test.describe('acessibilidade da seção', () => {
  test.use({ reducedMotion: 'reduce' });

  // O aviso sai da tela sozinho: com as esperas longas paradas, ele fica para ser medido.
  async function segurarOAviso(pagina: Page): Promise<void> {
    await pagina.addInitScript(() => {
      const esperar = window.setTimeout.bind(window);
      const semAsLongas = (fazer: TimerHandler, ms = 0, ...resto: unknown[]) =>
        ms === 2600 || ms === 8000 ? 0 : esperar(fazer, ms, ...resto);
      Object.assign(window, { setTimeout: semAsLongas });
    });
  }

  test('no alto contraste, o aviso tem contorno, e os olhos, a cor do texto', async ({ page }) => {
    await page.emulateMedia({
      forcedColors: 'active',
      colorScheme: doProjeto({ celular: 'dark', tablet: 'light', desktop: 'dark' } as const),
    });
    await permitirCopiar(page);
    await segurarOAviso(page);
    await abrirNoContato(page);
    await copiar(page);
    await expect(mensagem(page)).toHaveText(COPIADO);

    await expect(mensagem(page)).toHaveCSS('border-top-style', 'solid');
    const [olho, doSistema] = await secao(page).evaluate((raiz) => {
      const prova = document.createElement('p');
      prova.style.color = 'CanvasText';
      raiz.append(prova);
      const desenho = raiz.querySelector('[data-olho]');
      const lidas = [desenho && getComputedStyle(desenho).fill, getComputedStyle(prova).color];
      prova.remove();
      return lidas;
    });
    expect(olho).toBe(doSistema);
  });

  const analisar = async (pagina: Page) =>
    (await new AxeBuilder({ page: pagina }).include(SECAO).withTags(TAGS_DO_AXE).analyze())
      .violations;

  // Cada projeto põe a seção num estado na largura dele, e os três estados passam por todos.
  for (const estado of ['inicial', 'copiado', 'nao-copiado'] as const)
    test(`o axe não acusa nada na seção, no estado ${estado}`, async ({ page }) => {
      if (estado === 'copiado') await permitirCopiar(page);
      if (estado === 'nao-copiado') await recusarACopia(page);
      await segurarOAviso(page);
      await abrirNoContato(page);
      if (estado === 'inicial') await expect(mensagem(page)).toBeEmpty();
      else {
        await copiar(page);
        await expect(mensagem(page)).toHaveAttribute('data-resultado', estado);
        await expect(mensagem(page)).toHaveText(estado === 'copiado' ? COPIADO : NAO_COPIADO);
      }

      expect(await analisar(page)).toEqual([]);
    });

  for (const nome of ['Currículo (PDF)', 'LinkedIn', 'GitHub'] as const)
    test(`o axe não acusa nada na seção, com ${nome} ligada`, async ({ page }) => {
      await abrirNoContato(page);
      await opcao(page, nome).focus();
      await expect(rosto(page)).toHaveCSS('background-color', FUNDOS[nome]);

      expect(await analisar(page)).toEqual([]);
    });

  test('o axe não acusa nada no idioma sem o currículo', async ({ page }) => {
    await abrirNoContato(page, '/en/');
    await expect(secao(page).getByRole('listitem')).toHaveCount(3);

    expect(await analisar(page)).toEqual([]);
  });

  test('controle: o axe acusa o aviso sem contraste', async ({ page }) => {
    await permitirCopiar(page);
    await segurarOAviso(page);
    await abrirNoContato(page);
    await copiar(page);
    await expect(mensagem(page)).toHaveText(COPIADO);
    await acrescentarRegra(
      page,
      '.copiar-email-aviso { color: var(--texto-secundario) !important }',
    );

    expect((await analisar(page)).map(({ id }) => id)).toContain('color-contrast');
  });
});

// O cabeçalho, o menu, o rodapé e as âncoras no navegador, nos nove projetos (T09): os
// critérios [auto] do menu no R-01, o foco e os alvos de "Componentes" no design-system.md.
// O HTML de cada página é conferido em src/idiomas/paginas.test.tsx, e a ilha do menu, fora do
// navegador, em src/ilhas/ilhas.test.tsx.
import { globSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// As do menu. Certificações está na página, e não no menu (R-01).
const SECOES = [
  ['projetos', 'Projetos'],
  ['habilidades', 'Habilidades'],
  ['experiencia', 'Experiência'],
  ['sobre-mim', 'Sobre mim'],
  ['contato', 'Contato'],
] as const;
// O anel de foco: 3 px de traço, afastado 4 px.
const ANEL = 7;
// Tudo o que recebe o foco no conteúdo e no rodapé, inclusive o que as próximas seções trazem.
const QUEM_RECEBE_O_FOCO = 'a, button, input, select, textarea, summary, [tabindex]';
const FOCAVEIS = `main :is(${QUEM_RECEBE_O_FOCO}), footer :is(${QUEM_RECEBE_O_FOCO})`;

// Cada projeto tem um tamanho de tela. Um teste que precisa de uma largura própria roda um caso
// diferente em cada projeto do motor, e não o mesmo caso três vezes; uma largura que nenhum
// projeto tem (320, por exemplo) fica num projeto só de cada motor.
type Tamanho = 'celular' | 'tablet' | 'desktop';
function doProjeto<T>(casos: Record<Tamanho, T>): T {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return casos[tamanho];
}
// Abaixo de 1000 px, onde há o botão do menu e, sem JavaScript, os links ficam no cabeçalho.
const ESTREITA = { celular: 360, tablet: 768, desktop: 320 } as const;
// Qualquer largura: a do projeto.
const DO_PROJETO = { celular: 360, tablet: 768, desktop: 1280 } as const;

// Os scripts do site chegam vazios, como em tests/tela/idiomas.spec.ts. Isso não desliga o
// JavaScript para o CSS: a folha chega com as perguntas de scripting já respondidas.
async function semJavaScript(pagina: Page): Promise<void> {
  await pagina.route(`${site()}/**`, async (rota) => {
    const tipo = rota.request().resourceType();
    if (tipo === 'script')
      return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    if (tipo !== 'stylesheet') return rota.fallback();
    const resposta = await rota.fetch();
    const folha = await resposta.text();
    const body = folha
      .replaceAll(/\(scripting: ?enabled\)/g, '(width < 0px)')
      .replaceAll(/\(scripting: ?none\)/g, '(width >= 0px)');
    if (body === folha) throw new Error('a folha do site não pergunta por scripting');
    return rota.fulfill({ response: resposta, body });
  });
}

async function comAsLetrasDoSite(pagina: Page): Promise<void> {
  await pagina.evaluate(async () => {
    // Mede já com o estilo novo, que é o que pede as fontes.
    document.body.getBoundingClientRect();
    await document.fonts.ready;
  });
  expect(
    await pagina.evaluate(() => document.fonts.check('800 16px Figtree')),
    'a letra do site carregou',
  ).toBe(true);
  await expect(pagina.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /Figtree/);
}

const menu = (pagina: Page) => pagina.getByRole('navigation', { name: 'Seções' });
const botaoDoMenu = (pagina: Page) => menu(pagina).getByRole('button');
/** O link do cabeçalho até uma seção: o contato fica na lista no celular e à parte no desktop. */
const linkDaSecao = (pagina: Page, nome: string) =>
  pagina.getByRole('banner').getByRole('link', { name: nome }).filter({ visible: true });

async function aumentarALetra(pagina: Page, raiz: string): Promise<void> {
  await pagina.evaluate((tamanho) => {
    document.documentElement.style.fontSize = tamanho;
  }, raiz);
}

// As letras do tamanho novo carregam depois, e a página se acomoda: só então se mede ou rola.
async function letrasProntas(pagina: Page): Promise<void> {
  await expect.poll(() => pagina.evaluate(() => document.fonts.status)).toBe('loaded');
}

// Devolve onde a página parou, que não pode ser o alto dela.
async function rolarComAsLetrasProntas(pagina: Page, y: number): Promise<number> {
  await letrasProntas(pagina);
  const rolada = await pagina.evaluate((alvo) => {
    window.scrollTo({ top: alvo, behavior: 'instant' });
    return window.scrollY;
  }, y);
  expect(rolada, 'a página rolou').toBeGreaterThan(100);
  return rolada;
}

async function abrirComAIlha(pagina: Page, caminho = '/pt/'): Promise<void> {
  await pagina.goto(`${site()}${caminho}`);
  await expect(pagina.locator('nav[data-estado="fechado"]'), 'a ilha do menu montou').toHaveCount(
    1,
  );
}

// O botão de copiar é de uma seção: só chega quando ela está perto (carregador.ts).
async function chegarAoCopiar(pagina: Page): Promise<Locator> {
  const copiar = pagina.locator('main').getByRole('button', { name: 'Copiar e-mail' });
  await pagina.locator('#contato').scrollIntoViewIfNeeded();
  await expect(copiar).toBeVisible();
  return copiar;
}

// Cada seção com ilha, pela pasta (src/secoes/<pasta>/<Nome>.ilha.tsx), com o código dela já rodado.
async function montarAsSecoes(pagina: Page): Promise<void> {
  const secoes = globSync('src/secoes/*/*.ilha.tsx').map((arquivo) => basename(dirname(arquivo)));
  expect(secoes, 'há seção com ilha').toContain('contato');
  for (const secao of secoes) {
    const lugar = pagina.locator(`[data-ilha="${secao}"]`);
    // Pelo script: o Playwright não rola até um lugar vazio, como o do contato antes de montar.
    await lugar.evaluate((alvo) => alvo.scrollIntoView({ behavior: 'instant' }));
    await expect(lugar, `a ilha de ${secao} montou`).toHaveAttribute('data-montada', '');
  }
  // O React desenha logo depois.
  await pagina.evaluate(
    () => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))),
  );
}

// Todos os elementos à vista que recebem foco, na ordem da página. Cada um leva uma marca: pela
// posição (nth), um botão que entrasse no meio do caminho trocaria o elemento medido.
async function focaveisDaPagina(pagina: Page): Promise<Locator[]> {
  const quantos = await pagina
    .locator(FOCAVEIS)
    .filter({ visible: true })
    .evaluateAll((elementos) => {
      elementos.forEach((elemento, i) => elemento.setAttribute('data-focavel', String(i)));
      return elementos.length;
    });
  expect(quantos).toBeGreaterThan(10);
  return Array.from({ length: quantos }, (_, i) => pagina.locator(`[data-focavel="${i}"]`));
}

// O elemento, com o anel de foco, está na tela, sem nada cortado no alto (WCAG 2.4.11).
async function afirmarNaTela(pagina: Page, elemento: Locator): Promise<void> {
  const quem = await elemento.evaluate((alvo) => `${alvo.tagName} "${alvo.textContent.trim()}"`);
  await expect(async () => {
    const caixa = await elemento.boundingBox();
    const altura = pagina.viewportSize()?.height ?? 0;
    const lugar = `${quem}, com ${caixa?.height} px de altura`;
    // Meio px de folga, para a fração que cada motor arredonda de um jeito.
    expect(caixa?.y ?? 0, `no alto, com lugar para o anel: ${lugar}`).toBeGreaterThanOrEqual(
      ANEL - 0.5,
    );
    expect(caixa?.y ?? altura, `na tela: ${lugar}`).toBeLessThan(altura);
  }).toPass({ timeout: 5000 });
}

// O foco não fica escondido (WCAG 2.4.11), mas pode estar cortado: sobra ao menos uma linha.
async function afirmarUmaLinhaNaTela(pagina: Page, elemento: Locator): Promise<void> {
  const linha = 32 * 1.2;
  await expect(async () => {
    const caixa = await elemento.boundingBox();
    const altura = pagina.viewportSize()?.height ?? 0;
    const [alto, pe] = [caixa?.y ?? NaN, (caixa?.y ?? NaN) + (caixa?.height ?? NaN)];
    const aVista = Math.min(pe, altura) - Math.max(alto, 0);
    expect(aVista, `uma linha à vista: ${await elemento.textContent()}`).toBeGreaterThanOrEqual(
      Math.min(linha, caixa?.height ?? linha) - 0.5,
    );
  }).toPass({ timeout: 5000 });
}

// Quem se alcança com Tab recebe o foco por focus(), que rola a página como a tecla. O título
// tem tabindex="-1" e um link da página que aponta para ele: no site, só a âncora o foca, e é
// por ela que o teste o foca também. Qualquer outro elemento, mesmo com tabindex="-1", segue
// com focus(). Um focus() por script num título que já aparece em parte não seria rolado pelo
// Firefox, que só rola no foco quando sobra menos de uma linha do alvo à vista
// (nsFocusManager::ScrollIntoView, com WhenToScroll::IfNotVisible); o Chromium e o WebKit rolam
// até o alvo aparecer inteiro.
async function receberOFoco(pagina: Page, elemento: Locator): Promise<void> {
  const ancora = await elemento.evaluate((alvo) => {
    const focadoPelaAncora =
      alvo.matches('[tabindex="-1"][id]') &&
      document.querySelector(`a[href$="#${CSS.escape(alvo.id)}"]`) !== null;
    return focadoPelaAncora ? alvo.id : '';
  });
  if (!ancora) return elemento.focus();
  await pagina.evaluate((id) => {
    location.hash = id;
  }, ancora);
  await expect(elemento).toBeFocused();
}

// A rolagem é suave, e o título passa por posições boas no caminho: espera a página parar para
// só então medir. Ela para com o título a 32 px do alto, ou no fim, quando não há mais página.
async function afirmarOndeParou(pagina: Page, titulo: Locator): Promise<void> {
  const altoDoTitulo = async () => (await titulo.boundingBox())?.y ?? NaN;
  let antes = NaN;
  let iguais = 0;
  await expect
    .poll(
      async () => {
        const agora = await altoDoTitulo();
        iguais = agora === antes ? iguais + 1 : 0;
        antes = agora;
        return iguais;
      },
      { message: 'a página parou de rolar', intervals: [100] },
    )
    .toBeGreaterThanOrEqual(3);

  const rodape = await pagina.getByRole('contentinfo').boundingBox();
  const fimDaPagina = (rodape?.y ?? 0) + (rodape?.height ?? 0);
  const chegouAoFim = fimDaPagina - (pagina.viewportSize()?.height ?? 0) <= 1;
  const alto = await altoDoTitulo();
  expect(chegouAoFim ? alto >= 31 : Math.abs(alto - 32) <= 1, `o título parou em ${alto} px`).toBe(
    true,
  );
}

for (const comJavaScript of [true, false]) {
  test.describe(comJavaScript ? 'com JavaScript' : 'sem JavaScript', () => {
    test.beforeEach(async ({ page }) => {
      if (comJavaScript) return abrirComAIlha(page);
      await semJavaScript(page);
      await page.goto(`${site()}/pt/`);
    });

    test('cada link das seções leva a rolagem e o foco ao título dela (R-01)', async ({ page }) => {
      const comBotao = comJavaScript && (page.viewportSize()?.width ?? 0) < 1000;
      await expect(botaoDoMenu(page).filter({ visible: true })).toHaveCount(comBotao ? 1 : 0);

      for (const [ancora, nome] of SECOES) {
        if (comBotao) await botaoDoMenu(page).click();
        await linkDaSecao(page, nome).click();

        await expect(page).toHaveURL(`${site()}/pt/#${ancora}`);
        const titulo = page.getByRole('heading', { level: 2, name: nome });
        await expect(titulo).toBeFocused();
        await afirmarOndeParou(page, titulo);
        await afirmarNaTela(page, titulo);
        if (comBotao) await expect(botaoDoMenu(page)).toHaveAttribute('aria-expanded', 'false');
      }
    });

    // A primeira e a última seção bastam: o link é o mesmo componente nas cinco.
    test('pelo teclado (Enter), o mesmo', async ({ page }) => {
      const comBotao = comJavaScript && (page.viewportSize()?.width ?? 0) < 1000;
      await page.keyboard.press('Shift');

      for (const [ancora, nome] of SECOES.filter((_, i) => i === 0 || i === SECOES.length - 1)) {
        if (comBotao) {
          await botaoDoMenu(page).focus();
          await page.keyboard.press('Enter');
        }
        await linkDaSecao(page, nome).focus();
        await page.keyboard.press('Enter');

        await expect(page).toHaveURL(`${site()}/pt/#${ancora}`);
        const titulo = page.getByRole('heading', { level: 2, name: nome });
        await expect(titulo).toBeFocused();
        await afirmarOndeParou(page, titulo);
        await afirmarNaTela(page, titulo);
      }
    });

    test('"Voltar ao topo" leva a rolagem e o foco ao h1', async ({ page }) => {
      const voltar = page.getByRole('contentinfo').getByRole('link', { name: 'Voltar ao topo' });
      await voltar.scrollIntoViewIfNeeded();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);

      await voltar.click();

      const nome = page.getByRole('heading', { level: 1 });
      await expect(nome).toBeFocused();
      await afirmarNaTela(page, nome);
      // A página volta ao começo, com o cabeçalho, e não só até o nome.
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    });

    test('o cabeçalho rola com a página', async ({ page }) => {
      const rolada = await rolarComAsLetrasProntas(page, 300);

      expect((await page.getByRole('banner').boundingBox())?.y).toBeCloseTo(-rolada, 0);
    });

    // A letra dobrada é a de quem a aumentou no navegador (WCAG 1.4.4).
    test('com a letra em 200%, quem recebe o foco aparece', async ({ page, browserName }) => {
      await page.setViewportSize({ width: doProjeto(ESTREITA), height: 568 });
      await aumentarALetra(page, '32px');
      // Uma tecla antes: o foco conta como de teclado, e a rolagem é direta.
      await page.keyboard.press('Shift');
      if (comJavaScript) await montarAsSecoes(page);
      const focaveis = await focaveisDaPagina(page);

      // O Firefox não rola no foco quem ainda mostra uma linha, e sem script o site não rola por ele
      // (ilhas.tsx): ali, um link de duas linhas pode ficar com a de cima fora da tela.
      const soUmaLinha = !comJavaScript && browserName === 'firefox';
      for (const elemento of focaveis.reverse()) {
        await receberOFoco(page, elemento);
        await (soUmaLinha ? afirmarUmaLinhaNaTela : afirmarNaTela)(page, elemento);
      }
    });
  });
}

test('controle: uma linha à vista basta sem script, e o alvo todo escondido ou só com uma beirada falha', async ({
  page,
}) => {
  // A subida do contato mudaria o e-mail de lugar no meio da medida.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirComAIlha(page);
  await page.setViewportSize({ width: doProjeto(ESTREITA), height: 568 });
  await aumentarALetra(page, '32px');
  await letrasProntas(page);
  const email = page.locator('main').getByRole('link', { name: 'contato@exemplo.test' });
  const deixarAVista = (px: number) =>
    email.evaluate((alvo, sobra) => {
      const { bottom } = alvo.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + bottom - sobra, behavior: 'instant' });
    }, px);

  await deixarAVista(45);
  await afirmarUmaLinhaNaTela(page, email);
  for (const px of [20, -10]) {
    await deixarAVista(px);
    await expect(afirmarUmaLinhaNaTela(page, email), `${px} px à vista`).rejects.toThrow(
      'uma linha à vista',
    );
  }
});

// O Firefox não rola no foco quando ainda sobra uma linha do alvo à vista, e um botão de duas
// linhas ficava com a de cima fora da tela. O preventScroll faz o mesmo nos três motores.
test('quem recebe o foco cortado no alto da tela aparece inteiro', async ({ page }) => {
  await abrirComAIlha(page);
  await page.setViewportSize({ width: doProjeto(ESTREITA), height: 568 });
  await aumentarALetra(page, '32px');
  await letrasProntas(page);
  await chegarAoCopiar(page);
  await page.keyboard.press('Shift');
  const alvo = page
    .locator('main')
    .getByRole(doProjeto({ celular: 'link', tablet: 'button', desktop: 'link' }), {
      name: doProjeto({
        celular: 'contato@exemplo.test',
        tablet: 'Copiar e-mail',
        desktop: 'Currículo (PDF)',
      }),
    })
    .last();
  await alvo.evaluate((elemento) => {
    window.scrollTo({
      top: elemento.getBoundingClientRect().top + window.scrollY + 20,
      behavior: 'instant',
    });
    elemento.focus({ preventScroll: true });
  });

  await expect(alvo).toBeFocused();
  await afirmarNaTela(page, alvo);
});

// O preventScroll tira a rolagem do navegador, que pode levar o alvo até a folga dele.
test('quem recebe o foco e já aparece inteiro, com o anel, não puxa a página', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Baixa: com a tela inteira, a página acaba antes de o contato chegar ao alto.
  await page.setViewportSize({ width: doProjeto(DO_PROJETO), height: 400 });
  await abrirComAIlha(page);
  await letrasProntas(page);
  await page.keyboard.press('Shift');
  const alvos = [page.locator('.projetos-link').nth(1), await chegarAoCopiar(page)];
  for (const alvo of alvos) {
    // Quanto a página rola com o foco, com o alto do alvo a tantos px do alto da tela.
    const rolou = (alto: number) =>
      alvo.evaluate(async (elemento: HTMLElement, noAlto) => {
        const doisQuadros = () =>
          new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto)));
        elemento.blur();
        window.scrollBy({ top: elemento.getBoundingClientRect().top - noAlto });
        await doisQuadros();
        const parou = elemento.getBoundingClientRect().top;
        if (Math.abs(parou - noAlto) > 1)
          throw new Error(`o alvo devia estar em ${noAlto} px, e está em ${parou} px`);
        const antes = window.scrollY;
        elemento.focus({ preventScroll: true });
        await doisQuadros();
        return Math.abs(window.scrollY - antes);
      }, alto);
    const altura = await alvo.evaluate((elemento) => elemento.getBoundingClientRect().height);
    const tela = await page.evaluate(() => window.innerHeight);

    expect(await rolou(8), 'no alto da tela').toBe(0);
    expect(await rolou(tela - altura - 8), 'no pé da tela').toBe(0);
    // Só o anel cortado já pede a rolagem, e ela o mostra inteiro.
    expect(await rolou(3), 'o anel fora do alto da tela').toBeGreaterThan(0);
    expect(await rolou(tela - altura - 3), 'o anel fora do pé da tela').toBeGreaterThan(0);
    const { bottom } = await alvo.evaluate((elemento) => elemento.getBoundingClientRect());
    expect(bottom + ANEL, 'o pé do anel').toBeLessThanOrEqual(tela + 0.5);
    // Controles: cortado pelo alto ou pelo pé da tela, ele rola.
    expect(await rolou(-10), 'cortado pelo alto da tela').toBeGreaterThan(0);
    expect(await rolou(tela - altura + 10), 'cortado pelo pé da tela').toBeGreaterThan(0);
  }
});

// Quem volta de outra janela recebe o foco de novo no mesmo link. A página fica onde a pessoa a
// deixou: a rolagem só muda por ação dela (R-36).
test('voltar para a janela não puxa a página até o link que tem o foco', async ({ page }) => {
  await abrirComAIlha(page);
  // O arquivo de uma seção só chega com ela perto, e o topo deixa Projetos longe da abertura.
  await page.locator('#projetos').scrollIntoViewIfNeeded();
  // Os projetos fecham ao chegar o arquivo deles, e a página fica mais curta.
  await expect(page.locator('[data-um-aberto]')).toHaveCount(1);
  await page.keyboard.press('Shift');
  const link = page.locator('main').getByRole('link', { name: 'GitHub' }).first();
  await link.focus();
  await expect(link).toBeFocused();
  const rolada = await rolarComAsLetrasProntas(page, 1500);

  const depois = await link.evaluate((elemento) => {
    window.dispatchEvent(new FocusEvent('blur'));
    elemento.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    return window.scrollY;
  });
  expect(depois).toBe(rolada);

  // Controle: sem ter saído da janela, o mesmo evento rola a página até o link.
  await link.evaluate((elemento) =>
    elemento.dispatchEvent(new FocusEvent('focusin', { bubbles: true })),
  );
  await afirmarNaTela(page, link);
});

test('controle: acusa um título que para colado no alto', async ({ page }) => {
  await abrirComAIlha(page);
  const titulo = page.getByRole('heading', { level: 2, name: 'Projetos' });
  await titulo.evaluate((alvo) => {
    alvo.style.scrollMarginTop = '0';
    alvo.scrollIntoView();
  });

  await expect(afirmarOndeParou(page, titulo)).rejects.toThrow('o título parou em');
});

test('controle: acusa quem fica sem lugar para o anel', async ({ page }) => {
  await abrirComAIlha(page);
  const titulo = page.getByRole('heading', { level: 2, name: 'Projetos' });
  await titulo.evaluate((alvo) => {
    alvo.style.scrollMarginTop = '0';
    alvo.scrollIntoView({ behavior: 'instant' });
  });

  await expect(afirmarNaTela(page, titulo)).rejects.toThrow('no alto, com lugar para o anel');
});

test('o cabeçalho tem a altura do desenho: 68 px, e 80 a partir de 1000', async ({ page }) => {
  await abrirComAIlha(page);
  const altura = async (width: number) => {
    await page.setViewportSize({ width, height: 640 });
    return (await page.getByRole('banner').boundingBox())?.height;
  };

  expect(await altura(doProjeto({ celular: 360, tablet: 768, desktop: 999 }))).toBeCloseTo(68, 0);
  expect(await altura(doProjeto({ celular: 1000, tablet: 1179, desktop: 1280 }))).toBeCloseTo(
    80,
    0,
  );
});

// Cada parte no lugar da captura: a marca no meio da tela, e as pontas nas margens.
test('no desktop, a marca fica no meio do menu, com o estado e o contato nas pontas', async ({
  page,
}) => {
  await page.setViewportSize({
    width: doProjeto({ celular: 1180, tablet: 1440, desktop: 1280 }),
    height: 640,
  });
  await abrirComAIlha(page);
  const banner = page.getByRole('banner');
  await expect(banner.getByText('Aberto a vagas')).toBeVisible();
  await expect(banner.locator('.marca').filter({ visible: true })).toHaveCount(1);
  const itens = menu(page).locator('li').filter({ visible: true });
  await expect(itens).toHaveText(['Projetos', 'Habilidades', 'Pessoa', 'Experiência', 'Sobre mim']);

  const largura = page.viewportSize()?.width ?? 0;
  const lista = await menu(page).boundingBox();
  expect((lista?.x ?? 0) + (lista?.width ?? 0) / 2, 'o menu no meio').toBeCloseTo(largura / 2, 0);
  const estado = await banner.locator('.cabecalho-estado').boundingBox();
  const contato = await linkDaSecao(page, 'Contato').boundingBox();
  const direita = largura - (contato?.x ?? 0) - (contato?.width ?? 0);
  expect(estado?.x, 'as duas pontas à mesma distância').toBeCloseTo(direita, 0);
});

// Até a Figtree chegar, vale a letra do sistema, que pode ser bem mais larga. Se o cabeçalho
// quebrasse em duas linhas com ela, a página saltaria na troca.
for (const idioma of ['pt', 'en'])
  test.describe(`a altura do cabeçalho em /${idioma}/, com a letra de reserva`, () => {
    const larguras = () =>
      doProjeto({
        celular: [1000, 1020, 1040, 1060],
        tablet: [1080, 1100, 1140, 1179],
        desktop: [1180, 1200, 1240, 1280],
      });
    async function afirmarAAltura(pagina: Page, quando: string): Promise<void> {
      for (const largura of larguras()) {
        await pagina.setViewportSize({ width: largura, height: 800 });
        const caixa = await pagina.getByRole('banner').boundingBox();
        expect(caixa?.height, `${quando}, ${largura} px`).toBe(80);
      }
    }

    test('é a mesma antes e depois de a do site chegar', async ({ page }) => {
      let entregar = () => {};
      const espera = new Promise<void>((resolve) => {
        entregar = resolve;
      });
      await page.route('**/*.woff2', async (rota) => {
        await espera;
        await rota.fallback();
      });
      await page.setViewportSize({ width: larguras()[0] ?? 0, height: 800 });
      // O load espera a letra. A folha de estilo já vale quando o cabeçalho tem a caixa dele.
      await page.goto(`${site()}/${idioma}/`, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('banner')).toHaveCSS('display', 'flex');
      await afirmarAAltura(page, 'com a letra do sistema');

      entregar();
      await comAsLetrasDoSite(page);
      await afirmarAAltura(page, 'com a letra do site');
    });

    // A Verdana escreve o menu 20% mais largo que a Figtree. Cada máquina tem uma letra de reserva:
    // esta largura sai da letra do site, e é a mesma em todas.
    test('não muda com uma letra 20% mais larga', async ({ page }) => {
      await page.setViewportSize({ width: larguras()[0] ?? 0, height: 800 });
      await page.goto(`${site()}/${idioma}/`);
      await comAsLetrasDoSite(page);
      const larguraDoMenu = () =>
        page.locator('.menu-lista').evaluate((lista) => lista.getBoundingClientRect().width);
      const comum = await larguraDoMenu();

      await page.locator('.cabecalho :is(a, .rotulo > *)').evaluateAll((textos) => {
        for (const texto of textos as HTMLElement[]) {
          const trecho = document.createRange();
          trecho.selectNodeContents(texto);
          const letras = texto.textContent.trim().length;
          const mais = (0.2 * trecho.getBoundingClientRect().width) / letras;
          const atual = Number.parseFloat(getComputedStyle(texto).letterSpacing) || 0;
          texto.style.letterSpacing = `${atual + mais}px`;
        }
      });

      expect(await larguraDoMenu(), 'a letra ficou larga').toBeGreaterThan(comum + 30);
      await afirmarAAltura(page, 'com a letra larga');
    });
  });

test('abaixo de 1000 px, a marca fica no meio do cabeçalho', async ({ page }) => {
  await page.setViewportSize({
    width: doProjeto({ celular: 360, tablet: 768, desktop: 999 }),
    height: 640,
  });
  await abrirComAIlha(page);
  const marca = page.getByRole('banner').locator('.marca').filter({ visible: true });
  await expect(marca).toHaveCount(1);

  const caixa = await marca.boundingBox();
  expect((caixa?.x ?? 0) + (caixa?.width ?? 0) / 2).toBeCloseTo(
    (page.viewportSize()?.width ?? 0) / 2,
    0,
  );
});

test('entre 1000 e 1180 px, só a modalidade fica à vista', async ({ page }) => {
  await page.setViewportSize({
    width: doProjeto({ celular: 1000, tablet: 1100, desktop: 1179 }),
    height: 640,
  });
  await abrirComAIlha(page);
  const banner = page.getByRole('banner');

  await expect(banner.getByText('remoto ou híbrido')).toBeVisible();
  // Continua para quem ouve.
  expect(await banner.getByText('Aberto a vagas').boundingBox()).toMatchObject({
    width: 1,
    height: 1,
  });
});

// Os links ocupam as linhas de que precisam: nenhum fica escondido, e nenhuma lista rola por dentro.
test('sem JavaScript e com a letra em 200%, os links das seções aparecem todos', async ({
  page,
}) => {
  await semJavaScript(page);
  await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
  await page.goto(`${site()}/pt/`);
  await aumentarALetra(page, '32px');
  await letrasProntas(page);
  const lista = menu(page).getByRole('list');
  const cabecalho = await page.getByRole('banner').boundingBox();
  const fim = (cabecalho?.y ?? 0) + (cabecalho?.height ?? 0);

  expect(
    await lista.evaluate((ul) => [
      getComputedStyle(ul).overflowY,
      ul.scrollHeight - ul.clientHeight,
    ]),
  ).toEqual(['visible', 0]);
  const links = await lista.getByRole('link').all();
  expect(links).toHaveLength(SECOES.length);
  for (const link of links) {
    const caixa = await link.boundingBox();
    const nome = await link.textContent();
    expect(caixa?.x ?? -1, `${nome}: não sai pela esquerda`).toBeGreaterThanOrEqual(0);
    expect(
      (caixa?.x ?? 0) + (caixa?.width ?? Infinity),
      `${nome}: não sai pela direita`,
    ).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
    expect(
      (caixa?.y ?? 0) + (caixa?.height ?? Infinity),
      `${nome}: dentro do cabeçalho`,
    ).toBeLessThanOrEqual(fim);
  }
});

test.describe('enquanto a ilha não monta', () => {
  // Segura o script das ilhas até o teste mandar soltar, como numa rede lenta.
  async function abrirDevagar(pagina: Page): Promise<(estado?: string) => Promise<void>> {
    let soltar = () => {};
    const espera = new Promise<void>((pronto) => {
      soltar = pronto;
    });
    await pagina.route(`${site()}/assets/ilhas-*`, async (rota) => {
      await espera;
      await rota.fallback();
    });
    await pagina.goto(`${site()}/pt/`, { waitUntil: 'commit' });
    await expect(pagina.getByRole('contentinfo')).toBeVisible();
    // Só com o CSS aplicado a posição medida antes de montar é a de verdade.
    await expect(pagina.getByRole('banner')).toHaveCSS('position', 'relative');
    return async (estado = 'fechado') => {
      soltar();
      await expect(pagina.locator(`nav[data-estado="${estado}"]`)).toHaveCount(1);
    };
  }

  // Os links só aparecem com o botão ou sem JavaScript: antes disso, o cabeçalho já tem a altura
  // que vai ter.
  for (const letra of ['16px', '32px'])
    test(`com a letra em ${letra}, montar não mexe a página`, async ({ page }) => {
      await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
      const soltar = await abrirDevagar(page);
      await aumentarALetra(page, letra);
      // O estado das fontes também vale "loaded" antes de a primeira ser pedida: pede e espera.
      await page.evaluate(async () => {
        await Promise.all([...document.fonts].map((fonte) => fonte.load()));
      });
      await letrasProntas(page);
      await expect(menu(page).getByRole('list')).toBeHidden();
      const h1 = page.getByRole('heading', { level: 1 });
      const antes = (await h1.boundingBox())?.y ?? 0;
      expect(antes).toBeGreaterThan(68);

      await soltar();

      await expect(botaoDoMenu(page)).toBeVisible();
      expect((await h1.boundingBox())?.y).toBeCloseTo(antes, 0);
    });

  test('o menu já abre, e a lista aberta continua quando a ilha monta', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    const soltar = await abrirDevagar(page);
    const links = menu(page).getByRole('list').getByRole('link');

    await menu(page).getByRole('link', { name: 'Menu', exact: true }).click();
    await expect(links).toHaveCount(SECOES.length);
    expect(await page.evaluate(() => window.scrollY), 'abrir não rolou').toBe(0);
    const antes = await links.first().boundingBox();
    await soltar('aberto');

    await expect(botaoDoMenu(page)).toHaveAttribute('aria-expanded', 'true');
    expect(await links.first().boundingBox()).toEqual(antes);
    await page.keyboard.press('Escape');
    await expect(links).toHaveCount(0);
    await expect(botaoDoMenu(page)).toBeFocused();
  });

  test('se o script nunca chega, o menu leva à seção e fecha', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    await abrirDevagar(page);
    const lista = menu(page).getByRole('list');

    await menu(page).getByRole('link', { name: 'Menu', exact: true }).click();
    await lista.getByRole('link', { name: 'Habilidades' }).click();

    await expect(page.getByRole('heading', { name: 'Habilidades', level: 2 })).toBeFocused();
    await expect(lista).toBeHidden();
  });
});

test.describe('menu aberto, abaixo de 1000 px', () => {
  test('é um cartão a 8 px do botão, e Esc fecha e devolve o foco', async ({ page }) => {
    const viewport = doProjeto({
      celular: { width: 360, height: 640 },
      tablet: { width: 768, height: 1024 },
      desktop: { width: 999, height: 720 },
    });
    await page.setViewportSize(viewport);
    await abrirComAIlha(page);
    const lista = menu(page).getByRole('list');
    await expect(lista).toBeHidden();
    await botaoDoMenu(page).focus();

    await page.keyboard.press('Enter');

    await expect(botaoDoMenu(page)).toHaveText('Fechar');
    const caixa = await lista.boundingBox();
    const margem = Math.max(20, viewport.width * 0.05);
    expect(caixa?.x).toBeCloseTo(margem, 0);
    const botao = await botaoDoMenu(page).boundingBox();
    expect(caixa?.y).toBeCloseTo((botao?.y ?? NaN) + (botao?.height ?? NaN) + 8, 0);
    expect(caixa?.width).toBeCloseTo(300, 0);
    await expect(lista.getByRole('link')).toHaveText(SECOES.map(([, nome]) => nome));
    // O idioma continua à vista, no cabeçalho.
    await expect(page.getByRole('banner').getByRole('link', { name: 'EN English' })).toBeVisible();
    await menu(page).getByRole('link', { name: 'Contato' }).focus();

    await page.keyboard.press('Escape');

    await expect(lista).toBeHidden();
    await expect(botaoDoMenu(page)).toBeFocused();
    await expect(botaoDoMenu(page)).toHaveText('Menu');
  });

  test('com a letra em 200%, nenhum item passa da lista', async ({ page }) => {
    await abrirComAIlha(page);
    await aumentarALetra(page, '32px');
    const width = doProjeto({ celular: 360, tablet: 390, desktop: 320 });
    await page.setViewportSize({ width, height: 640 });
    await botaoDoMenu(page).click();
    const lista = menu(page).getByRole('list');
    await expect(lista).toBeVisible();
    expect(await lista.evaluate((ul) => ul.scrollWidth - ul.clientWidth), `${width} px`).toBe(0);
  });

  test('um clique fora da lista a fecha', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    await abrirComAIlha(page);
    await botaoDoMenu(page).click();
    await expect(menu(page).getByRole('list')).toBeVisible();

    await page.mouse.click(doProjeto(ESTREITA) - 5, 600);

    await expect(menu(page).getByRole('list')).toBeHidden();
  });

  // O foco que sai pelo começo do documento, com Shift+Tab, volta pelo fim dele.
  test('fecha quando o foco volta à página por outro lugar', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    await abrirComAIlha(page);
    await botaoDoMenu(page).click();
    await botaoDoMenu(page).evaluate((botao) => {
      botao.blur();
    });
    await expect(menu(page).getByRole('list')).toBeVisible();

    await page.getByRole('link', { name: 'Voltar ao topo' }).focus();

    await expect(menu(page).getByRole('list')).toBeHidden();
  });

  // Tablets de verdade, deitados acima de 1000 px e em pé abaixo: um por projeto.
  const deitadoEEmPe = () => {
    const [larga, estreita] = doProjeto({
      celular: [1112, 834],
      tablet: [1180, 820],
      desktop: [1280, 800],
    } as const);
    return {
      deitado: { width: larga, height: estreita },
      emPe: { width: estreita, height: larga },
    };
  };

  // No Chromium, o link escondido perde o foco antes de a página saber que a tela mudou.
  test('girar o tablet com o foco num link leva o foco ao botão', async ({ page }) => {
    const { deitado, emPe } = deitadoEEmPe();
    await page.setViewportSize(deitado);
    await abrirComAIlha(page);
    const link = menu(page).getByRole('link', { name: 'Experiência' });

    for (let vez = 0; vez < 5; vez += 1) {
      await page.setViewportSize(deitado);
      await link.focus();
      await page.setViewportSize(emPe);
      await expect(botaoDoMenu(page), `na vez ${vez + 1}`).toBeFocused();
    }
  });

  test('girar o tablet com o foco no botão leva o foco ao primeiro link', async ({ page }) => {
    const { deitado, emPe } = deitadoEEmPe();
    await page.setViewportSize(emPe);
    await abrirComAIlha(page);

    for (let vez = 0; vez < 5; vez += 1) {
      await page.setViewportSize(emPe);
      await botaoDoMenu(page).focus();
      await page.setViewportSize(deitado);
      await expect(menu(page).getByRole('link').first(), `na vez ${vez + 1}`).toBeFocused();
    }
  });

  // No desktop, o contato sai da lista: é o botão ao lado do idioma.
  test('girar o tablet com o foco no contato do menu leva o foco ao primeiro link', async ({
    page,
  }) => {
    const { deitado, emPe } = deitadoEEmPe();
    await page.setViewportSize(emPe);
    await abrirComAIlha(page);
    await botaoDoMenu(page).click();
    await menu(page).getByRole('link', { name: 'Contato' }).focus();

    await page.setViewportSize(deitado);

    await expect(menu(page).getByRole('link').first()).toBeFocused();
  });

  test('girar o tablet e voltar não reabre o menu por cima da página', async ({ page }) => {
    const { deitado, emPe } = deitadoEEmPe();
    await page.setViewportSize(emPe);
    await abrirComAIlha(page);
    await botaoDoMenu(page).click();
    await expect(menu(page).getByRole('list')).toBeVisible();

    await page.setViewportSize(deitado);
    await expect(menu(page)).toHaveAttribute('data-estado', 'fechado');
    await page.setViewportSize(emPe);

    await expect(botaoDoMenu(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(menu(page).getByRole('list')).toBeHidden();
  });

  // Pela rolagem da página: a lista não prende o que não cabe na tela.
  test('numa tela baixa, a página rola até o último link', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 300 });
    await abrirComAIlha(page);
    await botaoDoMenu(page).click();
    const ultimo = menu(page).getByRole('link', { name: 'Contato' });
    await expect(ultimo).not.toBeInViewport({ ratio: 1 });

    await ultimo.focus();

    await expect(ultimo).toBeInViewport({ ratio: 1 });
  });

  test('a partir de 1000 px, os links ficam à vista e não há botão', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1000, tablet: 1440, desktop: 1280 }),
      height: 720,
    });
    await abrirComAIlha(page);

    await expect(botaoDoMenu(page)).toHaveCount(0);
    for (const [, nome] of SECOES) await expect(linkDaSecao(page, nome)).toHaveCount(1);
  });
});

test.describe('foco', () => {
  const anelDe = (elemento: Locator) =>
    elemento.evaluate((alvo) => {
      const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(alvo);
      return [outlineStyle, outlineWidth, outlineOffset, outlineColor];
    });

  test('com o teclado, o anel tem 3 px, afastado 4, no cabeçalho e no rodapé', async ({ page }) => {
    await abrirComAIlha(page);
    // Uma tecla antes: o foco que vem depois conta como de teclado (:focus-visible).
    await page.keyboard.press('Shift');
    const noCabecalho = page.getByRole('banner').getByRole('link', { name: 'EN English' });
    const noRodape = page.getByRole('contentinfo').getByRole('link', { name: 'Voltar ao topo' });

    for (const link of [noCabecalho, noRodape]) {
      await link.focus();
      expect(await anelDe(link)).toEqual(['solid', '3px', '4px', 'rgb(27, 22, 19)']);
    }
  });

  test('de baixo para cima, quem recebe o foco aparece com o anel', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(DO_PROJETO), height: 300 });
    await abrirComAIlha(page);
    // Todos os botões já na página: um que chega depois ficaria sem medir.
    await montarAsSecoes(page);
    // Uma tecla antes: o foco conta como de teclado, e a rolagem é direta.
    await page.keyboard.press('Shift');
    const focaveis = await focaveisDaPagina(page);

    for (const elemento of focaveis.reverse()) {
      await receberOFoco(page, elemento);
      await afirmarNaTela(page, elemento);
    }
  });
});

// Uma ilha que demora e outra que põe um botão no meio da página, como as das próximas seções.
test('controle: a lista de quem recebe foco espera as ilhas, e um botão a mais não troca ninguém', async ({
  page,
}) => {
  await page.route(/\/assets\/Contato\.ilha-/, async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 600));
    await rota.fallback();
  });
  await abrirComAIlha(page);
  const nomes = (elementos: readonly Locator[]) =>
    Promise.all(elementos.map((elemento) => elemento.textContent()));

  await montarAsSecoes(page);
  const marcados = await focaveisDaPagina(page);
  const porPosicao = await page.locator(FOCAVEIS).filter({ visible: true }).all();
  const antes = await nomes(marcados);
  expect(antes).toContain('Copiar e-mail');
  expect(await nomes(porPosicao)).toEqual(antes);

  await page.getByRole('heading', { level: 2, name: 'Habilidades' }).evaluate((titulo) => {
    const botao = document.createElement('button');
    botao.textContent = 'Botão da ilha';
    titulo.after(botao);
  });

  expect(await nomes(marcados)).toEqual(antes);
  expect(await nomes(porPosicao)).not.toEqual(antes);
});

// O clique é o do mouse, no lugar do botão: o click() do Playwright rolaria o botão para a
// vista antes de clicar, e mediria a rolagem dele, e não a do site.
for (const abrir of ['Enter', 'mouse'] as const)
  test(`abrir o menu (${abrir}) e fechar com Esc não rola`, async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 720 });
    await abrirComAIlha(page);
    // O primeiro toque só fecha a tela de abertura do topo: aqui, ela já saiu.
    await expect(page.locator('.topo-abertura')).toBeHidden();
    // Pouco, para o botão continuar inteiro na tela, com o anel.
    await page.evaluate(() => window.scrollTo({ top: 5, behavior: 'instant' }));
    if (abrir === 'Enter') {
      await botaoDoMenu(page).focus();
      await page.keyboard.press('Enter');
    } else {
      const caixa = await botaoDoMenu(page).boundingBox();
      await page.mouse.click(
        (caixa?.x ?? 0) + (caixa?.width ?? 0) / 2,
        (caixa?.y ?? 0) + (caixa?.height ?? 0) / 2,
      );
    }
    await expect(botaoDoMenu(page)).toHaveAttribute('aria-expanded', 'true');
    expect(await page.evaluate(() => window.scrollY), 'abrir não rolou').toBe(5);
    // O foco entra na lista direto, e não com Tab: no Mac, o Tab do WebKit pula os links e
    // sairia do menu, para o primeiro nome dos projetos.
    const primeiroLink = menu(page).getByRole('link').first();
    await primeiroLink.focus();
    await expect(primeiroLink, 'o foco saiu do botão').toBeFocused();
    await page.keyboard.press('Escape');

    await expect(botaoDoMenu(page)).toBeFocused();
    expect(await page.evaluate(() => window.scrollY), 'a página ficou onde estava').toBe(5);
  });

// O link do cabeçalho que recebe o foco aparece inteiro, com lugar para o anel, indo e voltando:
// com a página rolada, sem JavaScript e com a letra grande, e na lista aberta numa tela baixa.
test.describe('o link focado aparece inteiro', () => {
  async function afirmarCadaUmInteiro(pagina: Page, links: Locator[]): Promise<void> {
    await pagina.keyboard.press('Shift');
    const altura = pagina.viewportSize()?.height ?? 0;
    for (const link of links) {
      await link.focus();
      await afirmarNaTela(pagina, link);
      const nome = await link.textContent();
      // O WebKit só rola no quadro seguinte ao foco.
      await expect(async () => {
        const caixa = await link.boundingBox();
        expect(
          (caixa?.y ?? 0) + (caixa?.height ?? Infinity),
          `${nome}: o pé à vista`,
        ).toBeLessThanOrEqual(altura - ANEL + 0.5);
      }).toPass({ timeout: 5000 });
    }
  }

  // De trás para a frente primeiro: é como o Shift+Tab chega ao cabeçalho, vindo da página.
  test('sem JavaScript, com a letra grande e a página rolada', async ({ page }) => {
    const [largura, letra] = doProjeto({
      celular: [360, '24px'],
      tablet: [768, '32px'],
      desktop: [320, '20px'],
    } as const);
    await semJavaScript(page);
    await page.setViewportSize({ width: largura, height: 640 });
    await page.goto(`${site()}/pt/`);
    await aumentarALetra(page, letra);
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    expect((await page.getByRole('banner').boundingBox())?.y).toBeLessThan(-640);
    const links = await page.getByRole('banner').getByRole('link').filter({ visible: true }).all();
    expect(links.length).toBeGreaterThan(SECOES.length);

    await afirmarCadaUmInteiro(page, [...links].reverse().concat(links));
  });

  // O link que só mostra uma beirada no alto da tela vem inteiro, com lugar para o anel: os
  // três motores rolam quem aparece menos que uma linha.
  test('sem JavaScript, com a letra grande e o link cortado no alto da tela', async ({ page }) => {
    await semJavaScript(page);
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    await page.goto(`${site()}/pt/`);
    await aumentarALetra(page, '32px');
    await letrasProntas(page);
    const link = menu(page).getByRole('link', { name: 'Habilidades' });
    await link.evaluate((alvo) => {
      const { bottom } = alvo.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + bottom - 6, behavior: 'instant' });
    });
    expect((await link.boundingBox())?.y).toBeLessThan(-20);

    await afirmarCadaUmInteiro(page, [link]);
  });

  test('com o menu aberto numa tela baixa', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 300 });
    await abrirComAIlha(page);
    // Pelo teclado, como quem chega aos links com Tab: depois de um clique, o Firefox não mostra o
    // anel no foco que vem de um script, e o site só rola por quem tem o anel (ilhas.tsx).
    await botaoDoMenu(page).focus();
    await page.keyboard.press('Enter');
    const lista = menu(page).getByRole('list');
    const links = await lista.getByRole('link').all();
    expect(links).toHaveLength(SECOES.length);

    await afirmarCadaUmInteiro(page, links.concat([...links].reverse()));
  });
});

// As próximas seções trazem botões, rádios, caixas de marcar e "Detalhes" (design-system.md): a
// folga do anel vale para eles também. Cada um começa fora da tela e recebe o foco.
// Campos de texto ficam de fora: o site não tem formulário, e o WebKit, para mostrar o cursor,
// rola o campo de texto sem a folga.
// Cada um parte de dois lugares: todo acima da tela, e cortado por ela pela metade.
test('links, botões, rádios, caixas de marcar e resumos param com lugar para o anel', async ({
  page,
}) => {
  await page.setViewportSize({ width: doProjeto(DO_PROJETO), height: 300 });
  await abrirComAIlha(page);
  await page.getByRole('heading', { level: 2, name: 'Habilidades' }).evaluate((titulo) => {
    const criar = (tag: string, nome: string, tipo = '') => {
      const elemento = document.createElement(tag);
      elemento.setAttribute('aria-label', nome);
      if (tipo) elemento.setAttribute('type', tipo);
      else elemento.textContent = nome;
      return elemento;
    };
    const detalhes = document.createElement('details');
    detalhes.append(criar('summary', 'Resumo'));
    const link = criar('a', 'Link');
    link.setAttribute('href', '#topo');
    link.style.cssText = 'display: block; height: 44px';
    titulo.after(
      link,
      criar('button', 'Botão'),
      criar('input', 'Rádio', 'radio'),
      criar('input', 'Caixa', 'checkbox'),
      criar('select', 'Opções'),
      detalhes,
    );
  });
  const novos = await page
    .locator('main')
    .locator(':is(a, button, input, select, summary)[aria-label]')
    .all();
  expect(novos).toHaveLength(6);

  for (const elemento of novos)
    for (const partida of ['todo acima', 'cortado pela metade'] as const) {
      // O foco sai antes: focus() em quem já tem o foco não rola a página.
      await page.getByRole('contentinfo').getByRole('link', { name: 'Voltar ao topo' }).focus();
      const alto = await elemento.evaluate((alvo, lugar) => {
        const { top, height } = alvo.getBoundingClientRect();
        const noAlto = lugar === 'todo acima' ? -height - 20 : -height / 2;
        window.scrollTo({ top: window.scrollY + top - noAlto, behavior: 'instant' });
        return alvo.getBoundingClientRect().top;
      }, partida);
      expect(alto, `${partida}: começa cortado`).toBeLessThan(0);

      await elemento.focus();
      await afirmarNaTela(page, elemento);
    }
});

// Um alvo alto, que já aparece em parte, o Firefox não rola ao dar o foco: só rola quando sobra
// menos de uma linha dele (nsFocusManager, com WhenToScroll::IfNotVisible). Quem o traz inteiro ali é
// o ilhas.tsx. Parte de todo acima da tela até todo à vista.
test('um link alto que recebe o foco aparece inteiro, de onde quer que parta', async ({ page }) => {
  await page.setViewportSize({ width: doProjeto(DO_PROJETO), height: 300 });
  await abrirComAIlha(page);
  const link = page.getByRole('link', { name: 'Link alto' });
  await page.getByRole('heading', { level: 2, name: 'Habilidades' }).evaluate((titulo) => {
    const alto = document.createElement('a');
    alto.textContent = 'Link alto';
    alto.setAttribute('href', '#topo');
    alto.style.cssText = 'display: block; height: 168px';
    titulo.after(alto);
  });
  await page.keyboard.press('Shift');

  for (let partida = -180; partida <= 40; partida += 20) {
    // O foco sai antes: focus() em quem já tem o foco não rola a página.
    await page.getByRole('contentinfo').getByRole('link', { name: 'Voltar ao topo' }).focus();
    await link.evaluate((alvo, noAlto) => {
      const topo = window.scrollY + alvo.getBoundingClientRect().top - noAlto;
      window.scrollTo({ top: topo, behavior: 'instant' });
    }, partida);

    await link.focus();

    await afirmarNaTela(page, link);
  }
});

interface Alvo {
  nome: string;
  onde: string;
  largura: number;
  altura: number;
  minimo: number;
}

// Botões e controles têm 44 × 44 px, e links, 24 × 24 (design-system.md, "Alvo de toque").
async function alvosPequenos(
  pagina: Page,
): Promise<{ medidos: number; lugares: Record<string, number>; pequenos: Alvo[] }> {
  const alvos = await pagina
    .locator('a:visible, button:visible, summary:visible')
    .evaluateAll((elementos) =>
      elementos.map((elemento): Alvo => {
        const { width, height } = elemento.getBoundingClientRect();
        const controle = elemento.matches('button, summary, .botao, header a, [hreflang]');
        return {
          nome: elemento.textContent,
          // O nome da seção; o topo é a única sem um.
          onde: elemento.closest('header')
            ? 'cabeçalho'
            : elemento.closest('footer')
              ? 'rodapé'
              : (elemento.closest('.secao')?.getAttribute('aria-labelledby') ?? 'topo'),
          largura: width,
          altura: height,
          minimo: controle ? 44 : 24,
        };
      }),
    );
  const lugares: Record<string, number> = {};
  for (const { onde } of alvos) lugares[onde] = (lugares[onde] ?? 0) + 1;
  return {
    medidos: alvos.length,
    lugares,
    // Meio centésimo de folga, para a fração de px que cada motor arredonda de um jeito.
    pequenos: alvos.filter(
      ({ largura, altura, minimo }) => Math.min(largura, altura) < minimo - 0.005,
    ),
  };
}

test.describe('alvos de toque (WCAG 2.5.8)', () => {
  test('no início, com o menu fechado e aberto', async ({ page }) => {
    await abrirComAIlha(page);
    await chegarAoCopiar(page);
    const fechado = await alvosPequenos(page);
    expect(fechado.pequenos).toEqual([]);
    expect(fechado.medidos).toBeGreaterThanOrEqual(8);

    // Em 1000 px, o que segue a unidade tem o menor tamanho do desktop.
    await page.setViewportSize({ width: 1000, height: 800 });
    await montarAsSecoes(page);
    const noMenorDesktop = await alvosPequenos(page);
    expect(noMenorDesktop.pequenos).toEqual([]);
    expect(Object.keys(noMenorDesktop.lugares)).toEqual(
      expect.arrayContaining(['topo', 'projetos', 'sobre-mim', 'contato', 'rodapé']),
    );

    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 390, desktop: 320 }),
      height: 640,
    });
    await botaoDoMenu(page).click();
    const aberto = await alvosPequenos(page);

    expect(aberto.pequenos).toEqual([]);
    // No cabeçalho, o botão, os cinco links do menu e os dois idiomas. Quantos há em cada seção é
    // do teste dela; aqui, nenhuma das que têm link ou botão fica sem medir.
    expect(aberto.lugares.cabeçalho).toBe(8);
    expect(Object.keys(aberto.lugares)).toEqual(
      expect.arrayContaining(['topo', 'projetos', 'sobre-mim', 'contato', 'rodapé']),
    );
  });

  test('sem JavaScript, no início e na raiz', async ({ page }) => {
    await semJavaScript(page);
    for (const [caminho, minimo] of [
      ['/pt/', 12],
      ['/', 2],
    ] as const) {
      await page.goto(`${site()}${caminho}`);
      await comAsLetrasDoSite(page);
      const { medidos, pequenos } = await alvosPequenos(page);
      expect(pequenos).toEqual([]);
      expect(medidos).toBeGreaterThanOrEqual(minimo);
    }
  });

  test('na página não encontrada', async ({ page, guarda }) => {
    guarda.paginaNaoEncontrada(await page.goto(`${site()}/nao-existe`));

    expect(await alvosPequenos(page)).toMatchObject({ medidos: 5, pequenos: [] });
  });

  test('controle: acusa um botão e um resumo de 40 px e um link de 20 px', async ({ page }) => {
    await abrirComAIlha(page);
    await page.evaluate(() => {
      for (const [tipo, altura] of [
        ['button', '40px'],
        ['summary', '40px'],
        ['a', '20px'],
      ] as const) {
        const alvo = document.createElement(tipo);
        alvo.textContent = tipo;
        Object.assign(alvo.style, { display: 'block', width: '60px', height: altura, padding: 0 });
        document.querySelector('main')?.append(alvo);
      }
    });

    expect((await alvosPequenos(page)).pequenos.map(({ nome }) => nome)).toEqual([
      'button',
      'summary',
      'a',
    ]);
  });
});

test.describe('largura da página', () => {
  const sobra = (pagina: Page) =>
    pagina.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  const LARGURAS = [320, 360, 768, 999, 1000, 1180, 1280, 1440, 1920];

  test('nada transborda de 320 a 1920 px, com a letra do navegador em 16, 20 ou 32 px', async ({
    page,
    guarda,
  }) => {
    const raiz = doProjeto({ celular: '16px', tablet: '20px', desktop: '32px' });
    await semJavaScript(page);
    for (const caminho of ['/', '/pt/', '/en/', '/nao-existe']) {
      const resposta = await page.goto(`${site()}${caminho}`);
      if (caminho === '/nao-existe') guarda.paginaNaoEncontrada(resposta);
      await page.evaluate((tamanho) => {
        document.documentElement.style.fontSize = tamanho;
      }, raiz);
      await comAsLetrasDoSite(page);
      for (const width of LARGURAS) {
        await page.setViewportSize({ width, height: 720 });
        expect(await sobra(page), `${caminho} em ${width} px`).toBe(0);
      }
    }
  });

  test('controle: acusa um elemento mais largo que a tela', async ({ page }) => {
    await abrirComAIlha(page);
    await page.evaluate(() => {
      const largo = document.createElement('div');
      Object.assign(largo.style, { width: '3000px', height: '1px' });
      document.querySelector('main')?.append(largo);
    });

    expect(await sobra(page)).toBeGreaterThan(0);
  });
});

test.describe('nomes das regiões', () => {
  // A regra é de boas práticas, fora das tags da meta: por isso é pedida pelo nome.
  const repetidas = async (pagina: Page) =>
    (await new AxeBuilder({ page: pagina }).withRules(['landmark-unique']).analyze()).violations;

  for (const caminho of ['/pt/', '/en/'])
    test(`em ${caminho}, nenhuma região repete o nome de outra`, async ({ page }) => {
      await abrirComAIlha(page, caminho);

      expect(await repetidas(page)).toEqual([]);
    });

  test('controle: acusa duas navegações com o mesmo nome', async ({ page }) => {
    await abrirComAIlha(page);
    await page.evaluate(() => {
      for (const nav of document.querySelectorAll('nav')) nav.setAttribute('aria-label', 'Igual');
    });

    expect((await repetidas(page)).map(({ id }) => id)).toEqual(['landmark-unique']);
  });
});

// O WebKit tira da árvore de acessibilidade a lista em que nenhum item tem marcador, e o VoiceOver
// deixa de dizer "lista, N itens". Marcador, ali, é o item continuar list-item com um
// list-style-type que não seja none; o texto vazio conta e não desenha nada
// (determineListRoleWithCleanChildren, em AccessibilityNodeObject.cpp do WebKit). O leitor de tela
// de verdade é da T17 (#68).
test.describe('listas no Safari', () => {
  // Uma regra a mais na folha do site, pelo CSSOM: um <style> novo a CSP bloquearia.
  const acrescentarRegra = (pagina: Page, regra: string) =>
    pagina.evaluate((texto) => {
      const folha = document.styleSheets[0];
      if (!folha) throw new Error('a página não tem a folha do site');
      folha.insertRule(texto, folha.cssRules.length);
    }, regra);
  const listasSemMarcador = (pagina: Page) =>
    pagina.locator('ul').evaluateAll((listas) =>
      listas
        .filter((lista) =>
          [...lista.children].every((item) => {
            const { display, listStyleType } = getComputedStyle(item);
            return display !== 'list-item' || listStyleType === 'none';
          }),
        )
        .map((lista) => lista.className || lista.parentElement?.className),
    );
  const marcadores = (pagina: Page) =>
    pagina
      .locator('ul > li')
      .evaluateAll((itens) => [
        ...new Set(itens.map((item) => getComputedStyle(item).listStyleType)),
      ]);

  for (const caminho of ['/pt/', '/en/'])
    test(`em ${caminho}, toda lista tem o marcador que o Safari exige, sem desenho`, async ({
      page,
    }) => {
      await page.goto(`${site()}${caminho}`);

      expect(await page.locator('ul').count()).toBeGreaterThan(10);
      expect(await listasSemMarcador(page)).toEqual([]);
      expect(await marcadores(page)).toEqual(['""']);
    });

  test('controle: acusa a lista sem marcador e a de itens que não são list-item', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    // Duas listas do cabeçalho: as das seções mudam com o desenho de cada uma.
    await acrescentarRegra(page, '.menu-lista > li { list-style: none !important }');
    await acrescentarRegra(page, '.cabecalho .idiomas > li { display: flex }');

    expect(await listasSemMarcador(page)).toEqual(['menu-lista', 'idiomas']);
  });
});

test('as letras são as do site, nos pesos do catálogo', async ({ page }) => {
  await abrirComAIlha(page);

  const carregadas = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((fonte) => fonte.status === 'loaded')
      .map((fonte) => `${fonte.family.replaceAll('"', '')} ${fonte.weight}`)
      .sort();
  });

  expect(carregadas).toEqual(['Figtree 300 900']);
});

test.describe('idioma no cabeçalho', () => {
  const idiomas = (pagina: Page) => pagina.getByRole('banner').locator('[hreflang]');

  test('os dois à vista em toda largura, com a sigla', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 320, tablet: 768, desktop: 1280 }),
      height: 640,
    });
    await abrirComAIlha(page);
    await expect(idiomas(page).filter({ visible: true })).toHaveText([
      'PT Português',
      'EN English',
    ]);
    // O nome completo é só para quem ouve.
    for (const nome of ['Português', 'English'])
      expect(await idiomas(page).getByText(nome).boundingBox()).toMatchObject({
        width: 1,
        height: 1,
      });
  });

  test('no alto contraste, o idioma atual continua diferente do outro', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 1280 }),
      height: 640,
    });
    await abrirComAIlha(page);
    await page.emulateMedia({ forcedColors: 'active' });
    // Sem isso, um motor que não emulasse o alto contraste passaria com as cores normais.
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);

    for (const lugar of ['banner', 'contentinfo'] as const) {
      const [atual, outro] = await page
        .getByRole(lugar)
        .locator('[hreflang]')
        .evaluateAll((links) =>
          links.map((link) => {
            return getComputedStyle(link).backgroundColor;
          }),
        );
      expect(atual, lugar).not.toBe(outro);
    }
  });
});

test.describe('botões no alto contraste', () => {
  // Os botões à vista sem contorno, fora das cores do sistema ou com o texto da cor do fundo.
  const semContraste = (pagina: Page) =>
    pagina
      .locator('.botao')
      .filter({ visible: true })
      .evaluateAll((botoes) =>
        botoes
          .filter((botao) => {
            const estilo = getComputedStyle(botao);
            return (
              estilo.borderTopStyle !== 'solid' ||
              parseFloat(estilo.borderTopWidth) === 0 ||
              estilo.forcedColorAdjust === 'none' ||
              estilo.color === estilo.backgroundColor
            );
          })
          .map((botao) => botao.textContent),
      );

  async function abrirNoAltoContraste(pagina: Page): Promise<void> {
    await abrirComAIlha(pagina);
    await chegarAoCopiar(pagina);
    await pagina.emulateMedia({ forcedColors: 'active' });
    expect(await pagina.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
  }

  test('cada botão continua com contorno e texto legível', async ({ page }) => {
    await abrirNoAltoContraste(page);

    // "Voltar ao topo" não é um .botao: o contraste dele está em tests/tela/rodape.spec.ts.
    expect(
      await page.locator('main .botao').filter({ visible: true }).count(),
      'botões à vista no main',
    ).toBeGreaterThan(0);
    expect(await semContraste(page)).toEqual([]);
  });

  test('controle: acusa o botão sem contorno e o que tem o texto da cor do fundo', async ({
    page,
  }) => {
    await abrirNoAltoContraste(page);
    // Dois botões a mais, e não os das seções, que mudam com o desenho de cada uma. O texto e o
    // fundo iguais valem também com as cores do sistema.
    await page.evaluate(() => {
      const criar = (nome: string) => {
        const botao = document.createElement('button');
        botao.className = 'botao';
        botao.textContent = nome;
        document.querySelector('main')?.append(botao);
        return botao.style;
      };
      criar('Sem contorno').setProperty('border-style', 'none');
      const apagado = criar('Texto da cor do fundo');
      apagado.setProperty('color', 'Canvas');
      apagado.setProperty('background', 'Canvas');
    });

    // A cor do botão muda aos poucos: só no fim ela é a do fundo.
    await expect.poll(() => semContraste(page)).toEqual(['Sem contorno', 'Texto da cor do fundo']);
  });
});

// Animada, a chegada mostraria a página inteira passando, e a rolagem podia parar no meio.
test('quem chega por um link com âncora já encontra a página na seção', async ({ page }) => {
  await page.setViewportSize({ width: doProjeto(ESTREITA), height: 300 });
  await page.addInitScript(() => {
    const posicoes: number[] = [];
    Object.assign(window, { posicoes });
    addEventListener('scroll', () => posicoes.push(window.scrollY));
  });
  await abrirComAIlha(page, '/pt/#contato');
  const contato = page.getByRole('heading', { level: 2, name: 'Contato' });
  await afirmarOndeParou(page, contato);

  const { posicoes, fim } = await page.evaluate(() => ({
    posicoes: (window as unknown as { posicoes: number[] }).posicoes,
    fim: window.scrollY,
  }));
  expect(fim).toBeGreaterThan(500);
  // A chegada rola a página: sem nenhuma posição anotada, o filtro abaixo não mediria nada.
  expect(posicoes.length).toBeGreaterThan(0);
  // Uma folga para as letras do site, que chegam depois e mudam um pouco a altura do texto.
  expect(posicoes.filter((posicao) => posicao < fim - 100)).toEqual([]);
});

// A rolagem só fica suave depois da carga e das letras do site (ilhas.tsx), e o goto pode voltar
// antes disso: os dois testes esperam a suave chegar (issue #208). A direta, depois, é lida na hora.
test('a rolagem só é suave para quem não pediu menos movimento', async ({ page }) => {
  await abrirComAIlha(page);
  const rolagem = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await rolagem()).toBe('auto');
});

// No WebKit, um foco que chega no meio de uma rolagem suave às vezes não rola a página.
test('com o teclado, a rolagem é direta', async ({ page }) => {
  await abrirComAIlha(page);
  const rolagem = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth');

  await page.keyboard.press('Shift');
  await page.getByRole('link', { name: 'Voltar ao topo' }).focus();

  expect(await rolagem()).toBe('auto');
});

test.describe('a frase da seção', () => {
  const partes = (pagina: Page, ancora: string) =>
    pagina.locator(`h2#${ancora}`).evaluate((h2) => {
      const frase = h2.nextElementSibling as HTMLElement;
      // Uma caixa vazia na linha marca a linha de base de cada um.
      const base = (texto: Element) => {
        const marco = texto.appendChild(document.createElement('span'));
        marco.style.display = 'inline-block';
        const { bottom } = marco.getBoundingClientRect();
        marco.remove();
        return bottom;
      };
      const [titulo, ao] = [h2.getBoundingClientRect(), frase.getBoundingClientRect()];
      return {
        visivel: frase.checkVisibility(),
        entre: ao.left - titulo.right,
        abaixo: ao.top - titulo.bottom,
        margem: ao.left - titulo.left,
        bases: base(frase) - base(h2),
      };
    });

  test('de 1000 px para cima, fica ao lado do título, na mesma linha de base', async ({ page }) => {
    await abrirComAIlha(page);
    // O vão tem 3 unidades. A frase de Projetos, que divide a linha com o disco, só cabe com mais
    // largura: em 1000 px ela desce, no teste "a que não cabe ao lado desce inteira".
    for (const { width, vao, ancoras } of doProjeto({
      celular: [
        { width: 1000, vao: 25.5, ancoras: ['habilidades', 'contato'] },
        { width: 1200, vao: 30.6, ancoras: ['projetos', 'habilidades', 'contato'] },
      ],
      tablet: [{ width: 1440, vao: 36.7, ancoras: ['projetos', 'habilidades', 'contato'] }],
      desktop: [{ width: 1280, vao: 32.6, ancoras: ['projetos', 'habilidades', 'contato'] }],
    })) {
      await page.setViewportSize({ width, height: 720 });
      await letrasProntas(page);
      for (const ancora of ancoras) {
        const { visivel, entre, bases } = await partes(page, ancora);
        expect(visivel, ancora).toBe(true);
        expect(entre, `${ancora} em ${width} px`).toBeCloseTo(vao, 0);
        expect(bases, ancora).toBeCloseTo(0, 0);
      }
    }
  });

  test('abaixo de 1000 px, fica embaixo do título, e a de habilidades some', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 999 }),
      height: 720,
    });
    await abrirComAIlha(page);
    for (const ancora of ['projetos', 'contato']) {
      const { visivel, abaixo, margem } = await partes(page, ancora);
      expect(visivel, ancora).toBe(true);
      expect(abaixo, ancora).toBeGreaterThan(0);
      expect(margem, ancora).toBeCloseTo(0, 0);
    }
    expect((await partes(page, 'habilidades')).visivel).toBe(false);
  });

  test('a que não cabe ao lado desce inteira', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 720 });
    await abrirComAIlha(page);
    for (const letra of ['16px', '32px']) {
      await aumentarALetra(page, letra);
      await letrasProntas(page);

      const { abaixo, margem } = await partes(page, 'projetos');
      expect(abaixo, letra).toBeGreaterThanOrEqual(0);
      expect(margem, letra).toBeCloseTo(0, 0);
    }
  });
});

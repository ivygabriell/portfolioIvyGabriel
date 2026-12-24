// O cabeçalho, o menu, o rodapé e as âncoras no navegador, nos nove projetos (T09): os
// critérios [auto] do menu no R-01, o foco e os alvos de "Componentes" no design-system.md.
// O HTML de cada página é conferido em src/idiomas/paginas.test.tsx, e a ilha do menu, fora do
// navegador, em src/ilhas/ilhas.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
const SECOES = [
  ['projetos', 'Projetos'],
  ['habilidades', 'Habilidades'],
  ['experiencia', 'Experiência'],
  ['sobre-mim', 'Sobre mim'],
  ['contato', 'Contato'],
] as const;
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;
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
// Abaixo de 1024 px, onde há o botão do menu e, sem a ilha, os links ficam no cabeçalho.
const ESTREITA = { celular: 360, tablet: 768, desktop: 320 } as const;
// Qualquer largura: a do projeto.
const DO_PROJETO = { celular: 360, tablet: 768, desktop: 1280 } as const;

// Os scripts do site chegam vazios, como em tests/tela/idiomas.spec.ts.
async function semJavaScript(pagina: Page): Promise<void> {
  await pagina.route(`${site()}/**`, (rota) =>
    rota.request().resourceType() === 'script'
      ? rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
      : rota.fallback(),
  );
}

// Os scripts vazios não desligam o JavaScript para o CSS: sem esta marca, a raiz ficaria com a
// letra do sistema (fontes.css), e quem não tem JavaScript a vê com as do site.
async function comAsLetrasDoSite(pagina: Page): Promise<void> {
  await pagina.evaluate(async () => {
    document.documentElement.dataset.parada = '';
    // Mede já com o estilo novo, que é o que pede as fontes.
    document.body.getBoundingClientRect();
    await document.fonts.ready;
  });
  expect(
    await pagina.evaluate(() => document.fonts.check('800 16px "Bricolage Grotesque"')),
    'a letra do nome carregou',
  ).toBe(true);
  await expect(pagina.getByRole('heading', { level: 1 })).toHaveCSS(
    'font-family',
    /Bricolage Grotesque/,
  );
}

const menu = (pagina: Page) => pagina.getByRole('navigation', { name: 'Seções' });
const botaoDoMenu = (pagina: Page) => menu(pagina).getByRole('button');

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

// O elemento, com o anel de foco, está na tela e abaixo do cabeçalho (WCAG 2.4.11). O cabeçalho
// é fixo; só sem a ilha e com a letra grande ele rola com a página: ali o teste confere que ele
// está onde a rolagem o pôs, e vale o pé dele na tela.
async function afirmarForaDoCabecalho(
  pagina: Page,
  elemento: Locator,
  modo: 'fixo' | 'rola com a página' = 'fixo',
): Promise<void> {
  const quem = await elemento.evaluate((alvo) => `${alvo.tagName} "${alvo.textContent.trim()}"`);
  await expect(async () => {
    const cabecalho = await pagina.getByRole('banner').boundingBox();
    const caixa = await elemento.boundingBox();
    const altura = pagina.viewportSize()?.height ?? 0;
    if (modo === 'fixo') expect(cabecalho?.y, 'o cabeçalho continua no alto da tela').toBe(0);
    else {
      const rolada = await pagina.evaluate(() => window.scrollY);
      expect(cabecalho?.y, 'o cabeçalho rola com a página').toBeCloseTo(-rolada, 0);
    }
    const pe = Math.max(0, (cabecalho?.y ?? 0) + (cabecalho?.height ?? altura));
    const lugar = `${quem}, com ${caixa?.height} px de altura`;
    expect(
      caixa?.y ?? 0,
      `abaixo do cabeçalho, com lugar para o anel: ${lugar}`,
    ).toBeGreaterThanOrEqual(pe + ANEL);
    expect(caixa?.y ?? altura, `na tela: ${lugar}`).toBeLessThan(altura);
  }).toPass({ timeout: 5000 });
}

// Onde o cabeçalho termina na tela, medido em vez de escrito à mão.
async function peDoCabecalho(pagina: Page): Promise<number> {
  const caixa = await pagina.getByRole('banner').boundingBox();
  expect(caixa, 'o cabeçalho está na página').not.toBeNull();
  return (caixa?.y ?? 0) + (caixa?.height ?? 0);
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
// só então medir. Ela para com o título a 96 px do alto, ou no fim, quando não há mais página.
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
  expect(chegouAoFim ? alto >= 95 : Math.abs(alto - 96) <= 1, `o título parou em ${alto} px`).toBe(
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
      const comBotao = comJavaScript && (page.viewportSize()?.width ?? 0) < 1024;
      await expect(botaoDoMenu(page).filter({ visible: true })).toHaveCount(comBotao ? 1 : 0);

      for (const [ancora, nome] of SECOES) {
        if (comBotao) await botaoDoMenu(page).click();
        await menu(page).getByRole('link', { name: nome }).click();

        await expect(page).toHaveURL(`${site()}/pt/#${ancora}`);
        const titulo = page.getByRole('heading', { level: 2, name: nome });
        await expect(titulo).toBeFocused();
        await afirmarOndeParou(page, titulo);
        await afirmarForaDoCabecalho(page, titulo);
        if (comBotao) await expect(botaoDoMenu(page)).toHaveAttribute('aria-expanded', 'false');
      }
    });

    // Pelo teclado, a rolagem começa com o foco ainda no cabeçalho, onde a folga do html vale 0.
    // A primeira e a última seção bastam: o link é o mesmo componente nas cinco.
    test('pelo teclado (Enter), o mesmo, com o título abaixo do cabeçalho', async ({ page }) => {
      const comBotao = comJavaScript && (page.viewportSize()?.width ?? 0) < 1024;
      await page.keyboard.press('Shift');

      for (const [ancora, nome] of SECOES.filter((_, i) => i === 0 || i === SECOES.length - 1)) {
        if (comBotao) {
          await botaoDoMenu(page).focus();
          await page.keyboard.press('Enter');
        }
        await menu(page).getByRole('link', { name: nome }).focus();
        await page.keyboard.press('Enter');

        await expect(page).toHaveURL(`${site()}/pt/#${ancora}`);
        const titulo = page.getByRole('heading', { level: 2, name: nome });
        await expect(titulo).toBeFocused();
        await afirmarOndeParou(page, titulo);
        await afirmarForaDoCabecalho(page, titulo);
      }
    });

    test('"Voltar ao topo" leva a rolagem e o foco ao h1', async ({ page }) => {
      const voltar = page.getByRole('contentinfo').getByRole('link', { name: 'Voltar ao topo' });
      await voltar.scrollIntoViewIfNeeded();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);

      await voltar.click();

      const nome = page.getByRole('heading', { level: 1 });
      await expect(nome).toBeFocused();
      await afirmarForaDoCabecalho(page, nome);
      // O h1 fica perto do alto: a página para no começo, e não no meio do caminho.
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(80);
    });

    test('o cabeçalho tem 64 px', async ({ page }) => {
      expect((await page.getByRole('banner').boundingBox())?.height).toBeCloseTo(64, 0);
    });

    // A letra dobrada é a de quem a aumentou no navegador (WCAG 1.4.4).
    test('com a letra em 200%, o cabeçalho não cobre quem recebe o foco', async ({ page }) => {
      await page.setViewportSize({ width: doProjeto(ESTREITA), height: 568 });
      await aumentarALetra(page, '32px');
      // Uma tecla antes: o foco conta como de teclado, e a rolagem é direta.
      await page.keyboard.press('Shift');
      const focaveis = await page.locator(FOCAVEIS).filter({ visible: true }).all();
      expect(focaveis.length).toBeGreaterThan(10);

      for (const elemento of focaveis.reverse()) {
        await receberOFoco(page, elemento);
        await afirmarForaDoCabecalho(page, elemento, comJavaScript ? 'fixo' : 'rola com a página');
      }
    });
  });
}

// O Firefox não rola no foco quando ainda sobra uma linha do alvo à vista, e um botão de duas
// linhas ficava com a de cima sob o cabeçalho. O preventScroll faz o mesmo nos três motores.
test('quem recebe o foco pela metade, sob o cabeçalho, aparece inteiro', async ({ page }) => {
  await abrirComAIlha(page);
  await page.setViewportSize({ width: doProjeto(ESTREITA), height: 568 });
  await aumentarALetra(page, '32px');
  await letrasProntas(page);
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
      top: elemento.getBoundingClientRect().top + window.scrollY - 39,
      behavior: 'instant',
    });
    elemento.focus({ preventScroll: true });
  });

  await expect(alvo).toBeFocused();
  await afirmarForaDoCabecalho(page, alvo);
});

// O conserto de cima e a margem do "Detalhes" (Projetos.css) convivem: a ilha só rola quem está
// cortado. O preventScroll tira a rolagem do navegador, que pode levar o alvo até a folga dele.
test('quem recebe o foco e já aparece inteiro, com o anel, não puxa a página', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Baixa: com a tela inteira, a página acaba antes de o contato chegar ao cabeçalho.
  await page.setViewportSize({ width: doProjeto(DO_PROJETO), height: 400 });
  await abrirComAIlha(page);
  await letrasProntas(page);
  await page.keyboard.press('Shift');
  const pe = await peDoCabecalho(page);
  const alvos = [
    page.locator('main summary').nth(1),
    page.locator('main').getByRole('button', { name: 'Copiar e-mail' }),
  ];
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

    expect(await rolou(pe + 8), 'logo abaixo do cabeçalho').toBe(0);
    expect(await rolou(tela - altura - 8), 'no pé da tela').toBe(0);
    // Só o anel cortado já pede a rolagem, e ela o mostra inteiro.
    expect(await rolou(pe + 3), 'o anel sob o cabeçalho').toBeGreaterThan(0);
    expect(await rolou(tela - altura - 3), 'o anel fora do pé da tela').toBeGreaterThan(0);
    const { bottom } = await alvo.evaluate((elemento) => elemento.getBoundingClientRect());
    expect(bottom + 6, 'o pé do anel').toBeLessThanOrEqual(tela + 0.5);
    // Controles: cortado pelo cabeçalho ou pelo pé da tela, ele rola.
    expect(await rolou(pe - 10), 'cortado pelo cabeçalho').toBeGreaterThan(0);
    expect(await rolou(tela - altura + 10), 'cortado pelo pé da tela').toBeGreaterThan(0);
  }
});

// Quem volta de outra janela recebe o foco de novo no mesmo link. A página fica onde a pessoa a
// deixou: a rolagem só muda por ação dela (R-36).
test('voltar para a janela não puxa a página até o link que tem o foco', async ({ page }) => {
  await abrirComAIlha(page);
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
  await afirmarForaDoCabecalho(page, link);
});

test('controle: acusa um título que para embaixo do cabeçalho', async ({ page }) => {
  await abrirComAIlha(page);
  const titulo = page.getByRole('heading', { level: 2, name: 'Projetos' });
  await titulo.evaluate((alvo) => {
    alvo.style.scrollMarginTop = '0';
    alvo.scrollIntoView();
  });

  await expect(afirmarOndeParou(page, titulo)).rejects.toThrow('o título parou em');
});

test('controle: acusa quem fica sob o cabeçalho, e o cabeçalho fora do lugar', async ({ page }) => {
  await abrirComAIlha(page);
  const titulo = page.getByRole('heading', { level: 2, name: 'Projetos' });
  await titulo.evaluate((alvo) => {
    alvo.style.scrollMarginTop = '0';
    document.documentElement.style.scrollPaddingTop = '0';
    alvo.scrollIntoView({ behavior: 'instant' });
  });
  expect((await titulo.boundingBox())?.y).toBeLessThan(64);

  await Promise.all([
    expect(afirmarForaDoCabecalho(page, titulo)).rejects.toThrow(
      'abaixo do cabeçalho, com lugar para o anel',
    ),
    // O cabeçalho está fixo: quem diz que ele rola com a página também é acusado.
    expect(afirmarForaDoCabecalho(page, titulo, 'rola com a página')).rejects.toThrow(
      'o cabeçalho rola com a página',
    ),
  ]);
});

// Sem a ilha, os links das seções ocupam as linhas de que precisam: nenhum fica escondido, e
// nenhuma lista rola por dentro. Com a letra maior que 16 px, tantas linhas, paradas no alto,
// cobririam a tela: ali o cabeçalho rola com a página (Cabecalho.css).
test.describe('sem JavaScript e com a letra em 200%', () => {
  test.beforeEach(async ({ page }) => {
    await semJavaScript(page);
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    await page.goto(`${site()}/pt/`);
    await aumentarALetra(page, '32px');
    await letrasProntas(page);
  });

  test('os links das seções aparecem todos, sem lista que role', async ({ page }) => {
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

  test('o cabeçalho rola com a página', async ({ page }) => {
    const rolada = await rolarComAsLetrasProntas(page, 300);

    expect((await page.getByRole('banner').boundingBox())?.y).toBeCloseTo(-rolada, 0);
  });

  // O corte é em 16 px: um px a mais já basta.
  test('com a letra em 17 px, o cabeçalho já rola com a página', async ({ page }) => {
    await aumentarALetra(page, '17px');
    const rolada = await rolarComAsLetrasProntas(page, 300);

    expect((await page.getByRole('banner').boundingBox())?.y).toBeCloseTo(-rolada, 0);
  });

  test('controle: com a letra do navegador, o cabeçalho fica no alto', async ({ page }) => {
    await aumentarALetra(page, '16px');
    await rolarComAsLetrasProntas(page, 300);

    expect((await page.getByRole('banner').boundingBox())?.y).toBe(0);
  });

  // O min() do Cabecalho.css: com a letra menor que 16 px, o top seria positivo e empurraria o
  // cabeçalho para baixo.
  test('com a letra em 15 px, o cabeçalho fica no alto', async ({ page }) => {
    await aumentarALetra(page, '15px');
    expect(await rolarComAsLetrasProntas(page, 300)).toBeGreaterThan(0);

    expect((await page.getByRole('banner').boundingBox())?.y).toBe(0);
  });

  // A partir de 1024 px, os links ficam no cabeçalho com ou sem a ilha, e ele é fixo.
  test('em 1023 px o cabeçalho rola com a página; em 1024, fica no alto', async ({ page }) => {
    await page.setViewportSize({ width: 1023, height: 640 });
    const rolada = await rolarComAsLetrasProntas(page, 300);
    expect((await page.getByRole('banner').boundingBox())?.y).toBeCloseTo(-rolada, 0);

    await page.setViewportSize({ width: 1024, height: 640 });
    await rolarComAsLetrasProntas(page, 300);

    expect((await page.getByRole('banner').boundingBox())?.y).toBe(0);
  });
});

test.describe('enquanto a ilha não monta', () => {
  // Segura o script das ilhas até o teste mandar soltar, como numa rede lenta.
  async function abrirDevagar(pagina: Page): Promise<() => Promise<void>> {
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
    await expect(pagina.getByRole('banner')).toHaveCSS('position', 'sticky');
    return async () => {
      soltar();
      await expect(pagina.locator('nav[data-estado="fechado"]')).toHaveCount(1);
    };
  }

  // Com a letra do navegador, os links sem a ilha cabem na altura do botão que vem depois.
  test('com a letra do navegador, montar não mexe a página', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    const soltar = await abrirDevagar(page);
    // Com a letra de reserva, mais larga, os links sem a ilha ocupam uma linha a mais. O estado
    // das fontes também vale "loaded" antes de a primeira ser pedida: pede todas e espera.
    await page.evaluate(async () => {
      await Promise.all([...document.fonts].map((fonte) => fonte.load()));
    });
    await letrasProntas(page);
    const h1 = page.getByRole('heading', { level: 1 });
    const antes = (await h1.boundingBox())?.y ?? 0;
    expect(antes).toBeGreaterThan(64);

    await soltar();

    expect((await h1.boundingBox())?.y).toBeCloseTo(antes, 0);
  });

  // Com a letra maior, os links passam da altura do botão, e montar mexe a página (limite
  // registrado no PR #133). O cabeçalho, que rolava com a página, volta a ser fixo.
  test('com a letra em 200%, montada a ilha, o cabeçalho volta a ser fixo', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    const soltar = await abrirDevagar(page);
    await aumentarALetra(page, '32px');
    const rolada = await rolarComAsLetrasProntas(page, 300);
    expect((await page.getByRole('banner').boundingBox())?.y).toBeCloseTo(-rolada, 0);

    await soltar();

    await expect.poll(async () => (await page.getByRole('banner').boundingBox())?.y).toBe(0);
    expect(await page.evaluate(() => window.scrollY), 'a página continua rolada').toBeGreaterThan(
      100,
    );
  });

  test('o foco que estava num link do menu vai para o botão', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    const soltar = await abrirDevagar(page);
    await menu(page).getByRole('link', { name: 'Experiência' }).focus();

    await soltar();

    await expect(botaoDoMenu(page)).toBeFocused();
  });
});

test.describe('menu aberto, até 1023 px', () => {
  test('cobre a página, e Esc fecha e devolve o foco', async ({ page }) => {
    const viewport = doProjeto({
      celular: { width: 360, height: 640 },
      tablet: { width: 768, height: 1024 },
      desktop: { width: 1023, height: 720 },
    });
    await page.setViewportSize(viewport);
    await abrirComAIlha(page);
    const lista = menu(page).getByRole('list');
    await expect(lista).toBeHidden();
    await botaoDoMenu(page).focus();

    await page.keyboard.press('Enter');

    await expect(botaoDoMenu(page)).toHaveText('Fechar');
    const caixa = await lista.boundingBox();
    expect(caixa).toMatchObject({ x: 0, width: viewport.width });
    expect((caixa?.y ?? 0) + (caixa?.height ?? 0)).toBeCloseTo(viewport.height, 0);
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

  // Tablets de verdade, deitados acima de 1024 px e em pé abaixo: um por projeto.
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

  // O currículo só existe no menu aberto: some quando a tela alarga, como o botão (R-12).
  test('girar o tablet com o foco no currículo do menu leva o foco ao primeiro link', async ({
    page,
  }) => {
    const { deitado, emPe } = deitadoEEmPe();
    await page.setViewportSize(emPe);
    await abrirComAIlha(page);
    await botaoDoMenu(page).click();
    await menu(page).getByRole('link', { name: 'Currículo (PDF)' }).focus();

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

  test('com o menu aberto, a página de trás não rola', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    await abrirComAIlha(page);
    const rolar = async () => {
      await page.mouse.move(180, 500);
      await page.mouse.wheel(0, 400);
    };
    await botaoDoMenu(page).click();
    await rolar();
    // Dá tempo para uma rolagem que não devia acontecer.
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await botaoDoMenu(page).click();
    await rolar();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  test('numa tela baixa, a lista rola até o último link', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 300 });
    await abrirComAIlha(page);
    await botaoDoMenu(page).click();
    const ultimo = menu(page).getByRole('link', { name: 'Contato' });
    await expect(ultimo).not.toBeInViewport();

    await ultimo.focus();

    await expect(ultimo).toBeInViewport({ ratio: 1 });
  });

  test('a partir de 1024 px, os links ficam à vista e não há botão', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1024, tablet: 1440, desktop: 1280 }),
      height: 720,
    });
    await abrirComAIlha(page);

    await expect(botaoDoMenu(page)).toHaveCount(0);
    for (const [, nome] of SECOES)
      await expect(menu(page).getByRole('link', { name: nome })).toBeVisible();
  });
});

test.describe('foco', () => {
  const anelDe = (elemento: Locator) =>
    elemento.evaluate((alvo) => {
      const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(alvo);
      return [outlineStyle, outlineWidth, outlineOffset, outlineColor];
    });

  test('com o teclado, o anel tem 3 px, e a cor muda no rodapé escuro', async ({ page }) => {
    await abrirComAIlha(page);
    // Uma tecla antes: o foco que vem depois conta como de teclado (:focus-visible).
    await page.keyboard.press('Shift');
    const noClaro = page.getByRole('banner').getByRole('link', { name: 'EN English' });
    const noEscuro = page.getByRole('contentinfo').getByRole('link', { name: 'Voltar ao topo' });

    await noClaro.focus();
    expect(await anelDe(noClaro)).toEqual(['solid', '3px', '3px', 'rgb(27, 22, 19)']);

    await noEscuro.focus();
    expect(await anelDe(noEscuro)).toEqual(['solid', '3px', '3px', 'rgb(255, 154, 120)']);
  });

  test('de baixo para cima, o cabeçalho nunca cobre quem recebe o foco', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(DO_PROJETO), height: 300 });
    await abrirComAIlha(page);
    // Uma tecla antes: o foco conta como de teclado, e a rolagem é direta.
    await page.keyboard.press('Shift');
    const focaveis = await page.locator(FOCAVEIS).filter({ visible: true }).all();
    expect(focaveis.length).toBeGreaterThan(10);

    for (const elemento of focaveis.reverse()) {
      await receberOFoco(page, elemento);
      await afirmarForaDoCabecalho(page, elemento);
    }
  });
});

// O cabeçalho fixo está sempre à vista: focar algo nele, ou abrir e fechar o menu, não rola a
// página (a folga do html faria o navegador subir a página para mostrar o próprio cabeçalho).
test.describe('focar o cabeçalho não mexe na página', () => {
  const rolarAte = (pagina: Page, y: number) =>
    pagina.evaluate((alvo) => window.scrollTo({ top: alvo, behavior: 'instant' }), y);
  const posicao = (pagina: Page) => pagina.evaluate(() => window.scrollY);

  test('com o teclado, de trás para a frente e de volta', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 1024, desktop: 1280 }),
      height: 720,
    });
    await abrirComAIlha(page);
    await rolarAte(page, 500);
    await page.keyboard.press('Shift');
    const itens = await page
      .getByRole('banner')
      .locator('a, button')
      .filter({ visible: true })
      .all();
    expect(itens.length).toBeGreaterThan(1);

    for (const item of [...itens, ...itens.reverse()]) {
      await item.focus();
      await expect(item).toBeFocused();
      expect(await posicao(page), 'a página ficou onde estava').toBe(500);
    }
  });

  // Com a letra maior, sem a ilha, o cabeçalho não é fixo: esse caso está em "o link focado
  // aparece inteiro".
  test('sem JavaScript, o mesmo', async ({ page }) => {
    await semJavaScript(page);
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 640 });
    await page.goto(`${site()}/pt/`);
    expect(await rolarComAsLetrasProntas(page, 400)).toBe(400);
    await page.keyboard.press('Shift');
    const itens = await page
      .getByRole('banner')
      .locator('a, button')
      .filter({ visible: true })
      .all();
    expect(itens.length).toBeGreaterThan(1);

    for (const item of [...itens, ...itens.reverse()]) {
      await item.focus();
      expect(await posicao(page), 'a página ficou onde estava').toBe(400);
    }
  });

  // O clique é o do mouse, no lugar do botão: o click() do Playwright rolaria o botão para a
  // vista antes de clicar, e mediria a rolagem dele, e não a do site.
  for (const abrir of ['Enter', 'mouse'] as const)
    test(`abrir o menu (${abrir}) e fechar com Esc não rola`, async ({ page }) => {
      await page.setViewportSize({ width: doProjeto(ESTREITA), height: 720 });
      await abrirComAIlha(page);
      await rolarAte(page, 500);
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
      expect(await posicao(page), 'abrir não rolou').toBe(500);
      // O foco entra na lista direto, e não com Tab: no Mac, o Tab do WebKit pula os links e
      // sairia do menu, para o primeiro "Detalhes" dos projetos.
      const primeiroLink = menu(page).getByRole('link').first();
      await primeiroLink.focus();
      await expect(primeiroLink, 'o foco saiu do botão').toBeFocused();
      await page.keyboard.press('Escape');

      await expect(botaoDoMenu(page)).toBeFocused();
      expect(await posicao(page), 'a página ficou onde estava').toBe(500);
    });
});

// O link do cabeçalho que recebe o foco aparece inteiro, com lugar para o anel, indo e voltando:
// na tela, quando a página rolou e o cabeçalho não é fixo (sem a ilha e com a letra grande), e
// na lista do menu aberto, que rola por dentro numa tela baixa.
test.describe('o link focado aparece inteiro', () => {
  async function afirmarCadaUmInteiro(
    pagina: Page,
    links: Locator[],
    onde: 'tela' | 'lista',
  ): Promise<void> {
    const lista = menu(pagina).getByRole('list');
    await pagina.keyboard.press('Shift');
    for (const link of links) {
      await link.focus();
      await expect(async () => {
        const caixa =
          onde === 'lista'
            ? await lista.boundingBox()
            : { y: 0, height: pagina.viewportSize()?.height ?? 0 };
        const dele = await link.boundingBox();
        const nome = await link.textContent();
        // As medidas vão na mensagem: dizem qual borda falhou e por quanto.
        const medidas = `link de ${dele?.y} a ${(dele?.y ?? 0) + (dele?.height ?? 0)}, ${onde} de ${caixa?.y} a ${(caixa?.y ?? 0) + (caixa?.height ?? 0)}, lista rolada ${await lista.evaluate((ul) => ul.scrollTop)}, página rolada ${await pagina.evaluate(() => window.scrollY)}`;
        expect(dele?.y ?? 0, `${nome}: o alto à vista (${medidas})`).toBeGreaterThanOrEqual(
          (caixa?.y ?? 0) + ANEL - 0.5,
        );
        expect(
          (dele?.y ?? 0) + (dele?.height ?? 0),
          `${nome}: o pé à vista (${medidas})`,
        ).toBeLessThanOrEqual((caixa?.y ?? 0) + (caixa?.height ?? 0) - ANEL + 0.5);
      }).toPass({ timeout: 2000 });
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
    // Do fim da página, o cabeçalho, que ali não é fixo, está todo fora da tela.
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    expect((await page.getByRole('banner').boundingBox())?.y).toBeLessThan(-640);
    const links = await page.getByRole('banner').getByRole('link').filter({ visible: true }).all();
    expect(links.length).toBeGreaterThan(SECOES.length);

    await afirmarCadaUmInteiro(page, [...links].reverse().concat(links), 'tela');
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

    await afirmarCadaUmInteiro(page, [link], 'tela');
  });

  // Um cabeçalho que grudasse fora da tela, depois de muita rolagem, receberia o foco sem
  // aparecer: o navegador rola até onde ele está grudado, e ele continua fora. A página do
  // teste fica mais longa que a de hoje, como ficará com o conteúdo das seções.
  test('sem JavaScript, com a letra um pouco maior e uma página longa', async ({ page }) => {
    await semJavaScript(page);
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 300 });
    await page.goto(`${site()}/pt/`);
    await aumentarALetra(page, '17px');
    await letrasProntas(page);
    const rolada = await page.evaluate(() => {
      (document.querySelector('main') as HTMLElement).style.minHeight = '20000px';
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      return window.scrollY;
    });
    expect(rolada).toBeGreaterThan(19000);
    const links = await page.getByRole('banner').getByRole('link').filter({ visible: true }).all();
    expect(links.length).toBeGreaterThan(SECOES.length);

    await afirmarCadaUmInteiro(page, [...links].reverse().concat(links), 'tela');
  });

  test('com o menu aberto numa tela baixa', async ({ page }) => {
    await page.setViewportSize({ width: doProjeto(ESTREITA), height: 300 });
    await abrirComAIlha(page);
    await botaoDoMenu(page).click();
    const lista = menu(page).getByRole('list');
    // A lista rola por dentro: sem isso, o teste não mediria a rolagem dela.
    expect(await lista.evaluate((ul) => ul.scrollHeight > ul.clientHeight)).toBe(true);
    const links = await lista.getByRole('link').all();
    // As seções e o currículo.
    expect(links).toHaveLength(SECOES.length + 1);

    await afirmarCadaUmInteiro(page, links.concat([...links].reverse()), 'lista');
  });
});

// As próximas seções trazem botões, rádios, caixas de marcar e "Detalhes" (design-system.md): a
// folga do cabeçalho vale para eles também. Cada um começa atrás do cabeçalho e recebe o foco.
// Campos de texto ficam de fora: o site não tem formulário, e o WebKit, para mostrar o cursor,
// rola o campo de texto sem a folga.
// Cada um parte de dois lugares: todo embaixo do cabeçalho, e coberto por ele pela metade.
test('links, botões, rádios, caixas de marcar e resumos param abaixo do cabeçalho', async ({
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

  const pe = await peDoCabecalho(page);
  for (const elemento of novos)
    for (const partida of ['todo coberto', 'coberto pela metade'] as const) {
      // O foco sai antes: focus() em quem já tem o foco não rola a página.
      await page.getByRole('contentinfo').getByRole('link', { name: 'Voltar ao topo' }).focus();
      const alto = await elemento.evaluate(
        (alvo, [lugar, cabecalho]) => {
          const { top, height } = alvo.getBoundingClientRect();
          const noAlto = lugar === 'todo coberto' ? 20 : cabecalho - height / 2;
          window.scrollTo({ top: window.scrollY + top - noAlto, behavior: 'instant' });
          return alvo.getBoundingClientRect().top;
        },
        [partida, pe] as const,
      );
      expect(alto, `${partida}: parte de baixo do cabeçalho`).toBeLessThan(pe);

      await elemento.focus();
      await afirmarForaDoCabecalho(page, elemento);
    }
});

// Um alvo alto, que já aparece em parte, o Firefox não rola ao dar o foco: só rola quando sobra
// menos de uma linha dele abaixo da folga (64 px do html e 2rem do alvo; nsFocusManager e
// PresShell::ComputeNeedToScroll, com WhenToScroll::IfNotVisible). Ali, do alvo que recebe o
// foco sobram à vista, abaixo do cabeçalho, mais que os 2rem da folga (WCAG 2.4.11 pede que ele
// não fique todo coberto). A linha vem da letra do html: trocá-la muda onde o Firefox rola. O
// passo de 2 px passa por cada altura possível da linha. O Chromium e o WebKit mostram o alvo
// com o anel abaixo do cabeçalho.
test('de um link alto que recebe o foco, sobram à vista pelo menos 2rem', async ({
  page,
  browserName,
}) => {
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
  const pe = await peDoCabecalho(page);
  const passo = browserName === 'firefox' ? 2 : 20;

  // O alto do link, em relação à tela, antes do foco: de todo coberto a todo à vista.
  for (let partida = -160; partida <= 100; partida += passo) {
    // O foco sai antes: focus() em quem já tem o foco não rola a página.
    await page.getByRole('contentinfo').getByRole('link', { name: 'Voltar ao topo' }).focus();
    await link.evaluate((alvo, noAlto) => {
      const topo = window.scrollY + alvo.getBoundingClientRect().top - noAlto;
      window.scrollTo({ top: topo, behavior: 'instant' });
    }, partida);

    await link.focus();

    if (browserName !== 'firefox') {
      await afirmarForaDoCabecalho(page, link);
      continue;
    }
    await expect(async () => {
      const caixa = await link.boundingBox();
      const aVista = Math.min(300, (caixa?.y ?? 0) + (caixa?.height ?? 0)) - pe;
      expect(aVista, `partindo de ${partida}, o link parou em ${caixa?.y}`).toBeGreaterThanOrEqual(
        32,
      );
      expect(caixa?.y ?? 300).toBeLessThan(300);
    }).toPass({ timeout: 5000 });
  }
});

interface Alvo {
  nome: string;
  largura: number;
  altura: number;
  minimo: number;
}

// Botões e controles têm 44 × 44 px, e links, 24 × 24 (design-system.md, "Alvo de toque").
async function alvosPequenos(pagina: Page): Promise<{ medidos: number; pequenos: Alvo[] }> {
  const alvos = await pagina
    .locator('a:visible, button:visible, summary:visible')
    .evaluateAll((elementos) =>
      elementos.map((elemento): Alvo => {
        const { width, height } = elemento.getBoundingClientRect();
        const controle = elemento.matches('button, summary, .botao, footer [hreflang]');
        return {
          nome: elemento.textContent,
          largura: width,
          altura: height,
          minimo: controle ? 44 : 24,
        };
      }),
    );
  return {
    medidos: alvos.length,
    // Meio centésimo de folga, para a fração de px que cada motor arredonda de um jeito.
    pequenos: alvos.filter(
      ({ largura, altura, minimo }) => Math.min(largura, altura) < minimo - 0.005,
    ),
  };
}

test.describe('alvos de toque (WCAG 2.5.8)', () => {
  test('no início, com o menu fechado e aberto', async ({ page }) => {
    await abrirComAIlha(page);
    const fechado = await alvosPequenos(page);
    expect(fechado.pequenos).toEqual([]);
    expect(fechado.medidos).toBeGreaterThanOrEqual(8);

    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 390, desktop: 320 }),
      height: 640,
    });
    await botaoDoMenu(page).click();
    const aberto = await alvosPequenos(page);

    expect(aberto.pequenos).toEqual([]);
    // O botão, os cinco links do menu e o currículo, o outro idioma, os quatro do topo
    // (Currículo, Contato, GitHub e LinkedIn), os três "Detalhes" e os quatro links dos projetos,
    // o do prêmio, os cinco do contato (o e-mail, os dois botões e os dois perfis) e os seis do
    // rodapé.
    expect(aberto.medidos).toBe(31);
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

    expect(await alvosPequenos(page)).toEqual({ medidos: 4, pequenos: [] });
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
  const LARGURAS = [320, 360, 768, 1024, 1200, 1280, 1440, 1920];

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
    await acrescentarRegra(page, '.topo-links { list-style: none }');
    await acrescentarRegra(page, '.contato-links > li { display: flex }');

    expect(await listasSemMarcador(page)).toEqual([
      'topo-links inicio-fila',
      'contato-links inicio-fila',
    ]);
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

  expect(carregadas).toEqual([
    'Atkinson Hyperlegible Next 400',
    'Atkinson Hyperlegible Next 700',
    'Bricolage Grotesque 700',
    'Bricolage Grotesque 800',
  ]);
});

test.describe('idioma no cabeçalho', () => {
  const idiomas = (pagina: Page) => pagina.getByRole('banner').locator('[hreflang]');

  test('no celular, só o outro; a partir de 768 px, os dois, com a sigla à vista', async ({
    page,
  }) => {
    const [estreita, larga] = doProjeto({
      celular: [360, 1024],
      tablet: [767, 768],
      desktop: [320, 1280],
    } as const);
    await page.setViewportSize({ width: estreita, height: 640 });
    await abrirComAIlha(page);
    await expect(idiomas(page).filter({ visible: true })).toHaveText(['EN English']);

    await page.setViewportSize({ width: larga, height: 640 });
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
      width: doProjeto({ celular: 1024, tablet: 768, desktop: 1280 }),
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
            const { borderBottomColor, backgroundColor } = getComputedStyle(link);
            return `${borderBottomColor} ${backgroundColor}`;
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
    await expect(pagina.getByRole('button', { name: 'Copiar e-mail' })).toBeVisible();
    await pagina.emulateMedia({ forcedColors: 'active' });
    expect(await pagina.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
  }

  test('cada botão continua com contorno e texto legível', async ({ page }) => {
    await abrirNoAltoContraste(page);

    // Os dois do topo, os dois do contato e "Voltar ao topo".
    expect(
      await page.locator(':is(main, footer) .botao').filter({ visible: true }).count(),
    ).toBeGreaterThanOrEqual(5);
    expect(await semContraste(page)).toEqual([]);
  });

  test('controle: acusa o botão sem contorno e o que tem o texto da cor do fundo', async ({
    page,
  }) => {
    await abrirNoAltoContraste(page);
    // O <style> novo a CSP bloquearia. O texto e o fundo iguais valem também com as cores do sistema.
    await page.evaluate(() => {
      const folha = document.styleSheets[0];
      folha?.insertRule('.topo-contato { border-style: none !important }', folha.cssRules.length);
      folha?.insertRule(
        '.copiar-email-botao { color: Canvas !important; background: Canvas !important }',
        folha.cssRules.length,
      );
    });

    expect(await semContraste(page)).toEqual(['Contato', 'Copiar e-mail']);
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

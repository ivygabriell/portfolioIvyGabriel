// A seção de projetos no navegador (R-03), com as fixtures: a ordem, o estado e os links nos dois
// idiomas; o botão "Detalhes" com o mouse, com o teclado e sem JavaScript; nada que transborda ou
// se cobre, com os detalhes fechados e abertos e a letra em 16, 20 e 32 px; a peça API ligada ao
// trilho; o contorno das planejadas; o alto contraste e o axe em cada estado. Os alvos de toque são
// medidos em estrutura.spec.ts, e o HTML (article, h3, rótulos, listas), em Projetos.test.tsx.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;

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
  tablet: [768, 1023],
  desktop: [1024, 1280, 1920],
} as const;
const LETRAS = ['16px', '20px', '32px'] as const;
const SECAO = 'section[aria-labelledby="projetos"]';
const PROJETOS = `${SECAO} article`;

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

async function abrirDetalhes(pagina: Page, abertos: boolean): Promise<void> {
  await pagina.locator(`${PROJETOS} details`).evaluateAll((lista, valor) => {
    for (const detalhes of lista) (detalhes as HTMLDetailsElement).open = valor;
  }, abertos);
}

const projeto = (pagina: Page, titulo: string) =>
  pagina.locator('article').filter({ has: pagina.getByRole('heading', { name: titulo }) });

test.describe('cada projeto (R-03)', () => {
  // As fixtures: o destaque primeiro, depois do mais novo ao mais antigo, e o sem início no fim.
  const casos = {
    celular: {
      idioma: 'pt',
      comJavaScript: false,
      frase: 'Dois projetos que formam um sistema financeiro.',
      projetos: [
        ['Projeto fictício', 'Concluído'],
        ['Projeto com planejada', 'Em construção'],
        ['Outro projeto fictício', 'Em construção'],
        ['Projeto mínimo', 'Arquivado'],
      ],
    },
    tablet: {
      idioma: 'en',
      comJavaScript: false,
      frase: 'Two projects that form a financial system.',
      projetos: [
        ['Sample project', 'Completed'],
        ['Project with planned items', 'In progress'],
        ['Another sample project', 'In progress'],
        ['Minimal project', 'Archived'],
      ],
    },
    desktop: {
      idioma: 'pt',
      comJavaScript: true,
      frase: 'Dois projetos que formam um sistema financeiro.',
      projetos: [
        ['Projeto fictício', 'Concluído'],
        ['Projeto com planejada', 'Em construção'],
        ['Outro projeto fictício', 'Em construção'],
        ['Projeto mínimo', 'Arquivado'],
      ],
    },
  } as const;

  test('os projetos ficam à vista, na ordem do conteúdo, cada um com o estado', async ({
    page,
  }) => {
    const { idioma, comJavaScript, frase, projetos } = doProjeto<(typeof casos)[Tamanho]>(casos);
    const bloqueados = comJavaScript ? undefined : await semJavaScript(page);
    await page.goto(`${site()}/${idioma}/`, { waitUntil: 'load' });
    if (bloqueados) expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
    const secao = page.locator(SECAO);

    await expect(secao.getByText(frase, { exact: true })).toBeVisible();
    // O último h3 da seção é o da faixa dos bots (R-38).
    const faixa = idioma === 'pt' ? 'Quem constrói' : 'Who builds it';
    await expect(secao.getByRole('heading', { level: 3 })).toHaveText([
      ...projetos.map(([titulo]) => titulo),
      faixa,
    ]);
    await expect(secao.locator('.projetos-estado')).toHaveText(projetos.map(([, nome]) => nome));
    for (const estado of await secao.locator('.projetos-estado').all())
      await expect(estado).toBeVisible();
  });

  test('sem demonstração, o aviso está no lugar do link; sem repositório, só o código some', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    const [titulo, links, avisos] = doProjeto({
      celular: ['Outro projeto fictício', ['Código de Outro projeto fictício'], 1],
      tablet: ['Projeto com planejada', ['Demonstração de Projeto com planejada'], 0],
      desktop: ['Projeto mínimo', [], 1],
    } as const);
    const linha = projeto(page, titulo).last();

    await expect(linha.getByRole('link')).toHaveCount(links.length);
    for (const nome of links)
      await expect(linha.getByRole('link', { name: nome, exact: true })).toBeVisible();
    await expect(linha.getByText('Sem demonstração online').filter({ visible: true })).toHaveCount(
      avisos,
    );
  });
});

test.describe('botão "Detalhes"', () => {
  const FECHADO = 'Outro projeto fictício';

  for (const comJavaScript of [true, false])
    test(`${comJavaScript ? 'com' : 'sem'} JavaScript, o destaque começa aberto, e os outros abrem e fecham`, async ({
      page,
    }) => {
      const bloqueados = comJavaScript ? undefined : await semJavaScript(page);
      await page.goto(`${site()}/pt/`, { waitUntil: 'load' });
      if (bloqueados) expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
      const destaque = page.locator(PROJETOS).first();
      const linha = projeto(page, FECHADO);
      const botao = linha.locator('summary');
      const texto = linha.getByText('Uma decisão técnica que tomei.');

      await expect(destaque.getByText('Uma decisão técnica que tomei.')).toBeVisible();
      await expect(botao).toHaveAccessibleName(`Detalhes de ${FECHADO}`);
      await expect(texto).toBeHidden();
      // Cada projeto do motor aciona de um jeito.
      const tecla = doProjeto({ celular: undefined, tablet: 'Enter', desktop: 'Space' } as const);
      const acionar = async () => (tecla ? botao.press(tecla) : botao.click());

      await acionar();
      await expect(texto).toBeVisible();
      await acionar();
      await expect(texto).toBeHidden();
    });

  // O WebKit do Mac pula os links com Tab: o número de vezes muda, e o destino não.
  test('com Tab, o foco vai do botão de um projeto ao do próximo, e a tecla o abre', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    const [primeiro, segundo] = [0, 1].map((i) => page.locator(PROJETOS).nth(i));
    if (!primeiro || !segundo) throw new Error('faltam projetos');
    const proximo = segundo.locator('summary');
    const noProximo = () => proximo.evaluate((botao) => botao === document.activeElement);
    await primeiro.locator('summary').focus();
    for (let vezes = 0; vezes < 5 && !(await noProximo()); vezes += 1)
      await page.keyboard.press('Tab');

    await expect(proximo).toBeFocused();
    await page.keyboard.press(doProjeto({ celular: 'Enter', tablet: 'Space', desktop: 'Enter' }));
    await expect(segundo.locator('details')).toHaveAttribute('open');
  });

  // O foco que chega com o botão já à vista, perto do cabeçalho: o Firefox só rola quando sobra
  // menos de uma linha dele abaixo da folga, e o anel ficaria embaixo do cabeçalho (WCAG 2.4.11).
  // Devolve os lugares de onde o botão não saiu para baixo do cabeçalho com lugar para o anel.
  async function focosCobertos(pagina: Page): Promise<string[]> {
    return pagina
      .locator(`${PROJETOS} summary`)
      .first()
      .evaluate(async (botao: HTMLElement, anel) => {
        const pe = document.querySelector('header')?.getBoundingClientRect().bottom ?? NaN;
        const topo = () => botao.getBoundingClientRect().top;
        // O WebKit só rola até quem recebeu o foco no quadro seguinte.
        const doisQuadros = () =>
          new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto)));
        const cobertos: string[] = [];
        for (let lugar = pe - 48; lugar < pe + 32; lugar += 2) {
          botao.blur();
          window.scrollBy({ top: topo() - lugar, behavior: 'instant' });
          botao.focus();
          await doisQuadros();
          if (topo() < pe + anel) cobertos.push(`de ${lugar} px parou em ${topo()} px`);
        }
        return cobertos;
      }, ANEL);
  }

  async function abrirBaixo(pagina: Page): Promise<void> {
    await pagina.emulateMedia({ reducedMotion: 'reduce' });
    await pagina.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 1280 }),
      height: 300,
    });
    await pagina.goto(`${site()}/pt/`);
  }

  test('o botão que recebe o foco perto do cabeçalho aparece inteiro, com o anel', async ({
    page,
  }) => {
    await abrirBaixo(page);

    expect(await focosCobertos(page)).toEqual([]);
  });

  test('controle: acusa o botão que recebe o foco e fica embaixo do cabeçalho', async ({
    page,
  }) => {
    await abrirBaixo(page);
    await acrescentarRegra(page, 'html { scroll-padding-top: 0 !important }');
    await acrescentarRegra(page, '.projetos-botao { scroll-margin-top: 0 !important }');

    expect(await focosCobertos(page)).not.toEqual([]);
  });

  test('o projeto sem mais nada a dizer não tem o botão', async ({ page }) => {
    await page.goto(`${site()}/${doProjeto({ celular: 'pt', tablet: 'en', desktop: 'pt' })}/`);
    const linha = page.locator(PROJETOS).last();

    await expect(linha).toBeVisible();
    await expect(linha.locator('summary')).toHaveCount(0);
  });

  test('ao abrir, o botão não sai do lugar', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 1280 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    const botao = projeto(page, FECHADO).locator('summary');
    await botao.scrollIntoViewIfNeeded();
    const lugar = () =>
      botao.evaluate((alvo) => {
        const { left, width, height } = alvo.getBoundingClientRect();
        const article = alvo.closest('article')?.getBoundingClientRect();
        return {
          left,
          width,
          height,
          alto: alvo.getBoundingClientRect().top - (article?.top ?? 0),
        };
      });
    const antes = await lugar();
    await botao.click();
    await expect(projeto(page, FECHADO).locator('details')).toHaveAttribute('open');

    expect(await lugar()).toEqual(antes);
  });
});

type Caixa = { nome: string; x: number; y: number; largura: number; altura: number };

// As caixas do que se vê na seção, uma por texto ou controle, com o anel de foco em quem o recebe.
async function caixasDaSecao(pagina: Page, folgaDoAnel = ANEL): Promise<Caixa[]> {
  return pagina
    .locator(
      `${SECAO} :is(h2, h3, li, dt, dd, summary, a, .inicio-frase, .projetos-estado, .projetos-linha, .projetos-rotulo-da-linha, .projetos-planejada, .projetos-ia, .projetos-sem-demonstracao), ${SECAO} svg[role="img"]`,
    )
    .evaluateAll(
      (elementos, anel) =>
        elementos
          .filter((elemento) => elemento.checkVisibility())
          .map((elemento) => {
            const { x, y, width, height } = elemento.getBoundingClientRect();
            const folga = elemento.matches('summary, a, h2') ? anel : 0;
            return {
              nome: elemento instanceof SVGElement ? 'peça' : (elemento.textContent ?? ''),
              x: x - folga,
              y: y - folga,
              largura: width + 2 * folga,
              altura: height + 2 * folga,
            };
          }),
      folgaDoAnel,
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
      .map((outra) => `${uma.nome} × ${outra.nome}`),
  );
}

// Os textos cujas letras passam da própria caixa, ou cuja caixa passa da linha do projeto, e o
// projeto que cresce por dentro.
async function transbordam(pagina: Page): Promise<string[]> {
  return pagina.locator(PROJETOS).evaluateAll((projetos) => {
    // O fim do nome do botão e dos links, só para quem ouve, fica fora da conta.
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
      return [...linha.querySelectorAll('h3, p, li, dt, dd, summary, a, .projetos-planejada')]
        .filter((texto) => texto.checkVisibility())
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

test.describe('desenho das linhas', () => {
  for (const abertos of [false, true])
    test(`com os detalhes ${abertos ? 'abertos' : 'fechados'}, nada transborda nem se cobre, com a letra em 16, 20 e 32 px`, async ({
      page,
    }) => {
      await page.goto(`${site()}/pt/`);
      await abrirDetalhes(page, abertos);
      for (const raiz of LETRAS) {
        await mudarALetra(page, raiz);
        for (const width of doProjeto<readonly number[]>(LARGURAS)) {
          await page.setViewportSize({ width, height: 720 });
          const caixas = await caixasDaSecao(page);

          expect(caixas.length, 'há o que conferir').toBeGreaterThan(20);
          expect(cruzamentos(caixas), `${width} px, letra ${raiz}`).toEqual([]);
          expect(await transbordam(page), `${width} px, letra ${raiz}`).toEqual([]);
        }
      }
    });

  test('uma palavra longa quebra dentro do projeto', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 320, tablet: 768, desktop: 1024 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await abrirDetalhes(page, true);
    const textos = page.locator(`${PROJETOS} :is(h3, .projetos-linha, li, dd, .projetos-ia span)`);
    await expect(page.locator(`${PROJETOS} .projetos-ia span`).first()).toBeVisible();
    await textos.evaluateAll((lista) => {
      for (const texto of lista)
        texto.textContent = 'Infraestruturacomocodigoeobservabilidade'.repeat(3);
    });

    expect(await transbordam(page)).toEqual([]);
    expect(cruzamentos(await caixasDaSecao(page))).toEqual([]);
  });

  test('controle: acusa o texto que passa da linha do projeto', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1024, tablet: 360, desktop: 768 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '.projetos-titulo { white-space: nowrap; font-size: 9rem !important }',
    );

    expect(await transbordam(page)).toContain('Projeto fictício');
  });

  test('controle: acusa o link embaixo do botão', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 1023, desktop: 768 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.projetos-links { margin-top: 0 !important }');

    expect(cruzamentos(await caixasDaSecao(page))).toContain(
      'Detalhes de Outro projeto fictício × Código de Outro projeto fictício',
    );
  });

  test('controle: acusa o link em que só o anel do foco encosta no do botão', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 1023, desktop: 768 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '.projetos-links { margin-top: calc(var(--projetos-botao) + 4px) !important }',
    );
    const par = 'Detalhes de Outro projeto fictício × Código de Outro projeto fictício';

    expect(cruzamentos(await caixasDaSecao(page, 0))).not.toContain(par);
    expect(cruzamentos(await caixasDaSecao(page))).toContain(par);
  });

  // Como nas telas: a partir de 768 px, o botão na coluna da direita, na altura do título; no
  // celular, embaixo do texto. Os links ficam embaixo do botão ou, no celular, ao lado dele.
  test('o botão e os links ficam no lugar da tela de cada largura', async ({ page }) => {
    const [width, noCelular] = doProjeto({
      celular: [360, true],
      tablet: [768, false],
      desktop: [1280, false],
    } as const);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${site()}/pt/`);
    const linha = projeto(page, 'Outro projeto fictício');
    const caixa = async (seletor: string) => {
      const lida = await linha.locator(seletor).boundingBox();
      if (!lida) throw new Error(`sem caixa: ${seletor}`);
      return { ...lida, direita: lida.x + lida.width, base: lida.y + lida.height };
    };
    const [titulo, texto, botao, links] = await Promise.all(
      ['h3', '.projetos-tecnologias', 'summary', '.projetos-links'].map(caixa),
    );
    if (!titulo || !texto || !botao || !links) throw new Error('faltou uma caixa');

    if (noCelular) {
      expect(botao.x).toBeCloseTo(titulo.x, 0);
      expect(botao.y).toBeGreaterThan(texto.base);
      expect(links.x).toBeGreaterThan(botao.direita);
    } else {
      expect(botao.direita).toBeCloseTo(width - titulo.x, 0);
      expect(botao.y).toBeLessThan(titulo.base);
      expect(botao.x).toBeGreaterThan(texto.x);
      expect(links.y).toBeGreaterThan(botao.base);
    }
  });
});

// Do meio da porta da peça ao trilho: onde a linha de sinal começa e termina.
async function ligacaoDaPeca(pagina: Page) {
  return pagina.locator('.projetos-peca').evaluate((peca) => {
    const caixa = peca.getBoundingClientRect();
    const linha = getComputedStyle(peca, '::after');
    const trilho = document.querySelector('main [data-trilho]')?.getBoundingClientRect();
    return {
      visivel: linha.content !== 'none' && parseFloat(linha.height) > 0,
      sobraAteOTrilho: (trilho?.right ?? NaN) - (caixa.right + parseFloat(linha.width)),
      tracoDoTrilho: parseFloat(getComputedStyle(peca).getPropertyValue('--traco-forte')),
    };
  });
}

test.describe('peça API (R-36)', () => {
  test('aparece ligada, com o nome do idioma, e a linha chega ao trilho', async ({ page }) => {
    const [caminho, nome] = doProjeto({
      celular: ['/pt/', 'API em Java com Spring Boot: recebe e valida o pagamento'],
      tablet: ['/en/', 'API in Java with Spring Boot: receives and validates the payment'],
      desktop: ['/pt/', 'API em Java com Spring Boot: recebe e valida o pagamento'],
    } as const);
    await page.goto(`${site()}${caminho}`);

    await expect(page.getByRole('img', { name: nome })).toBeVisible();
    await expect(page.getByRole('img', { name: nome })).toHaveAttribute('data-estado', 'ligada');
    const { visivel, sobraAteOTrilho, tracoDoTrilho } = await ligacaoDaPeca(page);
    expect(visivel).toBe(true);
    // A linha entra no traço do trilho, sem buraco e sem passar dele.
    expect(sobraAteOTrilho).toBeGreaterThanOrEqual(-0.5);
    expect(sobraAteOTrilho).toBeLessThanOrEqual(tracoDoTrilho + 0.5);
  });

  test('controle: acusa a linha que não chega ao trilho', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.projetos-peca::after { width: 4px }');
    const { sobraAteOTrilho, tracoDoTrilho } = await ligacaoDaPeca(page);

    expect(sobraAteOTrilho).toBeGreaterThan(tracoDoTrilho + 0.5);
  });

  test('controle: acusa a peça em cima do título', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.inicio-secao { position: relative }');
    await acrescentarRegra(page, '.projetos-peca { position: absolute; top: 64px; left: 0 }');

    expect(cruzamentos(await caixasDaSecao(page))).toContain('Projetos × peça');
  });
});

// No alto contraste, os que perdem o contorno, saem das cores do sistema ou ficam com o texto da
// cor do fundo.
async function semContrasteForcado(pagina: Page): Promise<string[]> {
  return pagina
    .locator(
      `${PROJETOS} :is(.projetos-tecnologia, .projetos-estado, .projetos-planejada, .projetos-botao)`,
    )
    .evaluateAll((elementos) =>
      elementos
        .filter((elemento) => {
          const estilo = getComputedStyle(elemento);
          const transparente = estilo.backgroundColor === 'rgba(0, 0, 0, 0)';
          const fundo = transparente
            ? getComputedStyle(document.body).backgroundColor
            : estilo.backgroundColor;
          return (
            estilo.forcedColorAdjust === 'none' ||
            estilo.color === fundo ||
            !['solid', 'dashed'].includes(estilo.borderTopStyle)
          );
        })
        .map((elemento) => elemento.textContent ?? '?'),
    );
}

// Os desenhos da seção que não ficam com o traço da cor do texto do sistema.
async function desenhosForaDoContraste(pagina: Page): Promise<string[]> {
  return pagina
    .locator(`${SECAO} :is(.projetos-icone, svg[role="img"])`)
    .evaluateAll((desenhos) => {
      const amostra = document.createElement('i');
      amostra.style.color = 'CanvasText';
      document.body.append(amostra);
      const doTexto = getComputedStyle(amostra).color;
      amostra.remove();
      return desenhos
        .filter((desenho) => getComputedStyle(desenho).stroke !== doTexto)
        .map((desenho) => desenho.getAttribute('class') ?? '?');
    });
}

// O traço do contorno de cada tecnologia da lista com esse nome.
const contornos = (pagina: Page, lista: string) =>
  pagina
    .locator(`${SECAO} ul[aria-label="${lista}"] > li`)
    .evaluateAll((itens) => itens.map((item) => getComputedStyle(item).borderTopStyle));

test.describe('tecnologias (decisão 8 da prévia)', () => {
  test('as usadas têm o contorno contínuo, e as planejadas, tracejado', async ({ page }) => {
    const [caminho, usadas, planejadas] = doProjeto({
      celular: ['/pt/', 'Tecnologias', 'Tecnologias planejadas'],
      tablet: ['/en/', 'Technologies', 'Planned technologies'],
      desktop: ['/pt/', 'Tecnologias', 'Tecnologias planejadas'],
    } as const);
    await page.goto(`${site()}${caminho}`);

    expect(await contornos(page, planejadas)).toEqual(['dashed', 'dashed']);
    const dasUsadas = await contornos(page, usadas);
    expect(dasUsadas.length, 'há usadas').toBeGreaterThan(2);
    expect(new Set(dasUsadas)).toEqual(new Set(['solid']));
  });

  test('controle: acusa a planejada com o contorno da usada', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.projetos-tecnologia { border-style: solid !important }');

    expect(await contornos(page, 'Tecnologias planejadas')).toEqual(['solid', 'solid']);
  });
});

test.describe('acessibilidade da seção', () => {
  test('no alto contraste, os chips, o estado e o botão continuam à vista', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(`${site()}/pt/`);

    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    await expect(page.locator('.projetos-tecnologia').first()).toBeVisible();
    expect(await semContrasteForcado(page)).toEqual([]);
    expect(await desenhosForaDoContraste(page)).toEqual([]);
  });

  test('controle: fora do alto contraste, acusa os ícones e a peça', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    const acusados = await desenhosForaDoContraste(page);

    expect(acusados).toContain('api');
    expect(acusados).toContain('projetos-icone');
  });

  // O WebKit não tem forced-color-adjust: ali, quem sai das cores do sistema aparece como texto da
  // cor do fundo.
  test('controle: acusa o chip sem contorno, e o texto que se perde no fundo', async ({ page }) => {
    const noWebKit = test.info().project.name.startsWith('webkit');
    const [regra, acusado] = doProjeto({
      celular: ['.projetos-tecnologia-planejada { border-style: none }', 'Docker'],
      tablet: ['.projetos-estado { color: var(--superficie-pagina) }', 'Concluído'],
      desktop: noWebKit
        ? ['.projetos-planejada { color: var(--superficie-pagina) }', 'planejada']
        : ['.projetos-planejada { forced-color-adjust: none }', 'planejada'],
    } as const);
    await page.goto(`${site()}/pt/`);
    expect(await semContrasteForcado(page)).toEqual([]);
    await acrescentarRegra(page, regra);

    expect(await semContrasteForcado(page)).toContain(acusado);
  });

  const analisar = (pagina: Page) =>
    new AxeBuilder({ page: pagina }).include(SECAO).withTags(TAGS_DO_AXE).analyze();

  // Os três estados, com e sem demonstração, com e sem repositório, a planejada e o mínimo estão
  // todos nas fixtures: o teste afirma cada um na tela antes do axe.
  for (const abertos of [false, true])
    test(`com os detalhes ${abertos ? 'todos abertos' : 'todos fechados'}, o axe não acusa nada`, async ({
      page,
    }) => {
      const [idioma, estados, aviso, planejada] = doProjeto({
        celular: [
          'pt',
          ['Concluído', 'Em construção', 'Arquivado'],
          'Sem demonstração online',
          'planejada',
        ],
        tablet: ['en', ['Completed', 'In progress', 'Archived'], 'No live demo', 'planned'],
        desktop: [
          'pt',
          ['Concluído', 'Em construção', 'Arquivado'],
          'Sem demonstração online',
          'planejada',
        ],
      } as const);
      await page.goto(`${site()}/${idioma}/`);
      await abrirDetalhes(page, abertos);
      const secao = page.locator(SECAO);
      for (const estado of estados)
        await expect(secao.getByText(estado, { exact: true }).first()).toBeVisible();
      await expect(secao.getByText(aviso, { exact: true })).toHaveCount(2);
      await expect(secao.getByText(planejada, { exact: true })).toBeVisible();
      await expect(secao.locator('.projetos-conteudo').filter({ visible: true })).toHaveCount(
        abertos ? 3 : 0,
      );

      expect((await analisar(page)).violations).toEqual([]);
    });

  test('controle: o axe acusa um texto com pouco contraste', async ({ page }) => {
    const classe = doProjeto({
      celular: '.projetos-sem-demonstracao',
      tablet: '.projetos-planejada',
      desktop: '.projetos-rotulo',
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, `${classe} { color: var(--borda-linha) }`);

    expect((await analisar(page)).violations.map(({ id }) => id)).toEqual(['color-contrast']);
  });
});

// A seção de habilidades no navegador (R-11, 2A), com as fixtures: as categorias, os itens e a
// contagem nos dois idiomas, com e sem JavaScript; a grade sem buraco em cada largura, com a letra
// em 16, 20 e 32 px; as peças CI e Contêiner sem cobrir texto; o alto contraste e o axe no estado
// da seção. O HTML (section, h3, ul, enfeite fora do leitor de tela) é conferido em
// src/secoes/habilidades/Habilidades.test.tsx, e a regra da grade, em bancada.test.ts.
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { TAGS_DO_AXE } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;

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

// Os scripts do site chegam vazios, como em tests/tela/estrutura.spec.ts. A lista guarda os
// que chegaram vazios, para o teste provar que houve o que bloquear.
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

const secao = (pagina: Page, nome: string) => pagina.getByRole('region', { name: nome });

// As fixtures: as categorias da tela 2A, menos "Em breve", que não tem itens.
const CATEGORIAS = {
  pt: [
    ['Linguagens', '5 itens'],
    ['Engenharia de Software', '3 itens'],
    ['Banco de Dados', '2 itens'],
    ['Frameworks', '2 itens'],
    ['Ferramentas e DevOps', '4 itens'],
    ['Metodologias Ágeis', '1 item'],
    ['IA Aplicada', '8 itens'],
    ['Idiomas', '2 itens'],
  ],
  en: [
    ['Programming languages', '5 items'],
    ['Software engineering', '3 items'],
    ['Databases', '2 items'],
    ['Frameworks', '2 items'],
    ['Tools and DevOps', '4 items'],
    ['Agile methods', '1 item'],
    ['Applied AI', '8 items'],
    ['Spoken languages', '2 items'],
  ],
} as const;

test.describe('categorias e itens (R-11)', () => {
  const casos = {
    celular: { caminho: '/pt/', idioma: 'pt', nome: 'Habilidades', comJavaScript: false },
    tablet: { caminho: '/en/', idioma: 'en', nome: 'Skills', comJavaScript: false },
    desktop: { caminho: '/en/', idioma: 'en', nome: 'Skills', comJavaScript: true },
  } as const;

  test('as categorias, a contagem e todos os itens ficam à vista, na ordem do conteúdo', async ({
    page,
  }) => {
    const { caminho, idioma, nome, comJavaScript } = doProjeto<(typeof casos)[Tamanho]>(casos);
    const bloqueados = comJavaScript ? undefined : await semJavaScript(page);
    await page.goto(`${site()}${caminho}`, { waitUntil: 'load' });
    // Sem JavaScript, a página pediu scripts, e todos chegaram vazios.
    if (bloqueados) expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
    const habilidades = secao(page, nome);
    const modulos = habilidades.locator('section');

    await expect(habilidades.getByRole('heading', { level: 3 })).toHaveText(
      CATEGORIAS[idioma].map(([categoria]) => categoria),
    );
    await expect(modulos.locator('[data-contagem]')).toHaveText(
      CATEGORIAS[idioma].map(([, contagem]) => contagem),
    );
    await expect(modulos.getByRole('listitem')).toHaveCount(27);
    for (const item of await modulos.getByRole('listitem').all()) await expect(item).toBeVisible();
    await expect(habilidades.getByText(/Em breve|Coming soon/)).toHaveCount(0);
  });

  test('a rede mostra a marca curta abaixo de 768 px e a longa acima', async ({ page }) => {
    const [width, marca] = doProjeto({
      celular: [360, 'em rede'],
      tablet: [768, 'ligados em rede'],
      desktop: [1280, 'ligados em rede'],
    } as const);
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}/pt/`);
    const contagem = page.locator('[data-rede] .habilidades-contagem');

    await expect(contagem).toHaveText(new RegExp(`^8 itens · ${marca}$`, 'i'), {
      useInnerText: true,
    });
  });

  // O ponto é enfeite, fora do leitor de tela: o espaço que separa a contagem da marca não
  // pode sair junto com ele.
  test('o leitor de tela recebe a contagem e a marca da rede separadas', async ({ page }) => {
    const [idioma, width, texto] = doProjeto({
      celular: ['pt', 360, '8 itens em rede'],
      tablet: ['en', 768, '8 items linked in a network'],
      desktop: ['pt', 1280, '8 itens ligados em rede'],
    } as const);
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}/${idioma}/`);

    await expect(page.locator('[data-rede] .habilidades-contagem')).toMatchAriaSnapshot(
      `- paragraph: ${texto}`,
    );
  });
});

// Cada célula da grade, no meio, cai dentro de algum módulo: a grade não tem buraco.
async function celulasVazias(pagina: Page): Promise<string[]> {
  return pagina.locator('.habilidades-bancada').evaluate((bancada) => {
    const estilo = getComputedStyle(bancada);
    const medidas = (valor: string) => valor.split(' ').map(parseFloat);
    const caixa = bancada.getBoundingClientRect();
    const vaoX = parseFloat(estilo.columnGap) || 0;
    const vaoY = parseFloat(estilo.rowGap) || 0;
    const centros = (tamanhos: number[], inicio: number, vao: number) => {
      let posicao = inicio;
      return tamanhos.map((tamanho) => {
        const centro = posicao + tamanho / 2;
        posicao += tamanho + vao;
        return centro;
      });
    };
    const xs = centros(medidas(estilo.gridTemplateColumns), caixa.left, vaoX);
    const ys = centros(medidas(estilo.gridTemplateRows), caixa.top, vaoY);
    const modulos = [...bancada.children].map((modulo) => modulo.getBoundingClientRect());
    return ys.flatMap((y, linha) =>
      xs
        .filter(
          (x) => !modulos.some((m) => m.left <= x && x <= m.right && m.top <= y && y <= m.bottom),
        )
        .map((x) => `linha ${linha + 1}, x ${Math.round(x)}`),
    );
  });
}

// Outros arranjos da bancada, com o lugar de cada módulo como o build o calcula: se a rede é o
// módulo, data-duas e data-tres. Uma cópia deles, em src/secoes/habilidades/bancada.test.ts,
// confere que são o que o montarBancada devolve. Cobrem o que as fixtures não mostram: a rede
// em primeiro (que só o preenchimento denso põe ao lado do vizinho), em último, sozinha na
// largura toda, o vizinho que se estica pelas duas linhas dela e o último módulo que fecha a
// linha.
const ARRANJOS: Readonly<Record<string, readonly (readonly [boolean, string, string])[]>> = {
  'rede em primeiro': [
    [true, 'largura-2 desce-ultima', 'largura-2 altura-2 coluna-2'],
    [false, 'largura-1 liga desce-primeira', 'largura-1 altura-2 liga desce-primeira'],
    [false, 'largura-1', 'largura-1 liga'],
    [false, 'largura-1 liga', 'largura-1 liga'],
    [false, 'largura-1', 'largura-1'],
  ],
  'rede em último': [
    [false, 'largura-1 liga', 'largura-1 liga'],
    [false, 'largura-1 desce-ultima', 'largura-1 liga'],
    [false, 'largura-1 liga desce-primeira', 'largura-1 desce-ultima'],
    [false, 'largura-1', 'largura-1 altura-2 liga'],
    [true, 'largura-2', 'largura-2 altura-2 coluna-2'],
  ],
  'rede sozinha': [[true, 'largura-2', 'largura-3']],
  'um módulo antes da rede': [
    [false, 'largura-2 desce-ultima', 'largura-1 altura-2 liga'],
    [true, 'largura-2', 'largura-2 altura-2 coluna-2'],
  ],
  'rede no meio de quatro': [
    [false, 'largura-1 liga', 'largura-3 desce-ultima'],
    [false, 'largura-1 desce-ultima', 'largura-1 liga desce-primeira'],
    [true, 'largura-2 desce-primeira', 'largura-2 altura-2 coluna-2'],
    [false, 'largura-2', 'largura-1 liga'],
  ],
  'sem rede, quatro módulos': [
    [false, 'largura-1 liga', 'largura-1 liga'],
    [false, 'largura-1 desce-ultima', 'largura-1 liga'],
    [false, 'largura-1 liga', 'largura-1 desce-ultima'],
    [false, 'largura-1', 'largura-3'],
  ],
};

// Monta na página outra bancada com os módulos das fixtures, no arranjo dado.
async function outraBancada(
  pagina: Page,
  arranjo: readonly (readonly [boolean, string, string])[],
): Promise<void> {
  await pagina.locator('.habilidades-bancada').evaluate((bancada, lugares) => {
    const modulos = [...bancada.querySelectorAll<HTMLElement>(':scope > .habilidades-modulo')];
    const rede = modulos.find((modulo) => modulo.hasAttribute('data-rede'));
    const comuns = modulos.filter((modulo) => modulo !== rede);
    if (!rede) throw new Error('as fixtures não têm a rede');
    for (const modulo of modulos) modulo.remove();
    for (const [ehRede, duas, tres] of lugares) {
      const modulo = ehRede ? rede : comuns.shift();
      if (!modulo) throw new Error('as fixtures não têm módulos que bastem');
      modulo.dataset.duas = duas;
      modulo.dataset.tres = tres;
      bancada.append(modulo);
    }
  }, arranjo);
}

// Os textos cujas letras passam da própria caixa, ou cuja caixa passa da do módulo: um nome ou
// um item que transborda sem passar da largura da página. As ligações, pseudo-elementos, saem do
// módulo de propósito e não contam.
async function modulosQueTransbordam(pagina: Page): Promise<string[]> {
  return pagina.locator('.habilidades-modulo').evaluateAll((modulos) =>
    modulos.flatMap((modulo) => {
      const caixa = modulo.getBoundingClientRect();
      return [...modulo.querySelectorAll('h3, p, li')]
        .filter((texto) => {
          // A caixa das letras, sem os pseudo-elementos (o Range não os conta).
          const trecho = document.createRange();
          trecho.selectNodeContents(texto);
          const letras = trecho.getBoundingClientRect();
          const dele = texto.getBoundingClientRect();
          return (
            letras.right > dele.right + 0.5 ||
            dele.left < caixa.left - 0.5 ||
            dele.right > caixa.right + 0.5
          );
        })
        .map((texto) => texto.textContent ?? '?');
    }),
  );
}

// Em três colunas, a rede fica nas colunas 2 e 3, à direita dos vizinhos: devolve se ela começa
// na coluna 1 sem estar sozinha na largura toda.
async function redeNaColuna1(pagina: Page): Promise<boolean> {
  return pagina.locator('.habilidades-bancada').evaluate((bancada) => {
    const rede = bancada.querySelector('[data-rede]')?.getBoundingClientRect();
    const caixa = bancada.getBoundingClientRect();
    if (!rede) return false;
    const sozinha = Math.abs(rede.width - caixa.width) < 1;
    return !sozinha && Math.abs(rede.left - caixa.left) < 1;
  });
}

const caixaDe = (pagina: Page, seletor: string) =>
  pagina.locator(seletor).evaluate((elemento) => elemento.getBoundingClientRect().toJSON());

test.describe('grade da bancada (2A)', () => {
  test('a grade não tem buraco em nenhuma largura, com a letra em 16, 20 e 32 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });

        expect(await celulasVazias(page), `${width} px, letra ${raiz}`).toEqual([]);
        expect(await modulosQueTransbordam(page), `${width} px, letra ${raiz}`).toEqual([]);
      }
    }
  });

  test('a grade não tem buraco com a rede em outros lugares e com menos módulos', async ({
    page,
  }) => {
    const width = doProjeto({ celular: 1024, tablet: 900, desktop: 1920 });
    await page.setViewportSize({ width, height: 900 });
    for (const [nome, arranjo] of Object.entries(ARRANJOS)) {
      await page.goto(`${site()}/pt/`);
      await outraBancada(page, arranjo);

      expect(await celulasVazias(page), nome).toEqual([]);
      expect(await redeNaColuna1(page), `${nome}: a rede à direita dos vizinhos`).toBe(false);
    }
  });

  test('uma palavra longa quebra dentro do item, sem passar do módulo', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 320, tablet: 768, desktop: 1024 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await page
      .locator('.habilidades-modulo:not([data-rede]) .habilidades-itens')
      .first()
      .evaluate((lista) => {
        const item = document.createElement('li');
        item.className = 'habilidades-item';
        item.textContent = 'Infraestruturacomocodigoeobservabilidadedistribuida';
        lista.append(item);
      });

    expect(await modulosQueTransbordam(page)).toEqual([]);
  });

  test('controle: acusa o texto que passa da caixa do módulo', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 360, desktop: 768 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.habilidades-cabeca h3 { white-space: nowrap; font-size: 5rem }');

    expect(await modulosQueTransbordam(page)).not.toEqual([]);
  });

  test('controle: acusa a rede que vai para a coluna 1', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1920, tablet: 1024, desktop: 1280 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await outraBancada(page, ARRANJOS['rede em primeiro'] ?? []);
    await acrescentarRegra(
      page,
      ".habilidades-modulo[data-tres~='coluna-2'] { grid-column: span 2 !important }",
    );

    expect(await redeNaColuna1(page)).toBe(true);
  });

  test('controle: com a rede em primeiro, acusa o buraco da grade sem o preenchimento denso', async ({
    page,
  }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1920, tablet: 1024, desktop: 1280 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await outraBancada(page, ARRANJOS['rede em primeiro'] ?? []);
    await acrescentarRegra(page, '.habilidades-bancada { grid-auto-flow: row }');

    expect(await celulasVazias(page)).not.toEqual([]);
  });

  test('a rede fica na largura toda em duas colunas, e nas colunas 2 e 3, ao lado dos vizinhos, em três', async ({
    page,
  }) => {
    const [width, colunas] = doProjeto({
      celular: [1023, 2],
      tablet: [768, 2],
      desktop: [1280, 3],
    } as const);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${site()}/pt/`);
    const bancada = await caixaDe(page, '.habilidades-bancada');
    const rede = await caixaDe(page, '.habilidades-modulo[data-rede]');
    const antes = await caixaDe(page, '.habilidades-modulo:has(+ [data-rede])');
    const depois = await caixaDe(page, '.habilidades-modulo[data-rede] + .habilidades-modulo');

    if (colunas === 2) {
      expect(rede.width).toBeCloseTo(bancada.width, 0);
      expect(depois.width, 'Idiomas, sozinho na linha').toBeCloseTo(bancada.width, 0);
    } else {
      // A menos de meio pixel: o Firefox arredonda as caixas da grade em frações de pixel.
      expect(antes.left).toBeCloseTo(bancada.left, 0);
      expect(depois.left).toBeCloseTo(bancada.left, 0);
      expect(rede.left).toBeGreaterThan(antes.right);
      expect(rede.right).toBeCloseTo(bancada.right, 0);
      expect(rede.top).toBeCloseTo(antes.top, 0);
      expect(rede.bottom).toBeCloseTo(depois.bottom, 0);
    }
  });

  test('o número de colunas é o da largura: uma, duas e três', async ({ page }) => {
    const [width, colunas] = doProjeto({
      celular: [767, 1],
      tablet: [1023, 2],
      desktop: [1024, 3],
    } as const);
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}/pt/`);
    const lidas = await page
      .locator('.habilidades-bancada')
      .evaluate((bancada) => getComputedStyle(bancada).gridTemplateColumns.split(' ').length);

    expect(lidas).toBe(colunas);
  });

  test('controle: acusa o buraco de um módulo fora do lugar', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1024, tablet: 768, desktop: 1920 }),
      height: 720,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.habilidades-bancada { grid-auto-flow: row }');
    await acrescentarRegra(page, '.habilidades-modulo:first-child { grid-column-start: 2 }');

    expect(await celulasVazias(page)).not.toEqual([]);
  });
});

// As ligações horizontais cujas portas de chegada o módulo vizinho cobre: no meio da metade da
// porta que fica sobre a borda dele, o elemento de cima tem de ser o módulo de onde ela sai
// (o dono do ::before), e não o vizinho.
async function portasCobertas(pagina: Page): Promise<string[]> {
  return pagina.locator('.habilidades-modulo').evaluateAll((modulos) =>
    modulos.flatMap((origem) => {
      const porta = getComputedStyle(origem, '::before');
      if (porta.content === 'none' || origem.hasAttribute('data-rede')) return [];
      // O elementFromPoint só vê o que está na janela: o módulo vai ao meio dela antes.
      const antes = origem.getBoundingClientRect();
      window.scrollBy({ top: antes.top - window.innerHeight / 2, behavior: 'instant' });
      const caixa = origem.getBoundingClientRect();
      const tamanho = parseFloat(porta.height);
      // A porta da direita: o fim do ::before, menos um quarto dela, já dentro do vizinho.
      const x = caixa.left + parseFloat(porta.left) + parseFloat(porta.width) - tamanho / 4;
      const y = caixa.top + parseFloat(porta.top) + tamanho / 2;
      const emCima = document.elementFromPoint(x, y)?.closest('.habilidades-modulo');
      return emCima === origem ? [] : [origem.querySelector('h3')?.textContent ?? '?'];
    }),
  );
}

// A porta da primeira ligação horizontal, rolada até a altura do cabeçalho fixo: devolve se o
// cabeçalho fica por cima dela, como fica por cima do resto da página.
async function cabecalhoSobreAPorta(pagina: Page): Promise<boolean> {
  return pagina.locator('.habilidades-modulo:not([data-rede])').evaluateAll((modulos) => {
    const origem = modulos.find(
      (modulo) => getComputedStyle(modulo, '::before').content !== 'none',
    );
    const cabecalho = document.querySelector('.cabecalho')?.getBoundingClientRect();
    if (!origem || !cabecalho) throw new Error('sem ligação ou sem cabeçalho');
    const porta = getComputedStyle(origem, '::before');
    const tamanho = parseFloat(porta.height);
    const meioDoCabecalho = cabecalho.top + cabecalho.height / 2;
    // A posição do ::before conta da borda de dentro do módulo, nos dois eixos.
    const caixa = origem.getBoundingClientRect();
    const y = caixa.top + origem.clientTop + parseFloat(porta.top) + tamanho / 2;
    window.scrollBy({ top: y - meioDoCabecalho, behavior: 'instant' });
    const depois = origem.getBoundingClientRect();
    const x = depois.left + origem.clientLeft + parseFloat(porta.left) + tamanho / 2;
    return document.elementFromPoint(x, meioDoCabecalho)?.closest('.cabecalho') !== null;
  });
}

test.describe('ligações da bancada (2A)', () => {
  test('as duas portas de cada ligação horizontal ficam inteiras, por cima dos módulos', async ({
    page,
  }) => {
    const width = doProjeto({ celular: 900, tablet: 1280, desktop: 1920 });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${site()}/pt/`);
    const ligacoes = await page
      .locator('.habilidades-modulo')
      .evaluateAll(
        (modulos) =>
          modulos.filter(
            (modulo) =>
              !modulo.hasAttribute('data-rede') &&
              getComputedStyle(modulo, '::before').content !== 'none',
          ).length,
      );

    expect(ligacoes, 'há ligações para conferir').toBeGreaterThan(2);
    expect(await portasCobertas(page)).toEqual([]);
  });

  test('o cabeçalho fixo passa por cima das portas, ao rolar a página', async ({ page }) => {
    const width = doProjeto({ celular: 768, tablet: 1023, desktop: 1280 });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${site()}/pt/`);

    expect(await cabecalhoSobreAPorta(page)).toBe(true);
  });

  test('controle: acusa a porta por cima do cabeçalho', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 768, desktop: 1023 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.habilidades-bancada { isolation: auto }');

    expect(await cabecalhoSobreAPorta(page)).toBe(false);
  });

  test('controle: acusa a porta que o vizinho cobre', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.habilidades-modulo::before { z-index: auto }');

    expect(await portasCobertas(page)).not.toEqual([]);
  });
});

test.describe('peças da seção (R-36)', () => {
  type Caixa = { nome: string; x: number; y: number; largura: number; altura: number };
  const caixas = (pagina: Page, seletor: string): Promise<Caixa[]> =>
    pagina.locator(seletor).evaluateAll((elementos) =>
      elementos.map((elemento) => {
        const { x, y, width, height } = elemento.getBoundingClientRect();
        const nome = elemento instanceof SVGElement ? 'peça' : (elemento.textContent ?? '');
        return { nome, x, y, largura: width, altura: height };
      }),
    );
  const cruzamentos = (a: Caixa[], b: Caixa[], folga: number) =>
    a.flatMap((uma) =>
      b
        .filter(
          (outra) =>
            uma.x < outra.x + outra.largura + folga &&
            outra.x - folga < uma.x + uma.largura &&
            uma.y < outra.y + outra.altura + folga &&
            outra.y - folga < uma.y + uma.altura,
        )
        .map((outra) => `${uma.nome} × ${outra.nome}`),
    );
  const PECAS = 'section[aria-labelledby="habilidades"] svg[role="img"]';
  const TEXTOS = 'section[aria-labelledby="habilidades"] :is(h2, h3, p, li)';

  test('as peças CI e Contêiner aparecem com o nome do idioma', async ({ page }) => {
    const [caminho, nomes] = doProjeto({
      celular: ['/pt/', ['CI: testa, gera o build e publica', 'Contêiner Docker: onde a API roda']],
      tablet: ['/en/', ['CI: tests, builds and publishes', 'Docker container: where the API runs']],
      desktop: ['/pt/', ['CI: testa, gera o build e publica', 'Contêiner Docker: onde a API roda']],
    } as const);
    await page.goto(`${site()}${caminho}`);

    for (const nome of nomes) await expect(page.getByRole('img', { name: nome })).toBeVisible();
  });

  test('as peças não cobrem texto nem o anel do foco do título, com a letra em 16, 20 e 32 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    for (const raiz of LETRAS) {
      await mudarALetra(page, raiz);
      for (const width of doProjeto<readonly number[]>(LARGURAS)) {
        await page.setViewportSize({ width, height: 720 });
        const pecas = await caixas(page, PECAS);

        expect(pecas).toHaveLength(2);
        expect(
          cruzamentos(pecas, await caixas(page, TEXTOS), ANEL),
          `${width} px, letra ${raiz}`,
        ).toEqual([]);
      }
    }
  });

  // Onde as peças ficam em relação ao título, com a letra em 16 px: ao lado dele, à direita e
  // na altura dele (1280 e 768), ou acima dele (360), como nas telas.
  async function lugarDasPecas(pagina: Page): Promise<'ao lado' | 'acima' | 'abaixo' | 'outro'> {
    const titulo = await pagina.locator('#habilidades').evaluate((h2) => {
      const caixa = h2.getBoundingClientRect();
      return { topo: caixa.top, base: caixa.bottom, direita: caixa.right };
    });
    const pecas = await caixas(pagina, PECAS);
    const topo = Math.min(...pecas.map((peca) => peca.y));
    const base = Math.max(...pecas.map((peca) => peca.y + peca.altura));
    const esquerda = Math.min(...pecas.map((peca) => peca.x));
    if (base <= titulo.topo) return 'acima';
    if (topo >= titulo.base) return 'abaixo';
    return esquerda > titulo.direita ? 'ao lado' : 'outro';
  }

  // Em 768, o título e a frase cabem ao lado das peças com pouca folga: uma frase mais longa
  // faz as peças descerem, como o CSS prevê, e este caso muda.
  test('as peças ficam ao lado do título, na altura dele, e acima dele no celular', async ({
    page,
  }) => {
    const [width, lugar] = doProjeto({
      celular: [360, 'acima'],
      tablet: [768, 'ao lado'],
      desktop: [1280, 'ao lado'],
    } as const);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${site()}/pt/`);

    expect(await lugarDasPecas(page)).toBe(lugar);
  });

  test('controle: acusa as peças que descem para baixo do título', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 1920, desktop: 768 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.inicio-abertura { flex-direction: column }');

    expect(await lugarDasPecas(page)).toBe('abaixo');
  });

  test('controle: acusa a peça em cima do título', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '.habilidades-pecas { position: absolute; top: var(--espaco-8); left: 0 }',
    );
    await acrescentarRegra(page, '.inicio-secao { position: relative }');

    expect(cruzamentos(await caixas(page, PECAS), await caixas(page, TEXTOS), ANEL)).toContain(
      'peça × Habilidades',
    );
  });
});

// A faixa depois do último item da rede, na altura dele, até a borda da lista: os
// pontos dela onde a linha poderia aparecer, isto é, que a cobertura do item (o ::after dele, com
// o fundo do módulo) não esconde. A cor dos pixels não entra: ler a captura no navegador esbarra
// na CSP do WebKit.
async function linhaDepoisDoUltimo(
  pagina: Page,
): Promise<{ largura: number; abertos: number; bordaCoberta: boolean }> {
  return pagina
    .locator('.habilidades-modulo[data-rede] .habilidades-item:last-child')
    .evaluate((ultimo) => {
      ultimo.scrollIntoView({ block: 'center', behavior: 'instant' });
      const item = ultimo.getBoundingClientRect();
      const modulo = ultimo.closest('.habilidades-modulo');
      const lista = ultimo.closest('.habilidades-itens');
      if (!modulo || !lista) throw new Error('o item da rede está fora do módulo');
      // A linha é o fundo da lista: ela vai até a borda da lista, não até a do módulo.
      const borda = lista.getBoundingClientRect().right;
      const cobertura = getComputedStyle(ultimo, '::after');
      const daCor =
        cobertura.content !== 'none' &&
        cobertura.backgroundColor === getComputedStyle(modulo).backgroundColor;
      let abertos = 0;
      for (let x = item.right + 2; x < borda; x += 4) {
        const emCima = document.elementFromPoint(x, item.top + item.height / 2);
        if (!(daCor && emCima === ultimo)) abertos += 1;
      }
      // A cobertura fica dentro da lista: a borda do módulo, à direita dela, continua à vista.
      const naBorda = document.elementFromPoint(
        modulo.getBoundingClientRect().right - 1,
        item.top + item.height / 2,
      );
      return { largura: borda - item.right, abertos, bordaCoberta: naBorda === ultimo };
    });
}

const ULTIMO_DA_REDE = '.habilidades-modulo[data-rede] .habilidades-item:last-child';
const itensDaRede = (pagina: Page) =>
  pagina.locator('.habilidades-modulo[data-rede] .habilidades-item');

// Entre o último item e a cobertura dele: o vão da borda de fora do item até o começo da
// cobertura, em px (negativo quando a cobertura entra no contorno), e quanto a sombra do item
// tapa depois dessa borda (a sombra sólida, para a direita, da cor do fundo do módulo). O vão sai
// da posição da cobertura, que conta da borda de dentro do item. Em escala fracionária, o
// navegador arredonda o contorno para o pixel do aparelho (em 125%, 2 px viram 1,6 px), e a
// cobertura começa 0,4 px depois da borda de fora. O elementFromPoint não serve para um vão
// desses: no Chromium e no WebKit, ele testa o pixel inteiro em volta do ponto e devolve a
// cobertura que só encosta nesse pixel.
async function entreOItemEACobertura(pagina: Page): Promise<{ vao: number; tapado: number }> {
  return itensDaRede(pagina)
    .last()
    .evaluate((ultimo) => {
      const modulo = ultimo.closest('.habilidades-modulo');
      if (!modulo) throw new Error('o item da rede está fora do módulo');
      const item = ultimo.getBoundingClientRect();
      const estilo = getComputedStyle(ultimo);
      const bordaDeDentro = item.left + parseFloat(estilo.borderLeftWidth);
      const vao = bordaDeDentro + parseFloat(getComputedStyle(ultimo, '::after').left) - item.right;
      if (!Number.isFinite(vao)) throw new Error('a medida não lê a posição da cobertura');
      const sombra = /^(rgba?\(.*\)) ([\d.]+)px 0px 0px 0px$/.exec(estilo.boxShadow);
      const daCor = sombra?.[1] === getComputedStyle(modulo).backgroundColor;
      return { vao, tapado: daCor ? parseFloat(sombra?.[2] ?? '0') : 0 };
    });
}

// O arredondamento das posições lidas (o Chromium devolve o left com três casas).
const FOLGA = 0.05;

type Lados = { cima: number; direita: number; baixo: number; esquerda: number };
const A_VISTA: Lados = { cima: 1, direita: 1, baixo: 1, esquerda: 1 };

// O contorno de um item da rede, pelo que fica por cima dele. Em cada lado, os pontos no meio do
// traço (em volta do meio da altura, à esquerda e à direita; ao longo da parte reta, em cima e
// embaixo; os cantos ficam de fora) e a fração deles que fica à vista: o elemento de cima ali é o
// próprio item, e nenhuma caixa gerada dele (::before ou ::after, que o elementFromPoint devolve
// como o item) passa pelo ponto. A captura do recorte não serve: no WebKit, toda captura do
// Playwright acrescenta um <style>, que a CSP barra.
async function contornoAVista(doItem: Locator): Promise<Lados> {
  return doItem.evaluate((item) => {
    item.scrollIntoView({ block: 'center', behavior: 'instant' });
    const caixa = item.getBoundingClientRect();
    const estilo = getComputedStyle(item);
    const traco = parseFloat(estilo.borderRightWidth);
    const raio = Math.min(parseFloat(estilo.borderTopRightRadius), caixa.height / 2);
    // As caixas geradas, na janela: a posição delas conta da borda de dentro do item.
    const geradas = ['::before', '::after'].flatMap((qual) => {
      const dela = getComputedStyle(item, qual);
      if (dela.content === 'none' || dela.display === 'none') return [];
      const x = caixa.left + parseFloat(estilo.borderLeftWidth) + parseFloat(dela.left);
      const y = caixa.top + parseFloat(estilo.borderTopWidth) + parseFloat(dela.top);
      const [largura, altura] = [parseFloat(dela.width), parseFloat(dela.height)];
      const lida = [x, y, largura, altura].every(Number.isFinite);
      if (!lida || dela.position !== 'absolute' || estilo.position === 'static')
        throw new Error(`a medida não lê a caixa ${qual} do item`);
      return [{ x, y, largura, altura }];
    });
    const aVista = ([x, y]: [number, number]) =>
      document.elementFromPoint(x, y) === item &&
      !geradas.some((g) => x >= g.x && x < g.x + g.largura && y >= g.y && y < g.y + g.altura);
    const fracao = (pontos: [number, number][]) => pontos.filter(aVista).length / pontos.length;
    const vertical = (x: number): [number, number][] =>
      [-2, -1, 0, 1, 2].map((d) => [x, caixa.top + caixa.height / 2 + d]);
    const horizontal = (y: number): [number, number][] => {
      const pontos: [number, number][] = [];
      for (let x = caixa.left + raio; x <= caixa.right - raio; x += 4) pontos.push([x, y]);
      return pontos;
    };
    return {
      cima: fracao(horizontal(caixa.top + traco / 2)),
      direita: fracao(vertical(caixa.right - traco / 2)),
      baixo: fracao(horizontal(caixa.bottom - traco / 2)),
      esquerda: fracao(vertical(caixa.left + traco / 2)),
    };
  });
}

test.describe('fim da rede (2A)', () => {
  test('a linha da rede termina no último item, sem seguir até a borda', async ({ page }) => {
    const width = doProjeto({ celular: 768, tablet: 1023, desktop: 1280 });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${site()}/pt/`);
    const { largura, abertos, bordaCoberta } = await linhaDepoisDoUltimo(page);

    expect(largura, 'há espaço depois do último item').toBeGreaterThan(40);
    expect(abertos).toBe(0);
    expect(bordaCoberta, 'a cobertura passa da borda do módulo').toBe(false);
  });

  test('o contorno do último item fica à vista nos quatro lados, como o do primeiro', async ({
    page,
  }) => {
    const width = doProjeto({ celular: 768, tablet: 1024, desktop: 1280 });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${site()}/pt/`);
    const itens = itensDaRede(page);

    // Com um item só, o primeiro e o último seriam o mesmo, e a comparação não valeria.
    expect(await itens.count()).toBeGreaterThan(1);
    expect(await contornoAVista(itens.first()), 'o primeiro item').toEqual(A_VISTA);
    expect(await contornoAVista(itens.last()), 'o último item').toEqual(A_VISTA);
  });

  test('controle: acusa o contorno do último item coberto pela cobertura da linha', async ({
    page,
  }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 768, desktop: 1024 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, `${ULTIMO_DA_REDE}::after { left: 100% !important }`);

    expect(await contornoAVista(itensDaRede(page).last())).toEqual({ ...A_VISTA, direita: 0 });
  });

  test('controle: acusa o contorno do primeiro item coberto pelo começo da lista', async ({
    page,
  }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1024, tablet: 1280, desktop: 768 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '.habilidades-modulo[data-rede] .habilidades-itens::before { width: calc(var(--espaco-4) + var(--espaco-1)) !important }',
    );

    expect(await contornoAVista(itensDaRede(page).first())).toEqual({ ...A_VISTA, esquerda: 0 });
  });

  test('entre o último item e a cobertura, a linha não aparece', async ({ page }) => {
    const width = doProjeto({ celular: 1280, tablet: 768, desktop: 1024 });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${site()}/pt/`);
    const { vao, tapado } = await entreOItemEACobertura(page);

    // O arredondamento do contorno deixa sempre menos de 1 px de vão: a sombra tapa pelo menos isso.
    expect(tapado, 'a sombra do item').toBeGreaterThanOrEqual(1);
    expect(vao, 'a cobertura entra no contorno').toBeGreaterThan(-FOLGA);
    expect(vao, 'o vão que a sombra do item não tapa').toBeLessThanOrEqual(tapado + FOLGA);
  });

  // A emulação da escala só arredonda o contorno no WebKit (1,6 px): é nele que o vão existe neste
  // teste. No Chromium e no Firefox, o contorno fica em 2 px, e o teste confere só a sombra e a
  // posição da cobertura; neles, o arredondamento de verdade foi conferido à mão, com a escala do
  // próprio navegador.
  test.describe('em escala de 125%', () => {
    test.use({ deviceScaleFactor: 1.25 });

    test('entre o último item e a cobertura, a linha não aparece', async ({ page }) => {
      const width = doProjeto({ celular: 768, tablet: 1280, desktop: 1024 });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${site()}/pt/`);
      const { vao, tapado } = await entreOItemEACobertura(page);

      expect(tapado, 'a sombra do item').toBeGreaterThanOrEqual(1);
      expect(vao, 'a cobertura entra no contorno').toBeGreaterThan(-FOLGA);
      expect(vao, 'o vão que a sombra do item não tapa').toBeLessThanOrEqual(tapado + FOLGA);
    });
  });

  test('controle: acusa a cobertura que entra meio pixel no contorno', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1024, tablet: 1280, desktop: 768 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      `${ULTIMO_DA_REDE}::after { left: calc(100% + var(--traco-medio) - 0.5px) !important }`,
    );

    expect((await entreOItemEACobertura(page)).vao).toBeCloseTo(-0.5, 1);
  });

  test('controle: acusa o vão maior que a sombra do item', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 1024, desktop: 768 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      `${ULTIMO_DA_REDE}::after { left: calc(100% + var(--traco-medio) + 3px) !important }`,
    );
    const { vao, tapado } = await entreOItemEACobertura(page);

    expect(vao).toBeGreaterThan(tapado + FOLGA);
  });

  test('controle: sem a sombra do item, acusa o vão de meio pixel', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 768, tablet: 1024, desktop: 1280 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, `${ULTIMO_DA_REDE} { box-shadow: none !important }`);
    await acrescentarRegra(
      page,
      `${ULTIMO_DA_REDE}::after { left: calc(100% + var(--traco-medio) + 0.5px) !important }`,
    );
    const { vao, tapado } = await entreOItemEACobertura(page);

    expect(tapado).toBe(0);
    expect(vao).toBeCloseTo(0.5, 1);
  });

  test('controle: acusa a linha que segue depois do último item', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 768, desktop: 1023 }),
      height: 900,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '.habilidades-modulo[data-rede] .habilidades-item:last-child::after { content: none !important }',
    );

    expect((await linhaDepoisDoUltimo(page)).abertos).toBeGreaterThan(0);
  });
});

// No alto contraste, cada item e cada módulo, também os da rede, ficam com as cores do sistema
// (nenhum sai do modo com forced-color-adjust: none), o texto diferente do fundo atrás dele e o
// contorno sólido. Devolve os que falham.
async function semContrasteForcado(pagina: Page): Promise<string[]> {
  return pagina.locator('.habilidades-modulo').evaluateAll((modulos) =>
    modulos.flatMap((modulo) => {
      const doModulo = getComputedStyle(modulo);
      const fundo = doModulo.backgroundColor;
      const nome = modulo.querySelector('h3')?.textContent ?? '?';
      const achados = doModulo.borderTopStyle === 'solid' ? [] : [`${nome}: contorno`];
      if (doModulo.forcedColorAdjust === 'none') achados.push(`${nome}: fora do sistema`);
      for (const item of modulo.querySelectorAll('.habilidades-item')) {
        const estilo = getComputedStyle(item);
        // O texto se lê sobre o fundo do próprio item; sem fundo, sobre o do módulo.
        const transparente = estilo.backgroundColor === 'rgba(0, 0, 0, 0)';
        const atras = transparente ? fundo : estilo.backgroundColor;
        if (
          estilo.forcedColorAdjust === 'none' ||
          estilo.color === atras ||
          estilo.borderTopStyle !== 'solid'
        )
          achados.push(`${nome} × ${item.textContent}`);
      }
      return achados;
    }),
  );
}

test.describe('acessibilidade da seção', () => {
  test('no alto contraste, os itens e o contorno dos módulos continuam à vista', async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 1280 }),
      height: 720,
    });
    await page.goto(`${site()}/pt/`);
    await expect(page.locator('.habilidades-item').first()).toBeVisible();

    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    expect(await semContrasteForcado(page)).toEqual([]);
  });

  // Fora do alto contraste, a cor que a página escolhe vale: prova a comparação de cor.
  // Fora da rede, o item tem fundo próprio, diferente do fundo do módulo: o controle prova que
  // o texto é comparado com o fundo do item.
  test('controle: acusa o item com o texto da cor do próprio fundo', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 1280, tablet: 360, desktop: 768 }),
      height: 720,
    });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '.habilidades-modulo:not([data-rede]) .habilidades-item { color: var(--superficie-pagina) }',
    );

    expect(await semContrasteForcado(page)).not.toEqual([]);
  });

  test('controle: no alto contraste, acusa o item que sai das cores do sistema', async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.setViewportSize({
      width: doProjeto({ celular: 768, tablet: 1280, desktop: 360 }),
      height: 720,
    });
    await page.goto(`${site()}/pt/`);
    // O WebKit não tem forced-color-adjust e não força as cores: só responde à consulta de mídia.
    // Ali, o item fora das cores do sistema aparece como texto da cor do fundo.
    const regra = test.info().project.name.startsWith('webkit')
      ? '.habilidades-item { color: var(--superficie-pagina) }'
      : '.habilidades-item { forced-color-adjust: none }';
    await acrescentarRegra(page, regra);

    expect(await semContrasteForcado(page)).not.toEqual([]);
  });

  test('a seção não tem violação do axe', async ({ page }) => {
    const [caminho, nome, width] = doProjeto({
      celular: ['/pt/', 'Habilidades', 360],
      tablet: ['/en/', 'Skills', 768],
      desktop: ['/pt/', 'Habilidades', 1280],
    } as const);
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}${caminho}`);
    await expect(secao(page, nome).getByRole('heading', { level: 3 })).toHaveCount(8);
    await expect(page.locator('[data-rede] .habilidades-item').first()).toBeVisible();

    const { violations } = await new AxeBuilder({ page })
      .include('section[aria-labelledby="habilidades"]')
      .withTags(TAGS_DO_AXE)
      .analyze();

    expect(violations).toEqual([]);
  });
});

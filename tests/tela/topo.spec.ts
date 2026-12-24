// O topo do início no navegador (T10, R-01 e R-12), nos nove projetos: cada projeto confere o
// próprio tamanho. O HTML (o nome inteiro, a frase com o foco, os atalhos que somem) está em
// src/secoes/topo/Topo.test.tsx.
// - A dobra: tudo do topo à vista sem rolar, com o botão do currículo posto no lugar dele pelo
//   DOM, com as classes que o componente dá (nenhum build passa o PDF ainda; T14).
// - O nome não transborda, nem o das fixtures, mais longo que o real, nem um do tamanho do real,
//   nem com o espaçamento de texto da WCAG 1.4.12.
// - Nenhum desenho cobre texto, link ou o anel do foco; o avatar fica atrás das letras.
// - O movimento (efeitos 1 e 2) só com CSS, sem esconder nada, e parado com menos movimento.
// - O axe no estado com o PDF, um caso por projeto.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE as TAGS } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');

// A geometria se mede parada: as letras e o avatar, que sobem na abertura, já no lugar. O
// movimento tem os testes dele, com emulateMedia.
test.use({ reducedMotion: 'reduce' });
// O anel de foco: 3 px de traço, afastado 3 px.
const ANEL = 6;

type Idioma = 'pt' | 'en';
type Tamanho = 'celular' | 'tablet' | 'desktop';

function doProjeto<T>(casos: Record<Tamanho, T>): T {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return casos[tamanho];
}

// As larguras de cada projeto: a dele, as bordas das quebras do CSS e as do nome fluido
// (349 e 1290, onde o nome chega ao teto), de 320 a 1920 px.
const larguras = () =>
  doProjeto({
    celular: [320, 342, 349, 360, 500, 767],
    tablet: [768, 900, 1023],
    desktop: [1024, 1279, 1280, 1290, 1440, 1920],
  });

interface Caixa {
  nome: string;
  x: number;
  y: number;
  largura: number;
  altura: number;
}

/** Os pares de caixas que se cruzam, com `folga` px a mais em volta das de `b`. */
function cruzamentos(a: Caixa[], b: Caixa[], folga = 0): string[] {
  return a.flatMap((uma) =>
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
}

const topoDe = (pagina: Page) => pagina.locator('main div:has(> h1)');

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

const CURRICULO = { pt: 'Currículo (PDF)', en: 'Résumé (PDF)' };
const CONTATO = { pt: 'Contato', en: 'Contact' };

// O botão do currículo. Nas fixtures, só o português tem o PDF: em /pt/, ele é o do build. Em /en/,
// entra como o Topo.tsx o põe: o principal, antes do Contato, que passa a secundário.
async function porOCurriculo(pagina: Page, idioma: Idioma): Promise<void> {
  if (idioma === 'pt') {
    await expect(topoDe(pagina).getByRole('link', { name: CURRICULO.pt })).toBeVisible();
    return;
  }
  const contato = topoDe(pagina).getByRole('link', { name: CONTATO[idioma], exact: true });
  await contato.evaluate(
    (elemento, { texto, pdf }) => {
      const curriculo = document.createElement('a');
      curriculo.className = 'botao botao-principal topo-curriculo';
      curriculo.href = pdf;
      curriculo.textContent = texto;
      elemento.before(curriculo);
      elemento.setAttribute('class', 'botao topo-contato');
    },
    { texto: CURRICULO[idioma], pdf: `/curriculo/${idioma}.pdf` },
  );
  await expect(topoDe(pagina).getByRole('link', { name: CURRICULO[idioma] })).toBeVisible();
}

const FRASE_DO_DESENHO = {
  pt: ['Foco em ', 'sistemas financeiros', ': pagamentos, análise de risco e banco.'],
  en: ['Focused on ', 'financial systems', ': payments, risk analysis and banking.'],
} as const;

// Põe outro nome no topo, com uma caixa por letra, como o Topo.tsx o escreve. Os builds dos
// testes só têm as fixtures, com um nome só. A escala de cada nome é a que o componente dá a
// ele: o Topo.test.tsx confere os mesmos valores.
async function porONome(
  pagina: Page,
  linhas: string[],
  escala: { celular: number; desktop: number },
): Promise<void> {
  const nome = linhas.join(' ');
  await topoDe(pagina).evaluate(
    (topo, { nome, linhas, classe }) => {
      topo.setAttribute('class', classe);
      const h1 = topo.querySelector('h1');
      const porta = h1?.querySelector('[aria-hidden="true"]');
      if (!h1 || !porta) throw new Error('sem o h1 ou a porta do topo');
      h1.setAttribute('aria-label', nome);
      h1.replaceChildren();
      linhas.forEach((texto, indice) => {
        const linha = document.createElement('span');
        linha.className = 'topo-linha';
        for (const letra of texto) {
          const caixa = document.createElement('span');
          caixa.className = 'topo-letra';
          caixa.textContent = letra;
          linha.append(letra === ' ' ? ' ' : caixa);
        }
        h1.append(...(indice > 0 ? [' ', linha] : [linha]));
      });
      h1.append(porta);
    },
    {
      nome,
      linhas,
      classe: `topo topo-escala-celular-${escala.celular} topo-escala-desktop-${escala.desktop}`,
    },
  );
  await expect(topoDe(pagina).getByRole('heading', { level: 1 })).toHaveText(nome);
}

// Um nome do tamanho do real (o "Ivy Gabriel" das telas, com as mesmas larguras de letra) e a
// frase das telas, com o foco dentro dela, como o Topo.tsx os escreve.
async function comoONomeReal(pagina: Page, idioma: Idioma): Promise<void> {
  await porONome(pagina, ['Ivo', 'Gabriel'], { celular: 100, desktop: 100 });
  await topoDe(pagina).evaluate(
    (topo, frase) => {
      const paragrafo = topo.querySelector('.topo-frase');
      const [antes = '', foco = '', depois = ''] = frase;
      const destaque = document.createElement('strong');
      destaque.className = 'topo-foco';
      destaque.textContent = foco;
      paragrafo?.replaceChildren(antes, destaque, depois);
      topo.querySelector('.topo-foco-em')?.remove();
    },
    [...FRASE_DO_DESENHO[idioma]],
  );
}

// O texto do topo, pela caixa das letras (Range), e os atalhos pela caixa deles. As letras do
// nome contam uma a uma.
async function textosDoTopo(pagina: Page): Promise<{ textos: Caixa[]; atalhos: Caixa[] }> {
  return topoDe(pagina).evaluate((topo) => {
    const caixa = (nome: string, { x, y, width, height }: DOMRect) => ({
      nome,
      x,
      y,
      largura: width,
      altura: height,
    });
    const letras = [...topo.querySelectorAll('h1 :not([aria-hidden="true"]):not(:has(*))')];
    const paragrafos = [...topo.querySelectorAll('p')].map((paragrafo) => {
      const faixa = document.createRange();
      faixa.selectNodeContents(paragrafo);
      return caixa(paragrafo.textContent ?? '', faixa.getBoundingClientRect());
    });
    return {
      textos: [
        ...letras.map((letra) =>
          caixa(`letra ${letra.textContent}`, letra.getBoundingClientRect()),
        ),
        ...paragrafos,
      ],
      atalhos: [...topo.querySelectorAll('a')].map((atalho) =>
        caixa(atalho.textContent ?? '', atalho.getBoundingClientRect()),
      ),
    };
  });
}

// Os desenhos do topo fora do h1: o avatar, a ligação com o Lead e a peça Tela, com as portas,
// que saem da caixa do SVG (meio raio de 8 em 170, mais o traço), e a linha até o trilho.
async function desenhosDoTopo(pagina: Page): Promise<Caixa[]> {
  return topoDe(pagina).evaluate((topo) => {
    const [avatar, ligacao] = topo.querySelectorAll(':scope > [aria-hidden="true"]');
    const desenhos = [
      ['avatar', avatar],
      ['ligação', ligacao],
      ['Lead', topo.querySelector('[data-bot]')],
      ['peça Tela', topo.querySelector('svg[role="img"]')],
    ] as const;
    return desenhos.flatMap(([nome, desenho]) => {
      if (!desenho || desenho.getBoundingClientRect().width === 0) return [];
      const { x, y, width, height } = desenho.getBoundingClientRect();
      const porta = nome === 'peça Tela' ? (width * 10) / 170 : 0;
      const caixas: { nome: string; x: number; y: number; largura: number; altura: number }[] = [
        {
          nome,
          x: x - porta,
          y: y - porta,
          largura: width + 2 * porta,
          altura: height + 2 * porta,
        },
      ];
      const pai = desenho.parentElement;
      const linha = pai ? getComputedStyle(pai, '::after') : null;
      if (pai && linha && linha.content !== 'none' && linha.position === 'absolute') {
        const caixaDoPai = pai.getBoundingClientRect();
        caixas.push({
          nome: `linha da ${nome}`,
          x: caixaDoPai.right,
          y: caixaDoPai.top + caixaDoPai.height / 2 - 2,
          largura: parseFloat(linha.width),
          altura: 4,
        });
      }
      return caixas;
    });
  });
}

test.describe('dobra (R-01)', () => {
  // A dobra de cada projeto: 360 × 640 e 1280 × 720 são as do aceite; o tablet confere a dele.
  // Cada idioma com o conteúdo das fixtures e com um nome e uma frase do tamanho dos reais.
  for (const idioma of ['pt', 'en'] as const)
    for (const comoReal of [false, true])
      test(`em /${idioma}/, ${comoReal ? 'com o nome e a frase do tamanho dos reais' : 'com o conteúdo das fixtures'}, o topo inteiro aparece sem rolar`, async ({
        page,
      }) => {
        await page.goto(`${site()}/${idioma}/`);
        await page.evaluate(() => document.fonts.ready);
        await porOCurriculo(page, idioma);
        if (comoReal) await comoONomeReal(page, idioma);
        const { textos, atalhos } = await textosDoTopo(page);
        const altura = page.viewportSize()?.height ?? 0;
        const foraDaDobra = [...textos, ...atalhos].filter(
          ({ y, altura: alto }) => y < 64 || y + alto > altura,
        );

        // As letras do nome, o título, o nível, a frase (e o foco), os dois botões e os dois links.
        expect(textos.length).toBeGreaterThanOrEqual(comoReal ? 13 : 18);
        expect(atalhos.map(({ nome }) => nome)).toEqual([
          CURRICULO[idioma],
          CONTATO[idioma],
          'GitHub',
          'LinkedIn',
        ]);
        expect(foraDaDobra.map(({ nome }) => nome)).toEqual([]);
      });

  test('controle: acusa o que passa da dobra', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await topoDe(page).evaluate((topo) => {
      const nome = topo.querySelector('h1');
      if (nome instanceof HTMLElement) nome.style.paddingTop = '100vh';
    });
    const { textos } = await textosDoTopo(page);
    const altura = page.viewportSize()?.height ?? 0;

    expect(textos.filter(({ y, altura: alto }) => y + alto > altura).length).toBeGreaterThan(0);
  });
});

test.describe('o nome', () => {
  // As letras fora da caixa do h1, que vai de uma margem à outra; as linhas que as letras
  // ocupam; e se a porta ficou na linha da última letra, depois dela. No teto da regra
  // (1290 px), o nome real deixa 1 px de folga pela conta do desenho, e as letras em caixas
  // perdem parte do ajuste entre elas: até 3 px passam da caixa, na margem antes do trilho, que
  // fica a pelo menos 12 px (o anel de foco do h1 e o trilho têm os testes deles).
  async function medirONome(pagina: Page) {
    return topoDe(pagina).evaluate((topo) => {
      const SOBRA = 3;
      const h1 = topo.querySelector('h1');
      const porta = h1?.querySelector('[aria-hidden="true"]')?.getBoundingClientRect();
      if (!h1 || !porta) throw new Error('sem o h1 ou a porta');
      const caixa = h1.getBoundingClientRect();
      const letras = [...h1.querySelectorAll(':not([aria-hidden="true"]):not(:has(*))')];
      const caixas = letras.map((letra) => letra.getBoundingClientRect());
      const ultima = caixas.at(-1);
      return {
        fora: caixas.filter(
          ({ left, right }) => left < caixa.left - 0.5 || right > caixa.right + SOBRA,
        ).length,
        linhas: new Set(caixas.map(({ top }) => Math.round(top))).size,
        portaNaLinha: !!ultima && porta.top >= ultima.top && porta.bottom <= ultima.bottom,
        portaDepoisDaLetra: !!ultima && porta.left >= ultima.right - 1,
      };
    });
  }

  // Duas linhas no celular e uma a partir de 768 px, como no desenho.
  const linhasDoDesenho = (largura: number) => (largura < 768 ? 2 : 1);

  async function conferirONome(pagina: Page, rotulo: string): Promise<void> {
    for (const raiz of ['16px', '20px']) {
      await mudarALetra(pagina, raiz);
      for (const width of larguras()) {
        await pagina.setViewportSize({ width, height: 720 });
        const onde = `${rotulo}, em ${width} px, letra ${raiz}`;

        expect(await medirONome(pagina), onde).toEqual({
          fora: 0,
          linhas: linhasDoDesenho(width),
          portaNaLinha: true,
          portaDepoisDaLetra: true,
        });
      }
    }
  }

  test('o das fixtures, mais longo que o real, não transborda, com a letra em 16 e 20 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await conferirONome(page, 'fixtures');
  });

  test('um do tamanho do real, na regra do desenho, não transborda, com a letra em 16 e 20 px', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await comoONomeReal(page, 'pt');
    await conferirONome(page, 'como o real');
  });

  // As letras largas (m, w, N) ocupam quase o dobro da média: a escala conta a largura delas.
  test('um de letras largas não transborda, com a letra em 16 e 20 px', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await porONome(page, ['Nome', 'de Exemplo'], { celular: 55, desktop: 55 });
    await conferirONome(page, 'letras largas');
  });

  test('uma segunda palavra muito curta não sobe para a linha da primeira', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await porONome(page, ['Ana', 'I'], { celular: 100, desktop: 100 });
    await conferirONome(page, 'segunda palavra curta');
  });

  test('cada passo da escala diminui o nome na proporção dele', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    const tamanhos = await topoDe(page).evaluate((topo) => {
      const h1 = topo.querySelector('h1');
      if (!h1) throw new Error('sem o h1');
      return [100, 85, 70, 55, 40, 25].map((passo) => {
        topo.setAttribute(
          'class',
          `topo topo-escala-celular-${passo} topo-escala-desktop-${passo}`,
        );
        return parseFloat(getComputedStyle(h1).fontSize);
      });
    });
    const [inteiro = NaN] = tamanhos;

    expect(inteiro).toBeGreaterThanOrEqual(72);
    expect(tamanhos.map((tamanho) => Math.round((tamanho / inteiro) * 100))).toEqual([
      100, 85, 70, 55, 40, 25,
    ]);
  });

  test('controle: acusa um nome grande demais', async ({ page }) => {
    const largura = doProjeto({ celular: 360, tablet: 768, desktop: 1280 });
    await page.setViewportSize({ width: largura, height: 720 });
    await page.goto(`${site()}/pt/`);
    await topoDe(page).evaluate((topo) => {
      const nome = topo.querySelector('h1');
      if (nome instanceof HTMLElement) nome.style.fontSize = '200px';
    });
    const { fora, linhas } = await medirONome(page);

    expect(fora > 0 || linhas !== linhasDoDesenho(largura)).toBe(true);
  });

  // O espaçamento de texto da WCAG 1.4.12, como a folha de quem lê o põe: em tudo, por cima do site.
  async function espacarOTexto(pagina: Page): Promise<void> {
    await acrescentarRegra(
      pagina,
      '* { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; line-height: 1.5 !important }',
    );
  }

  // Com esse espaçamento, a última letra termina rente à margem, e a porta fica sem lugar depois
  // dela.
  const SEM_LUGAR_PARA_A_PORTA = [430, 440];

  // Quanto a página rola de lado, e as letras do nome que passam da tela, em cada largura.
  async function passaDaTela(
    pagina: Page,
    emLarguras = [
      ...larguras(),
      ...doProjeto({ celular: SEM_LUGAR_PARA_A_PORTA, tablet: [], desktop: [] }),
    ],
  ): Promise<string[]> {
    const achados: string[] = [];
    for (const width of emLarguras) {
      await pagina.setViewportSize({ width, height: 720 });
      const { sobra, letras } = await topoDe(pagina).evaluate((topo) => {
        const tela = document.documentElement.clientWidth;
        return {
          sobra: document.documentElement.scrollWidth - tela,
          letras: [...topo.querySelectorAll('.topo-letra')].filter((letra) => {
            const { left, right } = letra.getBoundingClientRect();
            return left < 0 || right > tela;
          }).length,
        };
      });
      if (sobra > 0 || letras > 0) achados.push(`${width} px: ${sobra} px, ${letras} letras`);
    }
    return achados;
  }

  test('com o espaçamento de texto da WCAG 1.4.12, nada passa da tela', async ({ page }) => {
    await page.goto(`${site()}/${doProjeto({ celular: 'pt', tablet: 'en', desktop: 'pt' })}/`);
    await espacarOTexto(page);
    // Sem isso, uma regra que não pegasse passaria com o espaçamento do desenho.
    const letra = await page
      .locator('.topo-letra')
      .first()
      .evaluate((caixa) => {
        const { letterSpacing, fontSize } = getComputedStyle(caixa);
        return parseFloat(letterSpacing) / parseFloat(fontSize);
      });
    expect(letra).toBeCloseTo(0.12, 2);

    expect(await passaDaTela(page), 'com o nome das fixtures').toEqual([]);
    await comoONomeReal(page, 'pt');
    expect(await passaDaTela(page), 'com um nome do tamanho do real').toEqual([]);
  });

  test('controle: acusa a bolinha da porta que passa da tela', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await espacarOTexto(page);
    await acrescentarRegra(page, '.topo-porta::before { left: 0.06em !important }');

    expect(await passaDaTela(page, SEM_LUGAR_PARA_A_PORTA)).not.toEqual([]);
  });

  // As palavras do nome que se partem em mais de uma linha, a partir de 768 px.
  async function palavrasPartidas(pagina: Page): Promise<string[]> {
    const achados: string[] = [];
    for (const width of [768, 1024, 1280]) {
      await pagina.setViewportSize({ width, height: 720 });
      const partidas = await topoDe(pagina).evaluate((topo) =>
        [...topo.querySelectorAll('.topo-linha')]
          .filter((palavra) => {
            const letras = [...palavra.querySelectorAll('.topo-letra')];
            return new Set(letras.map((l) => Math.round(l.getBoundingClientRect().top))).size !== 1;
          })
          .map((palavra) => palavra.textContent),
      );
      achados.push(...partidas.map((palavra) => `${width} px: ${palavra}`));
    }
    return achados;
  }

  test('com o espaçamento da WCAG 1.4.12, a partir de 768 px nenhuma palavra se parte', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await espacarOTexto(page);
    await comoONomeReal(page, 'pt');

    expect(await palavrasPartidas(page)).toEqual([]);
  });

  test('controle: acusa a palavra que se parte quando as linhas não quebram', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await espacarOTexto(page);
    await comoONomeReal(page, 'pt');
    await acrescentarRegra(page, '.topo-nome { flex-wrap: nowrap !important }');

    expect(await palavrasPartidas(page)).not.toEqual([]);
  });

  // O vão entre as duas palavras na mesma linha, em relação ao tamanho da letra.
  async function vaoEntreAsPalavras(pagina: Page): Promise<number> {
    await pagina.setViewportSize({ width: 1280, height: 720 });
    return topoDe(pagina).evaluate((topo) => {
      const [primeira, segunda] = topo.querySelectorAll('.topo-linha');
      const fim = [...(primeira?.querySelectorAll('.topo-letra') ?? [])].at(-1);
      const comeco = segunda?.querySelector('.topo-letra');
      if (!fim || !comeco) throw new Error('sem as duas palavras');
      const vao = comeco.getBoundingClientRect().left - fim.getBoundingClientRect().right;
      return vao / parseFloat(getComputedStyle(fim).fontSize);
    });
  }

  test('na linha única, as palavras ficam separadas', async ({ page }) => {
    await page.goto(`${site()}/pt/`);

    expect(await vaoEntreAsPalavras(page)).toBeGreaterThan(0.1);
  });

  for (const [caso, regra] of [
    ['sem o espaço', '.topo-linha::after { content: none !important }'],
    ['com a margem da última', '.topo-linha { margin-right: -24px !important }'],
  ] as const)
    test(`controle: acusa as palavras coladas, ${caso}`, async ({ page }) => {
      await page.goto(`${site()}/pt/`);
      await acrescentarRegra(page, regra);

      expect(await vaoEntreAsPalavras(page)).toBeLessThan(0.1);
    });

  // Uma letra de reserva mais larga que a do site, como a do Linux: a do site a 125%, para o teste
  // não depender das letras instaladas na máquina.
  async function porAReservaLarga(pagina: Page): Promise<void> {
    await acrescentarRegra(
      pagina,
      "@font-face { font-family: 'Reserva larga'; font-weight: 800; src: url('/fontes/bricolage-grotesque/800.woff2') format('woff2'); size-adjust: 125% }",
    );
    await acrescentarRegra(pagina, ".topo-nome { font-family: 'Reserva larga' !important }");
    const letras = await pagina.evaluate(
      async () => (await document.fonts.load("800 20px 'Reserva larga'")).length,
    );
    expect(letras).toBe(1);
  }

  test('com uma letra de reserva larga, o nome ocupa as linhas do desenho e nada salta quando a do site chega', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await porAReservaLarga(page);

    await conferirONome(page, 'reserva larga');
  });

  test('controle: sem o ajuste do tamanho, a letra de reserva larga acrescenta linhas', async ({
    page,
  }) => {
    const largura = doProjeto({ celular: 360, tablet: 768, desktop: 1280 });
    await page.setViewportSize({ width: largura, height: 720 });
    await page.goto(`${site()}/pt/`);
    await porAReservaLarga(page);
    await acrescentarRegra(page, '.topo-nome { font-size-adjust: none !important }');

    expect((await medirONome(page)).linhas).toBeGreaterThan(linhasDoDesenho(largura));
  });

  test('controle: acusa a porta em cima da última letra', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await comoONomeReal(page, 'pt');
    await acrescentarRegra(page, '.topo-porta { margin-left: 0 !important }');

    expect((await medirONome(page)).portaDepoisDaLetra).toBe(false);
  });

  test('controle: acusa o nome que não quebra de linha', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await comoONomeReal(page, 'pt');
    await espacarOTexto(page);
    await acrescentarRegra(page, '.topo-nome { flex-wrap: nowrap !important }');
    await acrescentarRegra(page, '.topo-linha { white-space: nowrap !important }');

    expect(await passaDaTela(page)).not.toEqual([]);
  });

  test('um nome de uma palavra só fica numa linha, com a porta ao lado', async ({ page }) => {
    const largura = doProjeto({ celular: 360, tablet: 768, desktop: 1280 });
    await page.setViewportSize({ width: largura, height: 720 });
    await page.goto(`${site()}/pt/`);
    // Como o componente monta um nome sem segunda palavra (Topo.test.tsx): uma linha só.
    await topoDe(page).evaluate((topo) => {
      const [, segunda] = topo.querySelectorAll('h1 > span:not([aria-hidden])');
      segunda?.previousSibling?.remove();
      segunda?.remove();
    });

    expect(await medirONome(page)).toEqual({
      fora: 0,
      linhas: 1,
      portaNaLinha: true,
      portaDepoisDaLetra: true,
    });
  });

  test('controle: acusa a porta numa linha só dela', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await topoDe(page).evaluate((topo) => {
      const nome = topo.querySelector('h1');
      const porta = nome?.querySelector('[aria-hidden="true"]');
      if (!(nome instanceof HTMLElement) || !(porta instanceof HTMLElement))
        throw new Error('sem o h1 ou a porta');
      nome.style.flexWrap = 'wrap';
      porta.style.flexBasis = '100%';
    });

    expect((await medirONome(page)).portaNaLinha).toBe(false);
  });
});

test.describe('desenhos do topo', () => {
  for (const idioma of ['pt', 'en'] as const)
    test(`em /${idioma}/, nenhum desenho cobre texto, link ou o anel do foco, com a letra em 16, 20 e 32 px`, async ({
      page,
    }) => {
      await page.goto(`${site()}/${idioma}/`);
      await porOCurriculo(page, idioma);
      for (const raiz of ['16px', '20px', '32px']) {
        await mudarALetra(page, raiz);
        for (const width of larguras()) {
          await page.setViewportSize({ width, height: 720 });
          const desenhos = await desenhosDoTopo(page);
          const { textos, atalhos } = await textosDoTopo(page);
          // O avatar fica atrás das letras do nome, de propósito; o teste abaixo confere a ordem.
          const pares = [
            ...cruzamentos(desenhos, textos),
            ...cruzamentos(desenhos, atalhos, ANEL),
          ].filter((par) => !par.startsWith('avatar × letra'));

          expect(desenhos.map(({ nome }) => nome)).toEqual(
            width < 1024
              ? ['avatar', 'peça Tela', 'linha da peça Tela']
              : ['avatar', 'ligação', 'Lead', 'peça Tela', 'linha da peça Tela'],
          );
          expect(pares, `${width} px, letra ${raiz}`).toEqual([]);
        }
      }
    });

  test('as letras do nome ficam na frente do avatar', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    let sobre = 0;
    for (const width of larguras()) {
      await page.setViewportSize({ width, height: 720 });
      const { sobreOAvatar, naFrente } = await topoDe(page).evaluate((topo) => {
        const avatar = topo.querySelector(':scope > [aria-hidden="true"]')?.getBoundingClientRect();
        if (!avatar) throw new Error('sem o avatar');
        const letras = [...topo.querySelectorAll('h1 :not([aria-hidden="true"]):not(:has(*))')];
        const centros = letras.map((letra) => {
          const { x, y, width: largura, height } = letra.getBoundingClientRect();
          return { letra, x: x + largura / 2, y: y + height / 2 };
        });
        const sobre = centros.filter(
          ({ x, y }) => x > avatar.left && x < avatar.right && y > avatar.top && y < avatar.bottom,
        );
        return {
          sobreOAvatar: sobre.length,
          naFrente: sobre.filter(({ letra, x, y }) =>
            letra.contains(document.elementFromPoint(x, y)),
          ).length,
        };
      });

      sobre += sobreOAvatar;
      expect(naFrente, `letras na frente em ${width} px`).toBe(sobreOAvatar);
    }
    // Em algum tamanho do projeto, o avatar fica atrás de letras, e a ordem foi conferida.
    expect(sobre).toBeGreaterThan(0);
  });

  test('controle: acusa um desenho sobre o título e perto de um link', async ({ page }) => {
    await page.setViewportSize({
      width: doProjeto({ celular: 360, tablet: 768, desktop: 1280 }),
      height: 720,
    });
    await page.goto(`${site()}/pt/`);
    const titulo = await topoDe(page).getByText('Full Stack Developer').boundingBox();
    const link = await topoDe(page).getByRole('link', { name: 'GitHub' }).boundingBox();
    if (!titulo || !link) throw new Error('sem o título ou o link');
    const desenhos = await desenhosDoTopo(page);
    const { textos, atalhos } = await textosDoTopo(page);
    const falsos: Caixa[] = [
      { nome: 'sobre o título', x: titulo.x, y: titulo.y, largura: 10, altura: 10 },
      { nome: 'no anel', x: link.x + link.width + 4, y: link.y, largura: 10, altura: 10 },
    ];

    expect(cruzamentos([...desenhos, ...falsos], textos)).toContain(
      'sobre o título × Full Stack Developer',
    );
    expect(cruzamentos([...desenhos, ...falsos], atalhos, ANEL)).toContain('no anel × GitHub');
  });
});

test.describe('movimento (efeitos 1 e 2)', () => {
  // O CSS das animações, lido da folha: o nome e o avatar só se movem (transform), sem esconder.
  async function movimento(pagina: Page) {
    return topoDe(pagina).evaluate((topo) => {
      const letra = topo.querySelector('h1 :not([aria-hidden="true"]):not(:has(*))');
      const avatar = topo.querySelector(':scope > [aria-hidden="true"]');
      if (!letra || !avatar) throw new Error('sem a letra ou o avatar');
      const quadros = (nome: string) =>
        [...document.styleSheets]
          .flatMap((folha) => [...folha.cssRules])
          .filter((regra): regra is CSSKeyframesRule => regra instanceof CSSKeyframesRule)
          .filter((regra) => regra.name === nome)
          .flatMap((regra) => [...regra.cssRules] as CSSKeyframeRule[])
          .flatMap((quadro) => [...quadro.style]);
      const nomeDaLetra = getComputedStyle(letra).animationName;
      const nomeDoAvatar = getComputedStyle(avatar).animationName;
      return {
        letra: nomeDaLetra,
        avatar: nomeDoAvatar,
        propriedades: [...new Set([...quadros(nomeDaLetra), ...quadros(nomeDoAvatar)])],
        opacidade: getComputedStyle(letra).opacity,
      };
    });
  }

  test('o nome se monta e o avatar espia, só movendo, nunca invisíveis', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(`${site()}/pt/`);

    expect(await movimento(page)).toEqual({
      letra: 'topo-sobe',
      avatar: 'topo-espia',
      propriedades: ['transform'],
      opacidade: '1',
    });
  });

  test('com menos movimento, nada se mexe', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${site()}/pt/`);

    expect(await movimento(page)).toEqual({
      letra: 'none',
      avatar: 'none',
      propriedades: [],
      opacidade: '1',
    });
  });

  test('sem JavaScript, o topo aparece inteiro', async ({ page }) => {
    await page.route(`${site()}/**`, (rota) =>
      rota.request().resourceType() === 'script'
        ? rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
        : rota.fallback(),
    );
    await page.goto(`${site()}/en/`);
    const topo = topoDe(page);

    await expect(topo.getByRole('heading', { level: 1, name: 'Pessoa Fictícia' })).toBeVisible();
    await expect(topo.getByText('Full Stack Developer')).toBeVisible();
    await expect(topo.getByRole('link', { name: 'Contact', exact: true })).toBeVisible();
    await expect(topo.getByRole('link', { name: 'GitHub' })).toBeVisible();
    await expect(topo.getByRole('img', { name: /^Screen in React/ })).toBeVisible();
  });
});

test.describe('axe no topo com o PDF', () => {
  test.use({ reducedMotion: 'reduce' });

  // Um caso por projeto, com os idiomas alternados, nas tags do acessibilidade.spec.ts e sem
  // nenhuma regra desligada.
  const idioma = (): Idioma => doProjeto<Idioma>({ celular: 'pt', tablet: 'en', desktop: 'pt' });

  async function analisar(pagina: Page) {
    const reduzido = await pagina.evaluate(
      () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    expect(reduzido, 'movimento reduzido na página analisada').toBe(true);
    return new AxeBuilder({ page: pagina }).withTags(TAGS).analyze();
  }

  test('o topo com o botão do currículo não tem violação do axe', async ({ page }) => {
    await page.goto(`${site()}/${idioma()}/`);
    await porOCurriculo(page, idioma());

    expect((await analisar(page)).violations).toEqual([]);
  });

  test('controle: acusa um link sem nome dentro do topo', async ({ page }) => {
    await page.goto(`${site()}/${idioma()}/`);
    await porOCurriculo(page, idioma());
    await topoDe(page)
      .getByRole('link', { name: CURRICULO[idioma()] })
      .evaluate((link) => link.replaceChildren());

    const regras = (await analisar(page)).violations.map(({ id }) => id);
    expect(regras).toContain('link-name');
  });
});

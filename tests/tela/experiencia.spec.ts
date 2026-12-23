// A seção de experiência no navegador (R-05, 3A), parada e inteira, com as fixtures e com registros
// montados na página: os textos à vista nos dois idiomas, sem JavaScript e com movimento reduzido; o
// papel, que cresce com o texto sem cortar nem cobrir nada, com a letra em 16, 20 e 32 px; a Revisão de
// pé, a ligação ao trilho, o alto contraste e o axe em cada estado. O HTML é conferido em
// src/secoes/experiencia/Experiencia.test.tsx, e a ordem, em src/conteudo/validar.test.ts.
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
// A largura do projeto e as bordas das quebras do CSS perto dela, de 320 a 1920 px.
const LARGURAS = {
  celular: [320, 360, 767],
  tablet: [768, 1023],
  desktop: [1024, 1280, 1920],
} as const;
const LETRAS = ['16px', '20px', '32px'] as const;

const SECAO = 'section[aria-labelledby="experiencia"]';
const secao = (pagina: Page) => pagina.locator(SECAO);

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

// Os registros que as fixtures não têm, montados com as peças que o build gerou: o suporte das
// fixtures, que tem tudo, é o molde. O papel leva o selo no último.
const ESTADOS = {
  'das fixtures': { quantos: 2 },
  'um registro só, com o mínimo': { quantos: 1, campos: 'minimo' },
  'cinco registros, com os textos no limite': { quantos: 5, campos: 'completo' },
} as const;
type Estado = keyof typeof ESTADOS;
const NO_LIMITE = {
  cargo: 'Desenvolvedora full stack de sistemas de pagamento',
  empresa: 'Empresa Fictícia de Tecnologia',
  descricao:
    'Primeira frase: o que fez, com um pouco de contexto. Segunda: como fez, com as ferramentas que usou no dia a dia. Terceira: o resultado, só quando a pessoa confirmar que pode dizer.',
};

async function abrirNoEstado(pagina: Page, estado: Estado, caminho = '/pt/'): Promise<void> {
  await pagina.goto(`${site()}${caminho}`);
  if (estado !== 'das fixtures')
    await secao(pagina)
      .locator('ol')
      .evaluate(
        (lista, { quantos, campos, textos }) => {
          const modelo = lista.lastElementChild;
          if (!modelo?.querySelector('.experiencia-selo'))
            throw new Error('o último registro das fixtures não tem o selo');
          const registros = Array.from({ length: quantos }, (_, i) => {
            const registro = modelo.cloneNode(true) as HTMLElement;
            const parte = (nome: string) => {
              const achada = registro.querySelector(nome);
              if (!achada) throw new Error(`o registro das fixtures não tem ${nome}`);
              return achada;
            };
            // O nome do artigo vem do id do cargo: cada um tem o seu.
            parte('h3').id = `montado-${i}`;
            parte('article').setAttribute('aria-labelledby', `montado-${i}`);
            if (i < quantos - 1) parte('.experiencia-selo').remove();
            if (campos === 'minimo') {
              parte('.experiencia-periodo').remove();
              parte('.experiencia-dados').remove();
            } else {
              parte('h3').textContent = textos.cargo;
              parte('.experiencia-descricao').textContent = textos.descricao;
              const empresa = document.createElement('p');
              empresa.className = 'experiencia-empresa';
              empresa.textContent = textos.empresa;
              parte('.experiencia-dados').prepend(empresa);
            }
            return registro;
          });
          lista.replaceChildren(...registros);
        },
        { ...ESTADOS[estado], textos: NO_LIMITE },
      );
  // O estado está na tela, e não só no HTML.
  await expect(secao(pagina).getByRole('article')).toHaveCount(ESTADOS[estado].quantos);
  await expect(secao(pagina).getByRole('article').last()).toBeVisible();
}

test.describe('registros à vista (R-05)', () => {
  const PT = [
    ['Desenvolvedora fictícia', 'Desenvolvimento', 'janeiro de 2024 – atual', 'Freelance'],
    ['Suporte fictício', 'Suporte', 'fevereiro de 2021 a dezembro de 2023', 'CLT'],
  ] as const;
  const EN = [
    ['Sample developer', 'Development', 'January 2024 to present', 'Freelance'],
    ['Sample support role', 'Support', 'February 2021 to December 2023', 'Employee'],
  ] as const;

  async function afirmarOsRegistros(pagina: Page, registros: typeof PT | typeof EN) {
    const artigos = secao(pagina).getByRole('list').getByRole('article');
    await expect(artigos).toHaveCount(2);
    for (const [i, [cargo, ...textos]] of registros.entries()) {
      const artigo = artigos.nth(i);
      await expect(artigo).toHaveAccessibleName(cargo);
      await expect(artigo.getByRole('heading', { level: 3, name: cargo })).toBeVisible();
      for (const texto of textos)
        await expect(artigo.getByText(texto, { exact: true })).toBeVisible();
      await expect(artigo.locator('.experiencia-descricao')).toBeVisible();
    }
  }

  test('sem JavaScript, todos os registros aparecem, na ordem, sem contador', async ({ page }) => {
    const [caminho, registros] = doProjeto({
      celular: ['/pt/', PT],
      tablet: ['/en/', EN],
      desktop: ['/pt/', PT],
    } as const);
    const bloqueados: string[] = [];
    await page.route(`${site()}/**`, (rota) => {
      if (rota.request().resourceType() !== 'script') return rota.fallback();
      bloqueados.push(rota.request().url());
      return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    });
    await page.goto(`${site()}${caminho}`, { waitUntil: 'load' });

    expect(bloqueados.length, 'scripts bloqueados').toBeGreaterThan(0);
    await afirmarOsRegistros(page, registros);
    await expect(secao(page).getByText(/\d (de|of) \d/)).toHaveCount(0);
  });

  test('com movimento reduzido, o mesmo', async ({ page }) => {
    const [caminho, registros] = doProjeto({
      celular: ['/en/', EN],
      tablet: ['/pt/', PT],
      desktop: ['/en/', EN],
    } as const);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${site()}${caminho}`);

    await afirmarOsRegistros(page, registros);
  });

  test('o leitor de tela recebe a lista, sem a impressora, o eixo e o picote', async ({ page }) => {
    await page.goto(`${site()}/pt/`);

    await expect(secao(page)).toMatchAriaSnapshot(`
      - region "Experiência":
        - heading "Experiência" [level=2]
        - paragraph: Cada trabalho é um registro.
        - list:
          - listitem:
            - article "Desenvolvedora fictícia"
          - listitem:
            - article "Suporte fictício"
    `);
    await expect(secao(page).getByText('Logs')).toBeVisible();
    expect(await secao(page).ariaSnapshot()).not.toContain('Logs');
  });
});

interface Caixa {
  nome: string;
  esquerda: number;
  direita: number;
  alto: number;
  baixo: number;
}

// Os textos pelas letras (Range) e os desenhos pela borda. Os quadros e as caixas dos textos ficam de
// fora dos desenhos: é neles que o texto está.
async function partesDaSecao(pagina: Page) {
  return secao(pagina).evaluate((raiz) => {
    const caixa = (alvo: Element | Range, nome: string) => {
      const { left, right, top, bottom } = alvo.getBoundingClientRect();
      return { nome, esquerda: left, direita: right, alto: top, baixo: bottom };
    };
    const textos = [...raiz.querySelectorAll('h2, h3, p, .experiencia-rotulo')].map((texto) => {
      const letras = document.createRange();
      letras.selectNodeContents(texto);
      // A forma do nível vem antes da palavra, e é desenho.
      const forma = texto.querySelector('.experiencia-forma');
      if (forma) letras.setStartAfter(forma);
      return caixa(letras, texto.textContent ?? '');
    });
    const desenhos = [
      ...raiz.querySelectorAll(
        '.experiencia-bot, .experiencia-impressora, .experiencia-eixo, .experiencia-rolo, .experiencia-fenda, .experiencia-led, .experiencia-forma, .experiencia-picote, .experiencia-selo',
      ),
    ]
      .filter((desenho) => desenho.getClientRects().length > 0)
      .map((desenho) => caixa(desenho, String(desenho.getAttribute('class')).split(' ')[0] ?? ''));
    const papel = raiz.querySelector('.experiencia-papel');
    if (!papel) throw new Error('sem o papel');
    return { textos, desenhos, papel: caixa(papel, 'papel') };
  });
}

const seCruzam = (uma: Caixa, outra: Caixa) =>
  uma.esquerda < outra.direita &&
  outra.esquerda < uma.direita &&
  uma.alto < outra.baixo &&
  outra.alto < uma.baixo;

// O que se cobre, o que passa da tela e o que sai do papel. O rótulo "Logs" fica dentro da impressora.
async function defeitos(pagina: Page): Promise<string[]> {
  const { textos, desenhos, papel } = await partesDaSecao(pagina);
  const largura = await pagina.evaluate(() => document.documentElement.clientWidth);
  const doPapel = textos.slice(2).filter(({ nome }) => nome !== 'Logs');
  if (doPapel.length < 3) throw new Error('o papel não tem os textos de um registro');
  return [
    ...textos.flatMap((um, i) =>
      textos
        .slice(i + 1)
        .filter((outro) => seCruzam(um, outro))
        .map((outro) => `${um.nome} × ${outro.nome}`),
    ),
    ...desenhos.flatMap((desenho) =>
      textos
        .filter((texto) => seCruzam(desenho, texto))
        .filter(({ nome }) => !(nome === 'Logs' && desenho.nome === 'experiencia-impressora'))
        .map((texto) => `${desenho.nome} × ${texto.nome}`),
    ),
    ...[...textos, ...desenhos]
      .filter(({ esquerda, direita }) => esquerda < 0 || direita > largura)
      .map(({ nome }) => `${nome} fora da tela`),
    ...doPapel
      .filter(
        ({ esquerda, direita, baixo }) =>
          esquerda < papel.esquerda || direita > papel.direita || baixo > papel.baixo,
      )
      .map(({ nome }) => `${nome} fora do papel`),
  ];
}

// Uma caixa que corta ou rola por dentro esconderia texto sem mudar a posição das letras.
const cortes = (pagina: Page) =>
  secao(pagina)
    .locator('.experiencia, .experiencia *')
    .evaluateAll((partes) =>
      partes
        .filter((parte) => !parte.closest('svg'))
        .filter((parte) => {
          const { overflowX, overflowY } = getComputedStyle(parte);
          return overflowX !== 'visible' || overflowY !== 'visible';
        })
        .map((parte) => parte.className),
    );

// Quanto falta, em px, dos pés da Revisão até a borda de cima de quem a segura: a impressora ou, a
// partir de 1024 px, o eixo.
const dosPesAoApoio = (pagina: Page) =>
  secao(pagina).evaluate((raiz) => {
    const bot = raiz.querySelector('[data-bot="revisao"]')?.getBoundingClientRect();
    const eixo = raiz.querySelector('.experiencia-eixo');
    const apoio = eixo?.getClientRects().length
      ? eixo
      : raiz.querySelector('.experiencia-impressora');
    if (!bot || !apoio) throw new Error('faltou a Revisão ou o apoio dela');
    const { top, left, right } = apoio.getBoundingClientRect();
    if (bot.left < left || bot.right > right) throw new Error('a Revisão está fora do apoio');
    return top - bot.bottom;
  });

test.describe('desenho da seção (3A)', () => {
  for (const estado of Object.keys(ESTADOS) as Estado[])
    test(`${estado}: nada se cobre, sai do papel nem é cortado, com a letra em 16, 20 e 32 px`, async ({
      page,
    }) => {
      await abrirNoEstado(page, estado);
      expect(await cortes(page)).toEqual([]);
      for (const raiz of LETRAS) {
        await mudarALetra(page, raiz);
        for (const width of doProjeto<readonly number[]>(LARGURAS)) {
          await page.setViewportSize({ width, height: 720 });

          expect(await defeitos(page), `${width} px, letra ${raiz}`).toEqual([]);
          expect(
            Math.abs(await dosPesAoApoio(page)),
            `os pés da Revisão em ${width} px, letra ${raiz}`,
          ).toBeLessThanOrEqual(1);
        }
      }
    });

  test('controle: acusa o bot no título, o selo no texto, o que sai do papel e o que é cortado', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, `${SECAO} { position: relative }`);
    await acrescentarRegra(
      page,
      '.experiencia-bot { position: absolute; top: var(--espaco-8); left: 0 }',
    );
    await acrescentarRegra(page, '.experiencia-selo { grid-area: texto !important }');
    await acrescentarRegra(page, '.experiencia-periodo { position: relative; left: 100vw }');
    await acrescentarRegra(page, '.experiencia-papel { height: 100px; overflow: hidden }');

    const achados = await defeitos(page);

    expect(achados).toContain('experiencia-bot × Experiência');
    expect(achados).toContain('experiencia-selo × O que fiz e o resultado, em uma a três frases.');
    expect(achados).toContain('janeiro de 2024 – atual fora da tela');
    expect(achados).toContain('Suporte fictício fora do papel');
    expect(await cortes(page)).toEqual(['experiencia-papel']);
  });

  test('controle: acusa a Revisão no ar', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.experiencia-bot { margin-bottom: 0 !important }');

    expect(await dosPesAoApoio(page)).toBeGreaterThan(1);
  });

  // Como nas telas: em 360, o nível em cima do cargo; em 768 e 1280, na mesma linha.
  test('o nível é a primeira linha do registro, no lugar do desenho', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    const lugares = await secao(page)
      .getByRole('article')
      .evaluateAll((artigos) =>
        artigos.map((artigo) => {
          const nivel = artigo.querySelector('[data-nivel]')?.getBoundingClientRect();
          const cargo = artigo.querySelector('h3')?.getBoundingClientRect();
          if (!nivel || !cargo) throw new Error('faltou o nível ou o cargo');
          if (nivel.bottom <= cargo.top) return 'em cima';
          return Math.abs(nivel.top - cargo.top) < 1 && nivel.right <= cargo.left
            ? 'na mesma linha'
            : 'fora do lugar';
        }),
      );

    const lugar = doProjeto({
      celular: 'em cima',
      tablet: 'na mesma linha',
      desktop: 'na mesma linha',
    });
    expect(lugares).toEqual([lugar, lugar]);
  });

  test('sem período, vínculo e empresa, o resto sobe e não sobra buraco', async ({ page }) => {
    await abrirNoEstado(page, 'um registro só, com o mínimo');
    const vaos = await secao(page)
      .getByRole('article')
      .evaluate((artigo) => {
        const caixa = (seletor: string) => {
          const achada = artigo.querySelector(seletor)?.getBoundingClientRect();
          if (!achada) throw new Error(`sem ${seletor}`);
          return achada;
        };
        const [nivel, cargo, descricao] = [
          caixa('[data-nivel]'),
          caixa('h3'),
          caixa('.experiencia-descricao'),
        ];
        return {
          // Lado a lado, os dois começam juntos, e a conta dá negativo.
          doNivelAoCargo: cargo.top - nivel.bottom,
          doCargoADescricao: descricao.top - cargo.bottom,
        };
      });

    expect(vaos.doNivelAoCargo).toBeLessThanOrEqual(8);
    expect(vaos.doCargoADescricao).toBeLessThanOrEqual(8);
  });

  // Quanto falta, em px, da ponta da linha até o meio do trilho. Quem se liga é a impressora ou, a
  // partir de 1024 px, o eixo.
  const daLinhaAoTrilho = (pagina: Page) =>
    secao(pagina).evaluate((raiz) => {
      const eixo = raiz.querySelector('.experiencia-eixo');
      const peca = raiz.querySelector('.experiencia-impressora');
      const trilho = document.querySelector('main [data-trilho]');
      if (!eixo || !peca || !trilho) throw new Error('faltou o eixo, a impressora ou o trilho');
      const [dono, linha] = eixo.getClientRects().length
        ? [eixo, getComputedStyle(eixo, '::after')]
        : [peca, getComputedStyle(peca, '::before')];
      if (linha.content === 'none') throw new Error('sem a linha');
      const traco = parseFloat(getComputedStyle(trilho).borderRightWidth);
      const ponta = dono.getBoundingClientRect().right + parseFloat(linha.width);
      return trilho.getBoundingClientRect().right - traco / 2 - ponta;
    });

  test('a peça sai ligada, e a linha chega ao trilho em todas as larguras (R-36)', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/`);
    await expect(secao(page).locator('.experiencia-impressora')).toHaveAttribute(
      'data-estado',
      'ligada',
    );
    for (const width of doProjeto<readonly number[]>(LARGURAS)) {
      await page.setViewportSize({ width, height: 720 });

      expect(Math.abs(await daLinhaAoTrilho(page)), `${width} px`).toBeLessThanOrEqual(2);
    }
  });

  test('controle: acusa a linha que para antes do trilho', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '.experiencia-impressora::before, .experiencia-eixo::after { width: 4px !important }',
    );

    expect(await daLinhaAoTrilho(page)).toBeGreaterThan(2);
  });
});

test.describe('acessibilidade da seção', () => {
  test.use({ reducedMotion: 'reduce' });

  // No alto contraste, os fundos somem, as bordas passam à cor do texto do sistema e o SVG não troca
  // de cor sozinho. Devolve o que deixa de aparecer: o desenho fora da cor do texto do sistema, o rolo
  // com o papel fora da cor do fundo (o branco do tema escuro sumiria no creme), a caixa
  // sem borda, a forma do nível igual à do outro e o picote sem a tinta. A cor das bordas não entra: o
  // WebKit emula a consulta de alto contraste sem trocar a cor delas.
  const apagados = (pagina: Page) =>
    secao(pagina).evaluate((raiz) => {
      const prova = document.createElement('p');
      prova.style.color = 'CanvasText';
      raiz.append(prova);
      const doSistema = getComputedStyle(prova).color;
      prova.style.color = 'Canvas';
      const doFundo = getComputedStyle(prova).color;
      prova.remove();
      const estilo = (seletor: string) => {
        const elemento = raiz.querySelector(seletor);
        if (!elemento) throw new Error(`sem ${seletor}`);
        return getComputedStyle(elemento);
      };
      const temBorda = (qual: CSSStyleDeclaration) =>
        qual.borderLeftStyle !== 'none' && parseFloat(qual.borderLeftWidth) > 0;
      const quadrado = estilo('[data-nivel="desenvolvimento"] .experiencia-forma');
      const circulo = estilo('[data-nivel="suporte"] .experiencia-forma');
      const visiveis = {
        rolo:
          estilo('.rolo').stroke === doSistema &&
          ['.rolo-papel', '.rolo-eixo'].every((parte) => estilo(parte).fill === doFundo) &&
          ['.rolo-ok', '.rolo-atencao', '.rolo-erro'].every(
            (marca) => estilo(marca).fill === doSistema,
          ),
        selo: estilo('.experiencia-selo').stroke === doSistema,
        cabo: estilo('.experiencia-cabo').stroke === doSistema,
        fenda: temBorda(estilo('.experiencia-fenda')),
        papel: temBorda(estilo('.experiencia-papel')),
        picote: estilo('.experiencia-picote').backgroundImage.includes(doSistema),
        nivel:
          temBorda(quadrado) &&
          temBorda(circulo) &&
          quadrado.borderTopLeftRadius !== circulo.borderTopLeftRadius,
      };
      return Object.entries(visiveis)
        .filter(([, visivel]) => !visivel)
        .map(([nome]) => nome);
    });

  test('no alto contraste, o papel, a impressora e a forma do nível continuam à vista', async ({
    page,
  }) => {
    await page.emulateMedia({
      forcedColors: 'active',
      colorScheme: doProjeto({ celular: 'dark', tablet: 'light', desktop: 'dark' } as const),
    });
    await page.goto(`${site()}/pt/`);

    expect(await apagados(page)).toEqual([]);
  });

  test('controle: acusa o picote e o nível sem a cor do sistema', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.experiencia-picote { background: none !important }');
    await acrescentarRegra(page, '.experiencia-forma { border-radius: 0 !important }');

    expect(await apagados(page)).toEqual(['picote', 'nivel']);
  });

  const analisar = async (pagina: Page) =>
    (await new AxeBuilder({ page: pagina }).include(SECAO).withTags(TAGS_DO_AXE).analyze())
      .violations;

  for (const estado of Object.keys(ESTADOS) as Estado[])
    test(`o axe não acusa nada: ${estado}`, async ({ page }) => {
      await abrirNoEstado(
        page,
        estado,
        doProjeto({ celular: '/pt/', tablet: '/en/', desktop: '/pt/' }),
      );

      expect(await analisar(page)).toEqual([]);
    });

  test('controle: o axe acusa a descrição sem contraste', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await expect(secao(page).getByRole('article')).toHaveCount(2);
    await acrescentarRegra(page, '.experiencia-descricao { color: var(--superficie-peca) }');

    expect((await analisar(page)).map(({ id }) => id)).toContain('color-contrast');
  });
});

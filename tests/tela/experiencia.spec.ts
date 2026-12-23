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

// O que esconde texto sem mudar a posição das letras, e que o toBeVisible() não percebe: a caixa que
// corta ou rola por dentro, o recorte, a máscara e a transparência.
const esconderijos = (pagina: Page) =>
  secao(pagina).evaluate((raiz) =>
    [raiz, ...raiz.querySelectorAll('*')]
      .filter((parte) => !parte.closest('svg'))
      .flatMap((parte) => {
        const estilo = getComputedStyle(parte);
        const nome = parte.className || parte.tagName;
        return [
          [estilo.overflowX !== 'visible' || estilo.overflowY !== 'visible', 'corte'],
          [estilo.clipPath !== 'none', 'recorte'],
          [estilo.maskImage !== 'none', 'máscara'],
          [Number(estilo.opacity) < 1, 'transparência'],
        ].flatMap(([esconde, como]) => (esconde ? [`${nome}: ${como}`] : []));
      }),
  );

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
    expect(await esconderijos(pagina)).toEqual([]);
  }

  test('controle: acusa o papel recortado, mascarado ou transparente', async ({ page }) => {
    const [regra, como] = doProjeto({
      celular: ['clip-path: inset(0 0 100% 0)', 'recorte'],
      tablet: ['mask-image: linear-gradient(transparent, transparent)', 'máscara'],
      desktop: ['opacity: 0', 'transparência'],
    } as const);
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, `.experiencia-papel { ${regra} }`);

    expect(await esconderijos(page)).toEqual([`experiencia-papel: ${como}`]);
  });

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
    const [estado, caminho, titulo, frase, cargos] = doProjeto({
      celular: [
        'das fixtures',
        '/pt/',
        'Experiência',
        'Cada trabalho é um registro.',
        ['Desenvolvedora fictícia', 'Suporte fictício'],
      ],
      tablet: [
        'das fixtures',
        '/en/',
        'Experience',
        'Each job is a log entry.',
        ['Sample developer', 'Sample support role'],
      ],
      desktop: [
        'um registro só, com o mínimo',
        '/pt/',
        'Experiência',
        'Cada trabalho é um registro.',
        ['Suporte fictício'],
      ],
    } as const);
    await abrirNoEstado(page, estado, caminho);

    await expect(secao(page)).toMatchAriaSnapshot(
      [
        `- region "${titulo}":`,
        `  - heading "${titulo}" [level=2]`,
        `  - paragraph: ${frase}`,
        '  - list:',
        ...cargos.flatMap((cargo) => ['    - listitem:', `      - article "${cargo}"`]),
      ].join('\n'),
    );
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
        '.experiencia-bot, .experiencia-impressora, .experiencia-cabo, .experiencia-eixo, .experiencia-rolo, .experiencia-fenda, .experiencia-led, .experiencia-forma, .experiencia-picote, .experiencia-selo',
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

// Os desenhos com caixa e à vista, pelo nome, em ordem alfabética.
const desenhosNaTela = (pagina: Page) =>
  secao(pagina).evaluate((raiz) =>
    [
      'bot',
      'cabo',
      'eixo',
      'fenda',
      'forma',
      'impressora',
      'led',
      'picote',
      'rolo',
      'selo',
    ].flatMap((nome) =>
      [...raiz.querySelectorAll(`.experiencia-${nome}`)]
        .filter((desenho) => {
          const { width, height } = desenho.getBoundingClientRect();
          const { visibility, opacity } = getComputedStyle(desenho);
          return width > 0 && height > 0 && visibility === 'visible' && Number(opacity) > 0;
        })
        .map(() => nome),
    ),
  );

// O cabo e o eixo só existem a partir de 1024 px, e cada registro tem a forma do nível dele.
const desenhosEsperados = (largura: number, registros: number) => [
  'bot',
  ...(largura >= 1024 ? ['cabo', 'eixo'] : []),
  'fenda',
  ...Array.from({ length: registros }, () => 'forma'),
  'impressora',
  'led',
  'picote',
  'rolo',
  'selo',
];

test.describe('desenho da seção (3A)', () => {
  for (const estado of Object.keys(ESTADOS) as Estado[])
    test(`${estado}: nada se cobre, sai do papel nem é cortado, com a letra em 16, 20 e 32 px`, async ({
      page,
    }) => {
      await abrirNoEstado(page, estado);
      for (const raiz of LETRAS) {
        await mudarALetra(page, raiz);
        for (const width of doProjeto<readonly number[]>(LARGURAS)) {
          await page.setViewportSize({ width, height: 720 });

          expect(await defeitos(page), `${width} px, letra ${raiz}`).toEqual([]);
          expect(await esconderijos(page), `${width} px, letra ${raiz}`).toEqual([]);
          expect(await desenhosNaTela(page), `${width} px, letra ${raiz}`).toEqual(
            desenhosEsperados(width, ESTADOS[estado].quantos),
          );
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
    expect(await esconderijos(page)).toEqual(['experiencia-papel: corte']);
  });

  test('controle: acusa um texto em cima do outro', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.experiencia-texto { grid-area: cargo; margin-top: 0 }');

    expect(await defeitos(page)).toContain('Desenvolvedora fictícia × Freelance');
  });

  test('controle: acusa o desenho que some', async ({ page }) => {
    const [some, regra] = doProjeto({
      celular: ['led', 'display: none'],
      tablet: ['picote', 'height: 0'],
      desktop: ['cabo', 'visibility: hidden'],
    } as const);
    await page.goto(`${site()}/pt/`);
    const antes = await desenhosNaTela(page);
    await acrescentarRegra(page, `.experiencia-${some} { ${regra} !important }`);

    expect(antes).toContain(some);
    expect(await desenhosNaTela(page)).toEqual(antes.filter((nome) => nome !== some));
  });

  test('controle: acusa a Revisão no ar', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.experiencia-bot { margin-bottom: 0 !important }');

    expect(await dosPesAoApoio(page)).toBeGreaterThan(1);
  });

  const lugaresDoNivel = (pagina: Page) =>
    secao(pagina)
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

  // Como nas telas: em 360, o nível em cima do cargo; em 768 e 1280, na mesma linha.
  test('o nível é a primeira linha do registro, no lugar do desenho', async ({ page }) => {
    await page.goto(`${site()}/pt/`);

    const lugar = doProjeto({
      celular: 'em cima',
      tablet: 'na mesma linha',
      desktop: 'na mesma linha',
    });
    expect(await lugaresDoNivel(page)).toEqual([lugar, lugar]);
  });

  test('controle: acusa o nível abaixo do cargo', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.experiencia-lado { position: relative; top: 6rem }');

    expect(await lugaresDoNivel(page)).toEqual(['fora do lugar', 'fora do lugar']);
  });

  // Os vãos, em px, de um registro sem período, vínculo e empresa. Lado a lado, o nível e o cargo
  // começam juntos, e a conta do primeiro dá negativo.
  const vaosDoMinimo = (pagina: Page) =>
    secao(pagina)
      .getByRole('article')
      .evaluate((artigo) => {
        const caixa = (seletor: string) => {
          const achada = artigo.querySelector(seletor)?.getBoundingClientRect();
          if (!achada) throw new Error(`sem ${seletor}`);
          return achada;
        };
        const cargo = caixa('h3');
        return {
          doNivelAoCargo: cargo.top - caixa('[data-nivel]').bottom,
          doCargoADescricao: caixa('.experiencia-descricao').top - cargo.bottom,
        };
      });

  test('sem período, vínculo e empresa, o resto sobe e não sobra buraco', async ({ page }) => {
    await abrirNoEstado(page, 'um registro só, com o mínimo');
    const vaos = await vaosDoMinimo(page);

    expect(vaos.doNivelAoCargo).toBeLessThanOrEqual(8);
    expect(vaos.doCargoADescricao).toBeLessThanOrEqual(8);
  });

  test('controle: acusa o buraco', async ({ page }) => {
    const [regra, onde] = doProjeto({
      celular: ['.experiencia-nivel { margin-bottom: 1rem }', 'doNivelAoCargo'],
      tablet: ['.experiencia-texto { margin-top: 1.5rem }', 'doCargoADescricao'],
      desktop: ['.experiencia-descricao { margin-top: 1rem }', 'doCargoADescricao'],
    } as const);
    await abrirNoEstado(page, 'um registro só, com o mínimo');
    await acrescentarRegra(page, regra);

    expect((await vaosDoMinimo(page))[onde]).toBeGreaterThan(8);
  });

  // Com o papel estreito para a letra, o selo sai do lado do cargo, que fica com a largura toda.
  test('o selo fica ao lado do cargo e, no papel estreito, embaixo do texto', async ({ page }) => {
    const [width, raiz, lugar] = doProjeto({
      celular: [320, '32px', 'embaixo do texto'],
      tablet: [768, '32px', 'ao lado do cargo'],
      desktop: [1024, '16px', 'ao lado do cargo'],
    } as const);
    await page.setViewportSize({ width, height: 720 });
    await page.goto(`${site()}/pt/`);
    await mudarALetra(page, raiz);
    const achado = await secao(page)
      .getByRole('article')
      .last()
      .evaluate((artigo) => {
        const caixa = (seletor: string) => artigo.querySelector(seletor)?.getBoundingClientRect();
        const [selo, cargo, texto] = [
          caixa('.experiencia-selo'),
          caixa('h3'),
          caixa('.experiencia-texto'),
        ];
        if (!selo || !cargo || !texto) throw new Error('faltou o selo, o cargo ou o texto');
        if (selo.top >= texto.bottom) return 'embaixo do texto';
        return selo.left >= cargo.right ? 'ao lado do cargo' : 'fora do lugar';
      });

    expect(achado).toBe(lugar);
  });

  // O que falta para a peça estar ligada: a linha à vista, até o meio do trilho, saindo da impressora
  // ou, a partir de 1024 px, do eixo; e ali, o cabo da impressora ao eixo. A folga é de 2 px.
  const pontasSoltas = (pagina: Page) =>
    secao(pagina).evaluate((raiz) => {
      const eixo = raiz.querySelector('.experiencia-eixo');
      const peca = raiz.querySelector('.experiencia-impressora');
      const cabo = raiz.querySelector('.experiencia-cabo');
      const trilho = document.querySelector('main [data-trilho]');
      if (!eixo || !peca || !cabo || !trilho)
        throw new Error('faltou o eixo, a impressora, o cabo ou o trilho');
      const comEixo = eixo.getClientRects().length > 0;
      const dono = comEixo ? eixo : peca;
      const linha = getComputedStyle(dono, comEixo ? '::after' : '::before');
      const traco = parseFloat(getComputedStyle(trilho).borderRightWidth);
      const ponta = dono.getBoundingClientRect().right + parseFloat(linha.width);
      const meio = trilho.getBoundingClientRect().right - traco / 2;
      const aVista =
        linha.content !== 'none' &&
        linha.borderTopStyle === 'solid' &&
        parseFloat(linha.borderTopWidth) > 0 &&
        linha.borderTopColor !== 'rgba(0, 0, 0, 0)';
      const { left, right } = cabo.getBoundingClientRect();
      return [
        ...(aVista ? [] : ['a linha não aparece']),
        ...(Math.abs(meio - ponta) <= 2 ? [] : ['a linha não chega ao trilho']),
        ...(!comEixo ||
        (Math.abs(left - peca.getBoundingClientRect().right) <= 2 &&
          Math.abs(right - eixo.getBoundingClientRect().left) <= 2)
          ? []
          : ['o cabo não liga a impressora ao eixo']),
      ];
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

      expect(await pontasSoltas(page), `${width} px`).toEqual([]);
    }
  });

  test('controle: acusa a linha curta, a apagada e o cabo solto', async ({ page }) => {
    const [regra, acusado] = doProjeto({
      celular: ['.experiencia-impressora::before { width: 4px }', 'a linha não chega ao trilho'],
      tablet: [
        '.experiencia-impressora::before { border-color: transparent }',
        'a linha não aparece',
      ],
      desktop: ['.experiencia-cabo { width: 4px }', 'o cabo não liga a impressora ao eixo'],
    } as const);
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, regra);

    expect(await pontasSoltas(page)).toEqual([acusado]);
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
      const segundo = raiz.querySelector('.experiencia-registro + .experiencia-registro');
      if (!segundo) throw new Error('sem o segundo registro');
      const dobra = getComputedStyle(segundo, '::before');
      const temBorda = (qual: CSSStyleDeclaration) =>
        qual.borderLeftStyle !== 'none' && parseFloat(qual.borderLeftWidth) > 0;
      const quadrado = estilo('[data-nivel="desenvolvimento"] .experiencia-forma');
      const circulo = estilo('[data-nivel="suporte"] .experiencia-forma');
      const visiveis = {
        rolo:
          ['.rolo', '.rolo-linha'].every((parte) => estilo(parte).stroke === doSistema) &&
          ['.rolo-papel', '.rolo-eixo'].every((parte) => estilo(parte).fill === doFundo) &&
          ['.rolo-ok', '.rolo-atencao', '.rolo-erro'].every(
            (marca) => estilo(marca).fill === doSistema,
          ),
        selo: estilo('.experiencia-selo').stroke === doSistema,
        cabo: estilo('.experiencia-cabo').stroke === doSistema,
        fenda: temBorda(estilo('.experiencia-fenda')),
        papel: temBorda(estilo('.experiencia-papel')),
        dobra: dobra.borderTopStyle === 'dashed' && parseFloat(dobra.borderTopWidth) > 0,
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

  // Os textos que saem das cores do sistema ou ficam da cor do fundo.
  const textosPerdidos = (pagina: Page) =>
    secao(pagina)
      .locator('h2, h3, p, .experiencia-rotulo')
      .evaluateAll((textos) => {
        const fundoDe = (elemento: Element | null): string => {
          if (!elemento) throw new Error('a página não tem fundo');
          const { backgroundColor } = getComputedStyle(elemento);
          return backgroundColor === 'rgba(0, 0, 0, 0)'
            ? fundoDe(elemento.parentElement)
            : backgroundColor;
        };
        return textos
          .filter((texto) => {
            const { color, forcedColorAdjust } = getComputedStyle(texto);
            return forcedColorAdjust === 'none' || color === fundoDe(texto);
          })
          .map((texto) => texto.textContent);
      });

  test('no alto contraste, os textos, o papel, a impressora e a forma do nível continuam à vista', async ({
    page,
  }) => {
    await page.emulateMedia({
      forcedColors: 'active',
      colorScheme: doProjeto({ celular: 'dark', tablet: 'light', desktop: 'dark' } as const),
    });
    await page.goto(`${site()}/pt/`);

    expect(await textosPerdidos(page)).toEqual([]);
    expect(await apagados(page)).toEqual([]);
  });

  // O WebKit não tem forced-color-adjust: ali, a prova é o texto da cor do fundo.
  test('controle: no alto contraste, acusa o texto fora das cores do sistema', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      test.info().project.name.startsWith('webkit')
        ? '.experiencia-registro:last-child .experiencia-descricao { color: var(--superficie-pagina) }'
        : '.experiencia-registro:last-child .experiencia-descricao { forced-color-adjust: none }',
    );

    expect(await textosPerdidos(page)).toHaveLength(1);
  });

  test('controle: acusa a dobra, o picote e o nível apagados', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(page, '.experiencia-picote { background: none !important }');
    await acrescentarRegra(page, '.experiencia-forma { border-radius: 0 !important }');
    await acrescentarRegra(page, '.experiencia-registro::before { border: 0 !important }');

    expect(await apagados(page)).toEqual(['dobra', 'picote', 'nivel']);
  });

  // O contraste que o axe não consegue medir (um texto sobre um degradê, por exemplo) também conta:
  // sem isso, um registro inteiro ficaria sem medida.
  const analisar = async (pagina: Page) => {
    const { violations, incomplete } = await new AxeBuilder({ page: pagina })
      .include(SECAO)
      .withTags(TAGS_DO_AXE)
      .analyze();
    const emLinhas = (achados: typeof violations, como: string) =>
      achados.flatMap(({ id, nodes }) => nodes.map(({ target }) => `${como}: ${id} ${target}`));
    return [
      ...emLinhas(violations, 'violação'),
      ...emLinhas(
        incomplete.filter(({ id }) => id === 'color-contrast'),
        'sem medida',
      ),
    ];
  };

  for (const estado of Object.keys(ESTADOS) as Estado[])
    test(`o axe não acusa nada: ${estado}`, async ({ page }) => {
      await abrirNoEstado(
        page,
        estado,
        doProjeto({ celular: '/pt/', tablet: '/en/', desktop: '/pt/' }),
      );

      expect(await analisar(page)).toEqual([]);
    });

  test('controle: o axe acusa a descrição sem contraste, em qualquer registro', async ({
    page,
  }) => {
    const [estado, qual] = doProjeto({
      celular: ['das fixtures', 1],
      tablet: ['das fixtures', 2],
      desktop: ['cinco registros, com os textos no limite', 4],
    } as const);
    await abrirNoEstado(page, estado);
    await acrescentarRegra(
      page,
      `.experiencia-registro:nth-child(${qual}) .experiencia-descricao { color: var(--superficie-peca) }`,
    );
    const achados = await analisar(page);

    expect(achados).toHaveLength(1);
    expect(achados[0]).toContain('violação: color-contrast');
  });

  // Um degradê atrás do texto: o axe não mede, e o teste não pode passar calado.
  test('controle: acusa o contraste que o axe não mede', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await acrescentarRegra(
      page,
      '.experiencia-registro:last-child { background: linear-gradient(#fff, #eee) }',
    );

    expect((await analisar(page)).join()).toContain('sem medida: color-contrast');
  });
});

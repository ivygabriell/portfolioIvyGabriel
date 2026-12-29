// Os critérios [auto] do R-02 e do R-30 no navegador, nos nove projetos, com e sem
// JavaScript. O texto de cada idioma é conferido no HTML gerado, em
// src/idiomas/paginas.test.tsx; a tradução que falta, em src/conteudo/validar.test.ts; e os
// endereços maliciosos, em tests/seguranca/redirecionamentos.spec.ts.
// "Sem JavaScript" é como em tests/tela/acessibilidade.spec.ts: os scripts do site chegam
// vazios. Desligar o JavaScript do navegador também desligaria a guarda, que roda na página.
import type { Page, Request } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');

// Os scripts do site respondem vazios, pelo tipo do pedido. Devolve os que a página pediu,
// para o teste provar que ela pediu o do idioma e que ele não rodou.
async function semJavaScript(pagina: Page): Promise<string[]> {
  const bloqueados: string[] = [];
  await pagina.route(`${site()}/**`, (rota) => {
    if (rota.request().resourceType() !== 'script') return rota.fallback();
    bloqueados.push(new URL(rota.request().url()).pathname);
    return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });
  return bloqueados;
}

// Só o início tem uma ilha, o menu: a raiz e as 404 pedem só o script do idioma.
const SCRIPT_DO_IDIOMA = expect.stringMatching(/^\/assets\/idioma-[\w-]+\.js$/);
const SO_O_DO_IDIOMA = [SCRIPT_DO_IDIOMA];
const SCRIPTS_DO_INICIO = [expect.stringMatching(/^\/assets\/ilhas-[\w-]+\.js$/), SCRIPT_DO_IDIOMA];

test.describe('a raiz leva ao idioma do navegador (R-02)', () => {
  for (const [locale, destino] of [
    ['pt-BR', '/pt/'],
    ['pt-PT', '/pt/'],
    ['en-US', '/en/'],
    ['fr-FR', '/en/'],
  ] as const) {
    test.describe(`com ${locale} como primeiro idioma`, () => {
      test.use({ locale });

      test(`vai para ${destino}`, async ({ page }) => {
        await page.goto(`${site()}/`);

        await expect(page).toHaveURL(`${site()}${destino}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      });
    });
  }

  // O destino é fixo (R-02): a âncora do endereço pedido não entra nele.
  test.describe(() => {
    test.use({ locale: 'en-US' });

    test('com uma âncora na raiz, vai ao início fixo, sem a âncora', async ({ page }) => {
      await page.goto(`${site()}/#//evil.com`);

      await expect(page).toHaveURL(`${site()}/en/`);
    });
  });
});

// A raiz que vai saltar não pede as fontes: o salto cancelaria os pedidos, e o Firefox escreve um
// erro no console para cada fonte cancelada (issue #153). A raiz que fica as usa.
test.describe('as fontes na raiz', () => {
  const FONTES = /\/fontes\/.+\.woff2$/;
  const FIGTREE = '/fontes/figtree/300-900.woff2';

  // A página que pediu a fonte, pelo referer: no Firefox, o pedido da página do idioma pode chegar
  // antes do aviso que troca a URL do quadro, que ainda diz / (#241). O pedido que vem do CSS leva o
  // endereço da folha de estilo, que é a mesma nas duas páginas: aí, vale o quadro. A página do
  // idioma pede a letra já no HTML (LetrasDoTexto.tsx); uma que ela só pedisse pelo CSS traria a
  // corrida de volta.
  function quemPediu(pedido: Request): string {
    const quadro = new URL(pedido.frame().url()).pathname;
    const referer = new URL(pedido.headers()['referer'] ?? quadro, site()).pathname;
    return referer.endsWith('.css') ? quadro : referer;
  }

  // As fontes que cada página pediu, pelo caminho da página.
  function anotarFontes(pagina: Page): string[] {
    const pedidas: string[] = [];
    pagina.on('request', (pedido) => {
      if (FONTES.test(pedido.url())) pedidas.push(quemPediu(pedido));
    });
    return pedidas;
  }

  // O script do idioma espera a raiz aparecer na tela, com as fontes atrasadas: é a ordem em que
  // o salto cancelava os pedidos. A guarda acusa o erro do Firefox no fim.
  test('a raiz que salta não pede nenhuma, mesmo com o salto atrasado', async ({ page }) => {
    const pedidas = anotarFontes(page);
    const { promise: solto, resolve: soltar } = Promise.withResolvers<true>();
    await page.route(/\/assets\/idioma-[\w-]+\.js$/, async (rota) => {
      await solto;
      await rota.fallback();
    });
    await page.route(FONTES, async (rota) => {
      await solto;
      await rota.fallback();
    });

    await page.goto(`${site()}/`, { waitUntil: 'commit' });
    await expect(page.getByRole('link', { name: 'English' })).toBeVisible();
    // A letra do sistema prova que o CSS já chegou: antes dele, nenhuma fonte seria pedida.
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /^system-ui/);
    expect(pedidas).toEqual([]);
    soltar(true);

    await expect(page).toHaveURL(/\/(pt|en)\/$/);
    await expect.poll(() => pedidas.length, 'fontes da página do idioma').toBeGreaterThan(0);
    expect(pedidas).not.toContain('/');
  });

  test('a raiz sem idioma no navegador fica, e pede as dela', async ({ page }) => {
    const pedidas = anotarFontes(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'languages', { get: () => [] });
    });

    await page.goto(`${site()}/`);

    await expect.poll(() => [...new Set(pedidas)], 'páginas que pediram fontes').toEqual(['/']);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /Figtree/);
    await expect(page.getByRole('link', { name: 'English' })).toHaveCSS('font-family', /Figtree/);
  });

  // Com o script do idioma vazio, a raiz nem salta nem pede fonte: o único pedido é o do caso.
  test.describe('de quem é o pedido', () => {
    let pedidas: string[] = [];
    test.beforeEach(async ({ page }) => {
      await semJavaScript(page);
      pedidas = anotarFontes(page);
      await page.goto(`${site()}/`, { waitUntil: 'load' });
      await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /^system-ui/);
      expect(pedidas).toEqual([]);
    });

    // O que o Firefox mostra na #241, sem depender da corrida: o quadro diz /, e o referer, /en/. Quem
    // imita o pedido é a própria raiz, com um fetch.
    test('o pedido da página do idioma é dela, mesmo com o quadro ainda na raiz', async ({
      page,
    }) => {
      await page.evaluate(async (fonte) => {
        await fetch(fonte, { referrer: '/en/', cache: 'no-store' });
      }, FIGTREE);

      await expect.poll(() => pedidas).toEqual(['/en/']);
    });

    test('controle: acusa a raiz que pede a fonte pelo CSS', async ({ page }) => {
      await page.evaluate(() => {
        document.documentElement.dataset.parada = '';
      });

      await expect.poll(() => pedidas).toEqual(['/']);
    });

    test('controle: acusa a raiz que pede a fonte por preload', async ({ page }) => {
      await page.evaluate((href) => {
        const pedido = document.createElement('link');
        Object.assign(pedido, { rel: 'preload', as: 'font', type: 'font/woff2', href });
        pedido.crossOrigin = 'anonymous';
        document.head.append(pedido);
      }, FIGTREE);

      await expect.poll(() => pedidas).toEqual(['/']);
    });
  });
});

test.describe('sem JavaScript', () => {
  test.use({ locale: 'en-US' });

  test('a raiz fica em português e mostra os links dos dois idiomas', async ({ page }) => {
    const bloqueados = await semJavaScript(page);
    await page.goto(`${site()}/`, { waitUntil: 'load' });

    expect(bloqueados).toEqual(SO_O_DO_IDIOMA);
    await expect(page).toHaveURL(`${site()}/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(`${site()}/en/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('o link do idioma leva ao início do outro idioma', async ({ page }) => {
    const bloqueados = await semJavaScript(page);
    await page.goto(`${site()}/pt/#projetos`, { waitUntil: 'load' });
    expect(bloqueados).toEqual(SCRIPTS_DO_INICIO);

    await page.getByRole('banner').getByRole('link', { name: 'English' }).click();

    await expect(page).toHaveURL(`${site()}/en/`);
  });

  test('/es leva a /pt/', async ({ page }) => {
    const bloqueados = await semJavaScript(page);
    await page.goto(`${site()}/es`, { waitUntil: 'load' });

    expect(bloqueados).toEqual(SCRIPTS_DO_INICIO);
    await expect(page).toHaveURL(`${site()}/pt/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });
});

// A seção na tela: a âncora aponta para ela (:target), o foco está nela e a página rolou até
// ela. Numa janela baixa, a página não cabe inteira, e o h1 do topo sai da tela.
async function afirmarASecaoNaTela(pagina: Page, ancora: string, titulo: string): Promise<void> {
  await expect(pagina.locator(':target')).toHaveAttribute('id', ancora);
  await expect(pagina.getByRole('heading', { name: titulo })).toBeFocused();
  await expect(pagina.getByRole('heading', { name: titulo })).toBeInViewport();
  await expect(pagina.getByRole('heading', { level: 1 })).not.toBeInViewport();
  await expect.poll(() => alturaNaTela(pagina, ancora), 'a seção no lugar da âncora').toBe(32);
}

// Os 32 px de respiro acima do título (base.css).
const alturaNaTela = (pagina: Page, id: string) =>
  pagina.evaluate(
    (id) => Math.round(document.getElementById(id)?.getBoundingClientRect().top ?? NaN),
    id,
  );

// O cabeçalho fica no alto, fora da tela: o click() da página escolhe o link sem rolar até ele, como
// o comando de voz e o leitor de tela. O do Playwright rolaria, e quem está no alto fica no alto.
const escolherSemRolar = (pagina: Page) =>
  pagina
    .getByRole('banner')
    .getByRole('link', { name: 'English' })
    .evaluate((link: HTMLAnchorElement) => link.click());

test.describe('trocar o idioma mantém a seção (R-02)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 300 });
  });

  test('no cabeçalho, /pt/#projetos leva a /en/#projetos, com a seção na tela', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/#projetos`);
    await expect(page.getByRole('heading', { name: 'Projetos' })).toBeInViewport();

    await escolherSemRolar(page);

    await expect(page).toHaveURL(`${site()}/en/#projetos`);
    await afirmarASecaoNaTela(page, 'projetos', 'Projects');
  });

  test('no rodapé, /en/#contato leva a /pt/#contato, com a seção na tela', async ({ page }) => {
    await page.goto(`${site()}/en/#contato`);

    await page.getByRole('contentinfo').getByRole('link', { name: 'Português' }).click();

    await expect(page).toHaveURL(`${site()}/pt/#contato`);
    await afirmarASecaoNaTela(page, 'contato', 'Contato');
  });

  // A ordem medida no Linux do CI (#168): a carga acaba antes do primeiro desenho, a página pede as
  // letras do site só depois dela, chega à seção com a letra de reserva, e as do site vêm por último.
  // Aqui, a página abre sem as letras do site até a carga, e a rede as segura até a chegada.
  async function segurarAsLetrasNaRede(pagina: Page): Promise<() => Promise<void>> {
    let soltar = () => {};
    const soltas = new Promise<void>((pronto) => (soltar = pronto));
    const pedidas: string[] = [];
    // Sem o pedido antecipado (LetrasDoTexto.tsx): com ele, a carga esperaria as letras seguras.
    await pagina.route(/\/(pt|en)\/$/, async (rota) => {
      const resposta = await rota.fetch();
      const html = await resposta.text();
      const semPedido = html.replace(/<link rel="preload"[^>]*as="font"[^>]*>/g, '');
      expect(semPedido, 'o HTML tinha o pedido antecipado').not.toBe(html);
      await rota.fulfill({ response: resposta, body: semPedido });
    });
    await pagina.route('**/fontes/**/*.woff2', async (rota) => {
      pedidas.push(rota.request().url());
      await soltas;
      await rota.fallback();
    });
    await pagina.addInitScript(() => {
      const LETRAS = ['--fonte-texto'];
      const tirar = () => {
        for (const letra of LETRAS) document.documentElement.style.setProperty(letra, 'serif');
      };
      // No Firefox o <html> já existe aqui; nos outros, ele ainda vai chegar.
      const espera = new MutationObserver(() => {
        espera.disconnect();
        tirar();
      });
      if (document.documentElement) tirar();
      else espera.observe(document, { childList: true });
      addEventListener(
        'load',
        () => {
          const semPedido = [...document.fonts].every((letra) => letra.status === 'unloaded');
          document.documentElement.dataset.letrasNaCarga = semPedido ? 'sem pedido' : 'pedidas';
          for (const letra of LETRAS) document.documentElement.style.removeProperty(letra);
          // A altura da linha do site não depende da letra. Aqui, depende: a troca das letras mexe
          // a página com qualquer conteúdo, e não só quando um parágrafo ganha ou perde uma linha.
          document.styleSheets[0]?.insertRule('body * { line-height: normal !important }');
        },
        { capture: true },
      );
    });
    return async () => {
      const altura = () => pagina.evaluate(() => document.documentElement.scrollHeight);
      await expect.poll(() => pedidas.length, 'a letra do site pedida').toBe(1);
      await expect(pagina.locator('html'), 'nenhuma letra pedida antes da carga').toHaveAttribute(
        'data-letras-na-carga',
        'sem pedido',
      );
      const antes = await altura();
      soltar();
      await pagina.evaluate(async () => {
        await document.fonts.ready;
      });
      expect(await altura(), 'as letras mudaram a altura da página').not.toBe(antes);
    };
  }

  test('as letras do site chegam depois da âncora, e a seção fica no lugar', async ({ page }) => {
    const soltarAsLetras = await segurarAsLetrasNaRede(page);
    await page.goto(`${site()}/pt/#contato`);
    await expect(page.getByRole('heading', { name: 'Contato' })).toBeFocused();

    await soltarAsLetras();

    await afirmarASecaoNaTela(page, 'contato', 'Contato');
  });

  test('quem já rolou a página fica onde está quando as letras chegam', async ({ page }) => {
    const soltarAsLetras = await segurarAsLetrasNaRede(page);
    await page.goto(`${site()}/pt/#contato`);
    await expect(page.getByRole('heading', { name: 'Contato' })).toBeFocused();
    // O botão do menu aparece quando o script das ilhas já rodou, e com ele os ouvintes do gesto.
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
    await page.mouse.move(180, 200);
    await page.mouse.wheel(0, -20_000);
    await expect.poll(() => page.evaluate(() => scrollY), 'a pessoa rolou ao topo').toBe(0);

    await soltarAsLetras();
    // A correção, se viesse, viria até o quadro seguinte.
    await page.evaluate(
      () => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))),
    );

    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('controle: acusa a seção que não existe no destino', async ({ page }) => {
    await page.goto(`${site()}/en/#nao-existe`);

    await expect(afirmarASecaoNaTela(page, 'nao-existe', 'Projects')).rejects.toThrow();
  });

  // Os Projetos, e não uma seção abaixo deles: eles encolhem ao carregar e mudam a chegada (#250).
  test('acompanha a seção escolhida depois de abrir a página', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => {
      location.hash = '#projetos';
    });
    const link = page.getByRole('banner').getByRole('link', { name: 'English' });
    // O hashchange chega numa tarefa à parte: espera o link acompanhar antes de clicar.
    await expect(link).toHaveAttribute('href', '/en/#projetos');
    // Com a página ainda andando, valeria a seção por onde ela passa.
    await expect(page.getByRole('heading', { name: 'Projetos' })).toBeInViewport();

    await escolherSemRolar(page);

    await expect(page).toHaveURL(`${site()}/en/#projetos`);
  });
});

// O que a pessoa faz: escolhe a seção no menu, rola com a roda e troca de idioma ou recarrega.
test.describe('depois de rolar, vale o que se vê (#247 e #239)', () => {
  const rolagem = (pagina: Page) => pagina.evaluate(() => Math.round(scrollY));
  const linkDoIngles = (pagina: Page) =>
    pagina.getByRole('contentinfo').getByRole('link', { name: 'English' });

  /** Espera a página parar: a mesma rolagem por 300 ms. O WebKit só a guarda para a recarga depois. */
  async function esperarParar(pagina: Page): Promise<void> {
    let antes = NaN;
    await expect
      .poll(
        async () => {
          const agora = await rolagem(pagina);
          const parou = agora === antes;
          antes = agora;
          return parou;
        },
        { intervals: [300] },
      )
      .toBe(true);
  }

  // Abaixo de 1000 px, a lista fica atrás do botão, que só existe com a ilha montada.
  // Sempre aos Projetos: eles encolhem ao montar, e a chegada às seções de baixo varia (#250).
  async function irAosProjetos(pagina: Page): Promise<void> {
    const cabecalho = pagina.getByRole('banner');
    if ((pagina.viewportSize()?.width ?? 0) < 1000)
      await cabecalho.getByRole('button', { name: 'Menu' }).click();
    await cabecalho.getByRole('link', { name: 'Projetos' }).click();
    await expect(pagina).toHaveURL(`${site()}/pt/#projetos`);
    await expect.poll(() => alturaNaTela(pagina, 'projetos'), 'chegou à seção').toBe(32);
    await esperarParar(pagina);
  }

  async function girarARoda(pagina: Page, quanto: number): Promise<void> {
    const { width, height } = pagina.viewportSize() ?? { width: 0, height: 0 };
    const antes = await rolagem(pagina);
    await pagina.mouse.move(width / 2, height / 2);
    await pagina.mouse.wheel(0, quanto);
    await expect.poll(() => rolagem(pagina), 'a roda rolou').not.toBe(antes);
    await esperarParar(pagina);
  }

  // A página muda de altura no caminho, e o fim dela também: gira até o link dizer que chegou.
  async function rolarAteOFim(pagina: Page): Promise<void> {
    const link = pagina.getByRole('contentinfo').getByRole('link', { name: 'English' });
    await expect
      .poll(
        async () => {
          await pagina.mouse.wheel(0, 30_000);
          await esperarParar(pagina);
          return link.getAttribute('href');
        },
        { timeout: 15_000 },
      )
      .toBe('/en/#contato');
  }

  // O site conta quadros para saber que a página parou: numa máquina lenta, ele pode demorar mais que o
  // esperarParar. Quem prova que ele já viu é o link.
  async function trocar(pagina: Page, onde: 'banner' | 'contentinfo', destino: string) {
    const link = pagina.getByRole(onde).getByRole('link', { name: 'English' });
    await expect(link).toHaveAttribute('href', destino);
    await link.click();
  }

  test('quem foi a uma seção e voltou ao alto fica no alto', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await irAosProjetos(page);
    await girarARoda(page, -30_000);
    expect(await rolagem(page)).toBe(0);

    await trocar(page, 'banner', '/en/');

    await expect(page).toHaveURL(`${site()}/en/`);
    await page.waitForLoadState('load');
    await esperarParar(page);
    expect(await rolagem(page)).toBe(0);
  });

  // O cabeçalho aparece antes de a página parar, e o clique não espera.
  test('quem voltou ao alto e clicou na hora fica no alto', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await rolarAteOFim(page);
    const link = page.getByRole('banner').getByRole('link', { name: 'English' });

    await link.evaluate((este: HTMLAnchorElement) => {
      scrollTo({ top: 0, behavior: 'instant' });
      este.click();
    });

    await expect(page).toHaveURL(`${site()}/en/`);
  });

  test('no meio de uma seção, sem âncora no endereço, chega ao começo dela', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await irAosProjetos(page);
    await girarARoda(page, 400);
    await expect(page).toHaveURL(`${site()}/pt/`);

    await escolherSemRolar(page);

    await expect(page).toHaveURL(`${site()}/en/#projetos`);
    await afirmarASecaoNaTela(page, 'projetos', 'Projects');
  });

  test('no rodapé, quem só rolou a página chega ao Contato', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await rolarAteOFim(page);

    await trocar(page, 'contentinfo', '/en/#contato');

    await expect(page).toHaveURL(`${site()}/en/#contato`);
    await afirmarASecaoNaTela(page, 'contato', 'Contact');
  });

  test('no rodapé, quem veio dos Projetos chega ao Contato', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await irAosProjetos(page);
    await rolarAteOFim(page);

    await trocar(page, 'contentinfo', '/en/#contato');

    await expect(page).toHaveURL(`${site()}/en/#contato`);
    await afirmarASecaoNaTela(page, 'contato', 'Contact');
  });

  // Nos Projetos: mais abaixo, a recarga ainda sai do lugar por outro motivo, a altura desta seção, que
  // muda quando a ilha dela monta.
  test('recarregar deixa a pessoa onde estava', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await irAosProjetos(page);
    await girarARoda(page, 400);
    const antes = await rolagem(page);
    expect(await alturaNaTela(page, 'projetos'), 'longe da âncora').toBeLessThan(-100);
    await expect(page).toHaveURL(`${site()}/pt/`);

    await page.reload();
    await expect.poll(() => rolagem(page), 'o navegador devolveu a rolagem').toBe(antes);
    await esperarParar(page);

    expect(await rolagem(page)).toBe(antes);
  });

  test('a seção que continua no lugar continua no endereço', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await irAosProjetos(page);

    await page.reload();
    await esperarParar(page);

    await expect(page).toHaveURL(`${site()}/pt/#projetos`);
    expect(await alturaNaTela(page, 'projetos')).toBe(32);
  });

  test('a seção sai do endereço sem mexer na página, e o Voltar leva ao alto', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await irAosProjetos(page);
    const entradas = await page.evaluate(() => history.length);
    await girarARoda(page, 400);
    const depois = await rolagem(page);

    await expect(page).toHaveURL(`${site()}/pt/`);
    expect(await page.evaluate(() => history.length)).toBe(entradas);
    expect(await rolagem(page)).toBe(depois);

    await page.goBack();
    // Ao alto, e não a 0: o clique no menu já pode ter rolado a página uns pixels.
    await expect(page.getByRole('banner'), 'o Voltar').toBeInViewport({ ratio: 0.5 });
    await expect(linkDoIngles(page), 'no alto').toHaveAttribute('href', '/en/');
    await page.goForward();
    await expect.poll(() => rolagem(page), 'o Avançar').toBe(depois);
    await expect(linkDoIngles(page), 'de volta à seção').toHaveAttribute('href', '/en/#projetos');
  });

  // Quem abre o link noutra aba, ou o copia, não passa pelo clique, que refaz a conta.
  test('de volta do outro idioma, o link leva à seção que se vê', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await irAosProjetos(page);
    await girarARoda(page, 400);
    const antes = await rolagem(page);
    await escolherSemRolar(page);
    await expect(page).toHaveURL(`${site()}/en/#projetos`);

    await page.goBack();
    await expect.poll(() => rolagem(page), 'o Voltar devolveu a rolagem').toBe(antes);

    await expect(linkDoIngles(page)).toHaveAttribute('href', '/en/#projetos');
  });

  test('o menu leva de novo à mesma seção', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await irAosProjetos(page);
    await girarARoda(page, -30_000);

    await irAosProjetos(page);
  });

  test('quem chegou com #contato e rolou até o alto não vê a abertura', async ({ page }) => {
    await page.goto(`${site()}/pt/#contato`);
    await expect.poll(() => alturaNaTela(page, 'contato')).toBe(32);

    await girarARoda(page, -30_000);

    await expect(page).toHaveURL(`${site()}/pt/`);
    // Pelo fim da animação: escondida ela fica também depois de passar inteira.
    const fim = await page
      .locator('.topo-abertura')
      .evaluate((tela) => Number(tela.getAnimations()[0]?.effect?.getComputedTiming().endTime));
    expect(fim, 'a abertura acaba antes de começar').toBeLessThanOrEqual(0);
  });
});

test.describe('página não encontrada (R-30)', () => {
  for (const comJavaScript of [true, false]) {
    test.describe(comJavaScript ? 'com JavaScript' : 'sem JavaScript', () => {
      let bloqueados: string[] = [];
      test.beforeEach(async ({ page }) => {
        bloqueados = comJavaScript ? [] : await semJavaScript(page);
      });
      // Na própria 404, antes de seguir o link: a página seguinte pede os scripts de novo.
      const afirmarOsScripts = () =>
        expect(bloqueados).toEqual(comJavaScript ? [] : SO_O_DO_IDIOMA);

      test('/pt/nao-existe responde 404 em português e leva ao início', async ({
        page,
        guarda,
      }) => {
        guarda.paginaNaoEncontrada(await page.goto(`${site()}/pt/nao-existe`));
        afirmarOsScripts();
        await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página não existe.');

        const voltar = page.getByRole('link', { name: 'Voltar ao início' });
        // O href, e não só o destino: um link para / também chegaria lá, pelo salto da raiz.
        await expect(voltar).toHaveAttribute('href', '/pt/');
        await voltar.click();

        await expect(page).toHaveURL(`${site()}/pt/`);
      });

      test('/en/does-not-exist responde 404 em inglês e leva ao início', async ({
        page,
        guarda,
      }) => {
        guarda.paginaNaoEncontrada(await page.goto(`${site()}/en/does-not-exist`));
        afirmarOsScripts();
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
          'This page does not exist.',
        );

        const voltar = page.getByRole('link', { name: 'Back to home' });
        // O href, e não só o destino: um link para / também chegaria lá, pelo salto da raiz.
        await expect(voltar).toHaveAttribute('href', '/en/');
        await voltar.click();

        await expect(page).toHaveURL(`${site()}/en/`);
      });
    });
  }
});

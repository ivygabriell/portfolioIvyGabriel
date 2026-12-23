// Os critérios [auto] do R-02 e do R-30 no navegador, nos nove projetos, com e sem
// JavaScript. O texto de cada idioma é conferido no HTML gerado, em
// src/idiomas/paginas.test.tsx; a tradução que falta, em src/conteudo/validar.test.ts; e os
// endereços maliciosos, em tests/seguranca/redirecionamentos.spec.ts.
// "Sem JavaScript" é como em tests/tela/acessibilidade.spec.ts: os scripts do site chegam
// vazios. Desligar o JavaScript do navegador também desligaria a guarda, que roda na página.
import type { Page } from '@playwright/test';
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
  await expect.poll(() => alturaNaTela(pagina, ancora), 'a seção no lugar da âncora').toBe(96);
}

// Os 96 px do desenho: 64 do cabeçalho e 32 de folga (base.css).
const alturaNaTela = (pagina: Page, id: string) =>
  pagina.evaluate(
    (id) => Math.round(document.getElementById(id)?.getBoundingClientRect().top ?? NaN),
    id,
  );

// Numa máquina ocupada ou numa rede lenta, a letra do site chega depois da rolagem até a âncora,
// e o texto acima da seção muda de altura (#168). Aqui a página abre com outra letra, bem mais
// larga, e o teste solta a do site quando a página já chegou à seção.
async function segurarALetraDoSite(pagina: Page): Promise<() => Promise<void>> {
  await pagina.addInitScript(() => {
    const vestir = () => {
      if (!document.documentElement) return;
      espera.disconnect();
      for (const letra of ['--fonte-nome', '--fonte-texto'])
        document.documentElement.style.setProperty(letra, 'monospace');
    };
    const espera = new MutationObserver(vestir);
    espera.observe(document, { childList: true });
    vestir();
  });
  return () =>
    pagina.evaluate(async () => {
      const altura = () => document.documentElement.scrollHeight;
      const antes = altura();
      for (const letra of ['--fonte-nome', '--fonte-texto'])
        document.documentElement.style.removeProperty(letra);
      // Ler a altura faz a página pedir as letras.
      altura();
      await document.fonts.ready;
      if (altura() === antes) throw new Error('a letra do site não mudou a altura da página');
    });
}

test.describe('trocar o idioma mantém a seção (R-02)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 300 });
  });

  test('no cabeçalho, /pt/#projetos leva a /en/#projetos, com a seção na tela', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/#projetos`);

    await page.getByRole('banner').getByRole('link', { name: 'English' }).click();

    await expect(page).toHaveURL(`${site()}/en/#projetos`);
    await afirmarASecaoNaTela(page, 'projetos', 'Projects');
  });

  test('no rodapé, /en/#contato leva a /pt/#contato, com a seção na tela', async ({ page }) => {
    await page.goto(`${site()}/en/#contato`);

    await page.getByRole('contentinfo').getByRole('link', { name: 'Português' }).click();

    await expect(page).toHaveURL(`${site()}/pt/#contato`);
    await afirmarASecaoNaTela(page, 'contato', 'Contato');
  });

  test('a letra do site chega depois da âncora, e a seção continua no lugar', async ({ page }) => {
    const soltarALetra = await segurarALetraDoSite(page);
    await page.goto(`${site()}/pt/#contato`);
    await afirmarASecaoNaTela(page, 'contato', 'Contato');

    await soltarALetra();

    await afirmarASecaoNaTela(page, 'contato', 'Contato');
  });

  // Numa máquina ocupada, a página chega à âncora depois da carga, quando o navegador já não corrige,
  // e a letra troca antes do primeiro aviso da rolagem. A chegada é na hora ou, com movimento, suave.
  for (const reducedMotion of ['reduce', 'no-preference'] as const)
    test(`a letra troca durante a chegada, e a seção fica no lugar (${reducedMotion})`, async ({
      page,
    }) => {
      await segurarALetraDoSite(page);
      await page.emulateMedia({ reducedMotion });
      await page.goto(`${site()}/pt/`, { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-carregada', '');
      const altura = () => page.evaluate(() => document.documentElement.scrollHeight);
      const antes = await altura();

      await page.evaluate(() => {
        const trocar = () => {
          for (const letra of ['--fonte-nome', '--fonte-texto'])
            document.documentElement.style.removeProperty(letra);
        };
        addEventListener('scroll', trocar, { capture: true, once: true });
        location.hash = '#contato';
      });

      await expect.poll(altura, 'a troca da letra mudou a altura').not.toBe(antes);
      await afirmarASecaoNaTela(page, 'contato', 'Contato');
    });

  test('quem já rolou a página fica onde está quando a letra do site chega', async ({ page }) => {
    const soltarALetra = await segurarALetraDoSite(page);
    await page.goto(`${site()}/pt/#contato`);
    await afirmarASecaoNaTela(page, 'contato', 'Contato');
    await page.evaluate(() => {
      scrollTo({ top: 0, behavior: 'instant' });
    });

    await soltarALetra();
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

  test('acompanha a seção escolhida depois de abrir a página', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => {
      location.hash = '#habilidades';
    });
    const link = page.getByRole('banner').getByRole('link', { name: 'English' });
    // O hashchange chega numa tarefa à parte: espera o link acompanhar antes de clicar.
    await expect(link).toHaveAttribute('href', '/en/#habilidades');

    await link.click();

    await expect(page).toHaveURL(`${site()}/en/#habilidades`);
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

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

const SCRIPTS_DA_PAGINA = [
  expect.stringMatching(/^\/assets\/ilhas-[\w-]+\.js$/),
  expect.stringMatching(/^\/assets\/idioma-[\w-]+\.js$/),
];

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
});

test.describe('sem JavaScript', () => {
  test.use({ locale: 'en-US' });

  test('a raiz fica em português e mostra os links dos dois idiomas', async ({ page }) => {
    const bloqueados = await semJavaScript(page);
    await page.goto(`${site()}/`, { waitUntil: 'load' });

    expect(bloqueados).toEqual(SCRIPTS_DA_PAGINA);
    await expect(page).toHaveURL(`${site()}/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(`${site()}/en/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('o link do idioma leva ao início do outro idioma', async ({ page }) => {
    const bloqueados = await semJavaScript(page);
    await page.goto(`${site()}/pt/#projetos`, { waitUntil: 'load' });
    expect(bloqueados).toEqual(SCRIPTS_DA_PAGINA);

    await page.getByRole('banner').getByRole('link', { name: 'English' }).click();

    await expect(page).toHaveURL(`${site()}/en/`);
  });

  test('/es leva a /pt/', async ({ page }) => {
    await semJavaScript(page);
    await page.goto(`${site()}/es`);

    await expect(page).toHaveURL(`${site()}/pt/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });
});

test.describe('trocar o idioma mantém a seção (R-02)', () => {
  test('no cabeçalho, /pt/#projetos leva a /en/#projetos, com a seção na tela', async ({
    page,
  }) => {
    await page.goto(`${site()}/pt/#projetos`);

    await page.getByRole('banner').getByRole('link', { name: 'English' }).click();

    await expect(page).toHaveURL(`${site()}/en/#projetos`);
    await expect(page.getByRole('heading', { name: 'Projects' })).toBeInViewport();
  });

  test('no rodapé, /en/#contato leva a /pt/#contato, com a seção na tela', async ({ page }) => {
    await page.goto(`${site()}/en/#contato`);

    await page.getByRole('contentinfo').getByRole('link', { name: 'Português' }).click();

    await expect(page).toHaveURL(`${site()}/pt/#contato`);
    await expect(page.getByRole('heading', { name: 'Contato' })).toBeInViewport();
  });

  test('acompanha a seção escolhida depois de abrir a página', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await page.evaluate(() => {
      location.hash = '#habilidades';
    });

    await page.getByRole('banner').getByRole('link', { name: 'English' }).click();

    await expect(page).toHaveURL(`${site()}/en/#habilidades`);
  });
});

test.describe('página não encontrada (R-30)', () => {
  for (const comJavaScript of [true, false]) {
    test.describe(comJavaScript ? 'com JavaScript' : 'sem JavaScript', () => {
      test.beforeEach(async ({ page }) => {
        if (!comJavaScript) await semJavaScript(page);
      });

      test('/pt/nao-existe responde 404 em português e leva ao início', async ({
        page,
        guarda,
      }) => {
        guarda.paginaNaoEncontrada(await page.goto(`${site()}/pt/nao-existe`));
        await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página não existe.');

        await page.getByRole('link', { name: 'Voltar ao início' }).click();

        await expect(page).toHaveURL(`${site()}/pt/`);
      });

      test('/en/does-not-exist responde 404 em inglês e leva ao início', async ({
        page,
        guarda,
      }) => {
        guarda.paginaNaoEncontrada(await page.goto(`${site()}/en/does-not-exist`));
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
          'This page does not exist.',
        );

        await page.getByRole('link', { name: 'Back to home' }).click();

        await expect(page).toHaveURL(`${site()}/en/`);
      });
    });
  }
});

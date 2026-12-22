// Prova de "Acessibilidade" (CONSTRAINTS.md): zero violações do axe, de qualquer gravidade,
// nas tags da meta, em cada endereço, nos três tamanhos, no Chromium (o playwright.config.ts
// tira este arquivo dos outros motores) e com movimento reduzido. Em / e sem JavaScript, os
// scripts do site chegam vazios, porque o axe não roda com o JavaScript desligado. Antes de
// cada análise, o teste afirma que a página está na tela. O menu aberto é analisado em 360 e
// 768. Os estados das seções (sem projetos, e-mail copiado e os outros) entram com as tarefas
// delas.
// Nenhuma regra fica desligada: sem disableRules(), exclude() nem include().
// https://playwright.dev/docs/accessibility-testing
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE as TAGS } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

test.use({ reducedMotion: 'reduce' });

// Antes de cada análise, o teste afirma que a página está com movimento reduzido.
async function analisar(pagina: Page) {
  const reduzido = await pagina.evaluate(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  expect(reduzido, 'movimento reduzido na página analisada').toBe(true);
  return new AxeBuilder({ page: pagina }).withTags(TAGS).analyze();
}

// Os scripts do site respondem vazios, pelo tipo do pedido e não pela extensão: a página
// fica como sem JavaScript, e o axe, que o Playwright injeta por fora da página, continua
// rodando. Devolve os scripts bloqueados, para o teste provar que a página pediu algum e
// que nenhum rodou.
async function bloquearScriptsDoSite(pagina: Page, site: string): Promise<string[]> {
  const bloqueados: string[] = [];
  await pagina.route(`${site}/**`, (rota) => {
    if (rota.request().resourceType() !== 'script') return rota.fallback();
    bloqueados.push(rota.request().url());
    return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });
  return bloqueados;
}

// O script das ilhas rodou: só ele põe o data-estado no menu.
async function afirmarOMenuMontado(pagina: Page): Promise<void> {
  await expect(pagina.locator('[data-ilha="menu"] [data-estado="fechado"]')).toBeVisible();
}

test.describe('com JavaScript', () => {
  // O h1 do início é o nome, que vem do conteúdo das fixtures (R-02): o mesmo nos dois
  // idiomas. O lang e o h2 da primeira seção dizem qual página está na tela.
  for (const [caminho, titulo, lang, secao] of [
    ['/pt/', 'Pessoa Fictícia', 'pt-BR', 'Projetos'],
    ['/en/', 'Pessoa Fictícia', 'en', 'Projects'],
  ] as const) {
    test(`${caminho} não tem violação do axe`, async ({ page }) => {
      await page.goto(`${enderecoDe('previa')}${caminho}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(secao);
      await afirmarOMenuMontado(page);

      expect((await analisar(page)).violations).toEqual([]);
    });
  }

  // Com o menu aberto, o botão diz "Fechar", e os links estão à vista.
  for (const [caminho, fechar, primeira] of [
    ['/pt/', 'Fechar', 'Projetos'],
    ['/en/', 'Close', 'Projects'],
  ] as const)
    for (const viewport of [
      { width: 360, height: 640 },
      { width: 768, height: 1024 },
    ])
      test(`${caminho} com o menu aberto em ${viewport.width} não tem violação do axe`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await page.goto(`${enderecoDe('previa')}${caminho}`);
        await page.getByRole('button', { name: 'Menu' }).click();
        await expect(page.getByRole('button', { name: fechar })).toHaveAttribute(
          'aria-expanded',
          'true',
        );
        await expect(page.getByRole('link', { name: primeira })).toBeVisible();

        expect((await analisar(page)).violations).toEqual([]);
      });

  for (const [caminho, titulo, lang] of [
    ['/nao-existe', 'Esta página não existe.', 'pt-BR'],
    ['/en/nao-existe', 'This page does not exist.', 'en'],
  ] as const) {
    test(`${caminho} (não encontrada) não tem violação do axe`, async ({ page, guarda }) => {
      guarda.paginaNaoEncontrada(await page.goto(`${enderecoDe('previa')}${caminho}`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      // Sem ilha: a página é a mesma com e sem JavaScript.
      await expect(page.locator('[data-ilha]')).toHaveCount(0);

      expect((await analisar(page)).violations).toEqual([]);
    });
  }
});

test.describe('sem JavaScript', () => {
  // O h1 é o nome nas três. O título da aba separa a raiz do início, e o lang separa os
  // dois idiomas.
  const IDIOMA = expect.stringMatching(/\/assets\/idioma-[\w-]+\.js$/);
  const ILHAS = expect.stringMatching(/\/assets\/ilhas-[\w-]+\.js$/);
  const ABA_DO_INICIO = 'Pessoa Fictícia · Full Stack Developer';
  for (const [caminho, titulo, lang, aba, scripts] of [
    ['/', 'Pessoa Fictícia', 'pt-BR', 'Pessoa Fictícia', [IDIOMA]],
    ['/pt/', 'Pessoa Fictícia', 'pt-BR', ABA_DO_INICIO, [ILHAS, IDIOMA]],
    ['/en/', 'Pessoa Fictícia', 'en', ABA_DO_INICIO, [ILHAS, IDIOMA]],
  ] as const) {
    test(`${caminho} não tem violação do axe`, async ({ page }) => {
      const bloqueados = await bloquearScriptsDoSite(page, enderecoDe('previa'));

      await page.goto(`${enderecoDe('previa')}${caminho}`, { waitUntil: 'load' });
      await expect(page).toHaveURL(`${enderecoDe('previa')}${caminho}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page).toHaveTitle(aba);
      // A página pediu o script do idioma (R-02) e, no início, o das ilhas, que chegaram
      // vazios: o botão do menu, que só o JavaScript monta, não está.
      expect(bloqueados).toEqual(scripts);
      await expect(page.locator('[data-ilha="menu"] [data-estado]')).toHaveCount(0);
      await expect(page.getByRole('button')).toHaveCount(0);

      expect((await analisar(page)).violations).toEqual([]);
    });
  }
});

test.describe('controle positivo', () => {
  // Em /pt/, que não salta: com JavaScript, a raiz vai ao idioma do navegador antes.
  test('sem o bloqueio, /pt/ monta a ilha', async ({ page }) => {
    await page.goto(`${enderecoDe('previa')}/pt/`, { waitUntil: 'load' });

    await expect(page).toHaveURL(`${enderecoDe('previa')}/pt/`);

    await afirmarOMenuMontado(page);
  });

  test('acusa um botão sem nome posto de propósito', async ({ page }) => {
    await page.goto(`${enderecoDe('previa')}/pt/`);
    await afirmarOMenuMontado(page);
    await page.evaluate(() => document.body.append(document.createElement('button')));

    const regras = (await analisar(page)).violations.map((violacao) => violacao.id);

    expect(regras).toEqual(['button-name']);
  });

  test('cada tag da meta escolhe regras que rodaram na página', async ({ page }) => {
    await page.goto(`${enderecoDe('previa')}/pt/`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const resultado = await analisar(page);
    const regras = [
      ...resultado.passes,
      ...resultado.violations,
      ...resultado.incomplete,
      ...resultado.inapplicable,
    ];

    expect(
      TAGS.filter((tag) => !regras.some((regra) => regra.tags.includes(tag))),
      'tags sem nenhuma regra',
    ).toEqual([]);
    expect(resultado.passes.length).toBeGreaterThan(0);
  });

  test('acusa a análise sem movimento reduzido', async ({ page }) => {
    await page.goto(`${enderecoDe('previa')}/pt/`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    await expect(analisar(page)).rejects.toThrow('movimento reduzido na página analisada');
  });

  test('o bloqueio pega um script sem a extensão .js', async ({ page }) => {
    const site = enderecoDe('previa');
    const bloqueados = await bloquearScriptsDoSite(page, site);
    await page.goto(`${site}/pt/`, { waitUntil: 'load' });

    await page.evaluate(
      (endereco) =>
        new Promise((pronto) => {
          const script = document.createElement('script');
          script.src = endereco;
          script.onload = pronto;
          script.onerror = pronto;
          document.head.append(script);
        }),
      `${site}/assets/sem-extensao`,
    );

    expect(bloqueados).toContainEqual(`${site}/assets/sem-extensao`);
  });

  test('o axe falha, e não passa, quando não consegue analisar', async ({ page }) => {
    await page.goto(`${enderecoDe('previa')}/pt/`);
    await page.close();

    await expect(analisar(page)).rejects.toThrow();
  });
});

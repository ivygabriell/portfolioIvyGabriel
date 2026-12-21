// Prova de "Acessibilidade" (CONSTRAINTS.md): zero violações do axe, de qualquer gravidade,
// nas tags da meta, em cada endereço, nos três tamanhos, no Chromium (o playwright.config.ts
// tira este arquivo dos outros motores) e com movimento reduzido. Em / e sem JavaScript, os
// scripts do site chegam vazios, porque o axe não roda com o JavaScript desligado. Antes de
// cada análise, o teste afirma que a página está na tela. Os estados das seções (menu
// aberto, sem projetos, e-mail copiado e os outros) entram com as tarefas delas.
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

test.describe('com JavaScript', () => {
  // O h1 do início é o nome, que vem do conteúdo das fixtures (R-02).
  for (const [caminho, titulo] of [
    ['/pt/', 'Pessoa Fictícia'],
    ['/en/', 'Pessoa Fictícia'],
  ] as const) {
    test(`${caminho} não tem violação do axe`, async ({ page }) => {
      await page.goto(`${enderecoDe('previa')}${caminho}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
      await expect(page.getByRole('button', { name: 'Ilha de prova' })).toBeVisible();

      expect((await analisar(page)).violations).toEqual([]);
    });
  }

  for (const [caminho, titulo] of [
    ['/nao-existe', 'Esta página não existe.'],
    ['/en/nao-existe', 'This page does not exist.'],
  ] as const) {
    test(`${caminho} (não encontrada) não tem violação do axe`, async ({ page, guarda }) => {
      guarda.paginaNaoEncontrada(await page.goto(`${enderecoDe('previa')}${caminho}`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
      await expect(page.getByRole('button', { name: 'Ilha de prova' })).toBeVisible();

      expect((await analisar(page)).violations).toEqual([]);
    });
  }
});

test.describe('sem JavaScript', () => {
  for (const [caminho, titulo] of [
    ['/', 'Pessoa Fictícia'],
    ['/pt/', 'Pessoa Fictícia'],
    ['/en/', 'Pessoa Fictícia'],
  ] as const) {
    test(`${caminho} não tem violação do axe`, async ({ page }) => {
      const bloqueados = await bloquearScriptsDoSite(page, enderecoDe('previa'));

      await page.goto(`${enderecoDe('previa')}${caminho}`, { waitUntil: 'load' });
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
      // A página pediu o script das ilhas e o do idioma (R-02), que chegaram vazios: a ilha,
      // que só o JavaScript monta, não está.
      expect(bloqueados).toEqual([
        expect.stringMatching(/\/assets\/ilhas-[\w-]+\.js$/),
        expect.stringMatching(/\/assets\/idioma-[\w-]+\.js$/),
      ]);
      await expect(page.getByRole('button', { name: 'Ilha de prova' })).toHaveCount(0);

      expect((await analisar(page)).violations).toEqual([]);
    });
  }
});

test.describe('controle positivo', () => {
  test('sem o bloqueio, o mesmo endereço monta a ilha', async ({ page }) => {
    await page.goto(`${enderecoDe('previa')}/`, { waitUntil: 'load' });

    await expect(page.getByRole('button', { name: 'Ilha de prova' })).toBeVisible();
  });

  test('acusa um botão sem nome posto de propósito', async ({ page }) => {
    await page.goto(`${enderecoDe('previa')}/pt/`);
    await expect(page.getByRole('button', { name: 'Ilha de prova' })).toBeVisible();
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

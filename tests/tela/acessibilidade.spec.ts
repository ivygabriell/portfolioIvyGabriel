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
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.use({ reducedMotion: 'reduce' });

function analisar(pagina: Page) {
  return new AxeBuilder({ page: pagina }).withTags(TAGS).analyze();
}

// Os scripts do site respondem vazios: a página fica como sem JavaScript, e o axe, que o
// Playwright injeta por fora da página, continua rodando. Devolve os scripts bloqueados,
// para o teste provar que a página pediu algum e que nenhum rodou.
async function bloquearScriptsDoSite(pagina: Page, site: string): Promise<string[]> {
  const bloqueados: string[] = [];
  await pagina.route(`${site}/**/*.js`, (rota) => {
    bloqueados.push(rota.request().url());
    return rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });
  return bloqueados;
}

test.describe('com JavaScript', () => {
  for (const [caminho, titulo] of [
    ['/pt/', 'Página de prova'],
    ['/en/', 'Test page'],
  ] as const) {
    test(`${caminho} não tem violação do axe`, async ({ page }) => {
      await page.goto(`${enderecoDe('previa')}${caminho}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
      await expect(page.getByRole('button', { name: 'Ilha de prova' })).toBeVisible();

      expect((await analisar(page)).violations).toEqual([]);
    });
  }

  for (const [caminho, titulo] of [
    ['/nao-existe', 'Prova da página não encontrada'],
    ['/en/nao-existe', 'Not found test page'],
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
    ['/', 'Página de prova'],
    ['/pt/', 'Página de prova'],
    ['/en/', 'Test page'],
  ] as const) {
    test(`${caminho} não tem violação do axe`, async ({ page }) => {
      const bloqueados = await bloquearScriptsDoSite(page, enderecoDe('previa'));

      await page.goto(`${enderecoDe('previa')}${caminho}`, { waitUntil: 'load' });
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
      // A página pediu o script das ilhas, que chegou vazio: a ilha, que só o JavaScript
      // monta, não está.
      expect(bloqueados).toEqual([expect.stringMatching(/\/assets\/ilhas-[\w-]+\.js$/)]);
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

  test('o axe falha, e não passa, quando não consegue analisar', async ({ page }) => {
    await page.goto(`${enderecoDe('previa')}/pt/`);
    await page.close();

    await expect(analisar(page)).rejects.toThrow();
  });
});

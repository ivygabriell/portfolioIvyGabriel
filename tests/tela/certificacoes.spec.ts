// A seção de certificações no navegador (R-19), com as fixtures: tudo à vista sem JavaScript, e
// nada que passe da tela com a letra em 16, 20 e 32 px. O HTML é conferido em
// src/secoes/certificacoes/Certificacoes.test.tsx.
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
const SECAO = 'section[aria-labelledby="certificacoes"]';

for (const [idioma, titulo, emissor, grupo] of [
  ['pt', 'Certificações', 'Escola Fictícia · 60 horas de cursos', 'Grupo'],
  ['en', 'Certifications', 'Escola Fictícia · 60 hours of courses', 'Group'],
] as const)
  test(`em /${idioma}/, sem JavaScript, o emissor, as horas e os temas ficam à vista`, async ({
    page,
  }) => {
    await page.route(`${site()}/**`, (rota) =>
      rota.request().resourceType() === 'script'
        ? rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
        : rota.fallback(),
    );
    await page.goto(`${site()}/${idioma}/`);
    const secao = page.locator(SECAO);

    await expect(secao.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
    const doEmissor = secao.getByRole('group', { name: emissor, exact: true });
    await expect(doEmissor).toBeVisible();
    for (const letra of ['A', 'B', 'C', 'D'])
      await expect(
        doEmissor.getByRole('list', { name: `${grupo} ${letra}`, exact: true }),
      ).toBeVisible();
    await expect(doEmissor.getByRole('listitem')).toHaveCount(15);
    for (const tema of await secao.getByRole('listitem').all()) await expect(tema).toBeVisible();
  });

test('uma palavra longa quebra dentro da seção', async ({ page }) => {
  await page.goto(`${site()}/pt/`);
  await page.locator(`${SECAO} li`).evaluateAll((temas) => {
    for (const tema of temas) tema.textContent = 'Infraestruturacomocodigo'.repeat(6);
  });

  for (const letra of ['16px', '20px', '32px']) {
    await page.evaluate((tamanho) => {
      document.documentElement.style.fontSize = tamanho;
    }, letra);
    const sobra = await page
      .locator(SECAO)
      .evaluate((secao) => secao.scrollWidth - secao.clientWidth);
    expect(sobra, `letra ${letra}`).toBe(0);
  }
});

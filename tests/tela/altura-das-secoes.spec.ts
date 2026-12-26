// Nenhuma seção muda de altura quando o arquivo dela chega (#261): o que vem depois sairia do lugar, e
// o menu pararia longe da seção escolhida. Projetos fica de fora, porque fecha os detalhes de propósito
// (src/secoes/projetos/escolha.ts); a chegada dele está em projetos.spec.ts.
import type { Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
const ARQUIVOS = /\/assets\/\w+\.ilha-[\w-]+\.js$/;
const SECOES = [
  'topo',
  'ecossistema',
  'quem-constroi',
  'habilidades',
  'experiencia',
  'sobre',
  'certificacoes',
  'contato',
  'rodape',
];

// Cada projeto mede as larguras perto da dele, com os dois lados da quebra de 1000 px.
const LARGURAS: Record<string, readonly number[]> = {
  celular: [360],
  tablet: [768, 1000],
  desktop: [1280, 1440],
};
function doProjeto(): readonly number[] {
  const larguras = LARGURAS[test.info().project.name.split('-')[1] ?? ''];
  if (!larguras) throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return larguras;
}

/** A altura de cada seção, em px. */
const alturas = (pagina: Page) =>
  pagina.evaluate(
    (secoes) =>
      Object.fromEntries(
        secoes.map((nome) => {
          const secao = document.querySelector(`[data-ilha="${nome}"]`)?.closest('section, footer');
          return [nome, Math.round(secao?.getBoundingClientRect().height ?? 0)];
        }),
      ),
    SECOES,
  );

/** Chega à seção, espera o arquivo dela rodar e dá ao React os quadros em que ele desenha. */
async function montar(pagina: Page, secao: string): Promise<void> {
  const lugar = pagina.locator(`[data-ilha="${secao}"]`);
  await lugar.evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await expect(lugar).toHaveAttribute('data-montada', '');
  await pagina.evaluate(async () => {
    for (let i = 0; i < 5; i += 1) await new Promise(requestAnimationFrame);
  });
}

test('nenhuma seção muda de altura quando o arquivo dela chega', async ({ page }) => {
  for (const width of doProjeto()) {
    await page.setViewportSize({ width, height: 720 });
    let soltar: () => void = () => undefined;
    const solto = new Promise<void>((pronto) => (soltar = pronto));
    await page.route(ARQUIVOS, async (rota) => {
      await solto;
      await rota.continue();
    });
    // Sem esperar o load: no Firefox, um import() sem resposta que começa antes dele o segura.
    await page.goto(`${site()}/pt/`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('banner')).toHaveCSS('display', 'flex');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(page.locator('main [data-montada]')).toHaveCount(0);
    const antes = await alturas(page);

    soltar();
    for (const secao of SECOES) await montar(page, secao);
    // Controle: a experiência já está no arranjo do navegador, com uma porta da vez.
    await expect(page.locator('[data-porta="da-vez"]')).toHaveCount(1);

    expect(Object.values(antes), `${width} px: toda seção tem altura`).not.toContain(0);
    expect(await alturas(page), `${width} px`).toEqual(antes);
    await page.unroute(ARQUIVOS);
  }
});

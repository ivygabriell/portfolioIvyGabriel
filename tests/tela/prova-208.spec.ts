// PROVA TEMPORÁRIA da #208: não entra no PR.
import type { Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
const lida = (p: Page) => p.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
async function abrir(p: Page) {
  await p.goto(`${site()}/pt/`);
  await expect(p.locator('nav[data-estado="fechado"]')).toHaveCount(1);
}
const suave = {
  antes: async (p: Page) => expect(await lida(p)).toBe('smooth'),
  depois: async (p: Page) => expect(p.locator('html')).toHaveCSS('scroll-behavior', 'smooth'),
};
const casos = {
  movimento: async (p: Page, v: 'antes' | 'depois') => {
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await suave[v](p);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    expect(await lida(p)).toBe('auto');
  },
  teclado: async (p: Page, v: 'antes' | 'depois') => {
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await suave[v](p);
    await p.keyboard.press('Shift');
    await p.getByRole('link', { name: 'Voltar ao topo' }).focus();
    expect(await lida(p)).toBe('auto');
  },
};
// A ordem da #168: as letras são pedidas só depois da carga, e a rede as demora 400 ms.
async function letrasAtrasadas(p: Page) {
  await p.route('**/fontes/**/*.woff2', async (rota) => {
    await new Promise((r) => setTimeout(r, 400));
    await rota.fallback();
  });
  await p.addInitScript(() => {
    const L = ['--fonte-nome', '--fonte-texto'];
    const tirar = () => L.forEach((l) => document.documentElement.style.setProperty(l, 'serif'));
    const o = new MutationObserver(() => (o.disconnect(), tirar()));
    if (document.documentElement) tirar();
    else o.observe(document, { childList: true });
    addEventListener('load', () => L.forEach((l) => document.documentElement.style.removeProperty(l)), { capture: true });
  });
}
const nuncaSuave = (p: Page) =>
  p.addInitScript(() => Object.defineProperty(document.fonts, 'ready', { value: new Promise(() => {}) }));
const sempreSuave = (p: Page) =>
  p.addInitScript(() => addEventListener('load', () => (document.documentElement.style.scrollBehavior = 'smooth')));

for (const v of ['antes', 'depois'] as const)
  for (const nome of ['movimento', 'teclado'] as const) {
    test(`${v} | ${nome} | normal`, async ({ page }) => { await abrir(page); await casos[nome](page, v); });
    test(`${v} | ${nome} | letras atrasadas`, async ({ page }) => { await letrasAtrasadas(page); await abrir(page); await casos[nome](page, v); });
    test(`${v} | ${nome} | defeito nunca suave`, async ({ page }) => { await nuncaSuave(page); await abrir(page); await casos[nome](page, v); });
    test(`${v} | ${nome} | defeito sempre suave`, async ({ page }) => { await sempreSuave(page); await abrir(page); await casos[nome](page, v); });
  }

// Quanto a marca demora depois da carga, sem nada provocado, e o que a leitura única veria.
test('intervalo', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { marca?: number };
    const o = new MutationObserver(() => {
      if (document.documentElement?.dataset.carregada === undefined) return;
      w.marca = performance.now(); o.disconnect();
    });
    o.observe(document, { subtree: true, childList: true, attributes: true });
  });
  await abrir(page);
  const ja = await lida(page);
  await page.waitForFunction(() => (window as unknown as { marca?: number }).marca);
  const ms = await page.evaluate(() => (window as unknown as { marca: number }).marca - performance.getEntriesByType('navigation')[0]!.toJSON().loadEventStart);
  console.log(`INTERVALO|${test.info().project.name}|${ms.toFixed(1)}|${ja}`);
});

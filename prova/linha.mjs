// Põe a linha do tempo nos dois casos de troca de idioma (#168).
import { readFileSync, writeFileSync } from 'node:fs';
const arq = 'tests/tela/idiomas.spec.ts';
let t = readFileSync(arq, 'utf8');
const troca = (de, para) => {
  if (t.split(de).length !== 2) throw new Error(`${arq}: ${de}`);
  t = t.replace(de, () => para);
};
troca("    await page.setViewportSize({ width: 360, height: 300 });\n", `    await page.setViewportSize({ width: 360, height: 300 });
    await page.addInitScript(() => {
      const L: unknown[] = ((window as unknown as { L: unknown[] }).L = []);
      const t = () => Math.round(performance.now());
      addEventListener('scroll', () => L.push([t(), 'rola', Math.round(scrollY)]), true);
      document.addEventListener('focusin', (e) => L.push([t(), 'foco', (e.target as Element).id]), true);
      addEventListener('load', () => L.push([t(), 'load']), true);
      document.fonts.addEventListener('loadingdone', () => L.push([t(), 'fontes']));
      addEventListener('DOMContentLoaded', () =>
        new ResizeObserver(() => {
          const alvo = document.querySelector(':target');
          L.push([t(), 'altura', document.documentElement.scrollHeight, Math.round(scrollY), Math.round(alvo?.getBoundingClientRect().top ?? NaN)]);
        }).observe(document.documentElement));
      const rolar = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (o) { L.push([t(), 'corrige', this.id]); rolar.call(this, o); };
    });
`);
troca("    await afirmarASecaoNaTela(page, 'projetos', 'Projects');\n", `    try {
      await afirmarASecaoNaTela(page, 'projetos', 'Projects');
    } finally {
      const L = await page.evaluate(() => JSON.stringify({
        top: Math.round(document.getElementById('projetos')!.getBoundingClientRect().top), y: Math.round(scrollY),
        L: (window as unknown as { L: unknown[] }).L,
        rede: performance.getEntriesByType('resource').map((r) => [r.name.split('/').slice(-2).join('/'), Math.round((r as PerformanceResourceTiming).responseEnd)]),
      }));
      await test.info().attach('linha', { body: L });
    }
`);
writeFileSync(arq, t);

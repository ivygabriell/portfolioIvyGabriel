// Põe a linha do tempo nos dois casos de troca de idioma (#168): quando as letras ficam prontas, e
// o que ainda chega ou muda de altura depois disso.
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
      const letras = () => [...document.fonts].map((f) => f.status[0]).join('');
      addEventListener('scroll', () => L.push([t(), 'rola', Math.round(scrollY)]), true);
      document.addEventListener('focusin', (e) => L.push([t(), 'foco', (e.target as Element).id]), true);
      addEventListener('load', () => {
        L.push([t(), 'load', document.fonts.status, letras()]);
        void document.fonts.ready.then(() => L.push([t(), 'pronta', document.fonts.status, letras()]));
      }, true);
      document.fonts.addEventListener('loading', () => L.push([t(), 'pede', letras()]));
      document.fonts.addEventListener('loadingdone', () => L.push([t(), 'fontes', letras()]));
      addEventListener('DOMContentLoaded', () =>
        new ResizeObserver(() => {
          const alvo = document.querySelector(':target');
          L.push([t(), 'altura', document.documentElement.scrollHeight, Math.round(scrollY), Math.round(alvo?.getBoundingClientRect().top ?? NaN)]);
        }).observe(document.documentElement));
      const rolar = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (o) { L.push([t(), 'corrige', this.id]); rolar.call(this, o); };
    });
`);
for (const [id, titulo] of [['projetos', 'Projects'], ['contato', 'Contato']]) {
  const de = `    await expect(page).toHaveURL(\`\${site()}/${id === 'projetos' ? 'en' : 'pt'}/#${id}\`);\n    await afirmarASecaoNaTela(page, '${id}', '${titulo}');\n`;
  troca(de, `    await expect(page).toHaveURL(\`\${site()}/${id === 'projetos' ? 'en' : 'pt'}/#${id}\`);
    try {
      await afirmarASecaoNaTela(page, '${id}', '${titulo}');
      await page.waitForTimeout(500);
      expect(await alturaNaTela(page, '${id}'), 'meio segundo depois').toBe(96);
    } finally {
      await test.info().attach('linha', { body: await page.evaluate((id) => JSON.stringify({
        id, top: Math.round(document.getElementById(id)!.getBoundingClientRect().top), y: Math.round(scrollY),
        L: (window as unknown as { L: unknown[] }).L,
      }), '${id}') });
    }
`);
}
writeFileSync(arq, t);

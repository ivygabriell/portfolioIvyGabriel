// Tira um suspeito por vez do código da main, e põe a linha do tempo no caso.
import { readFileSync, writeFileSync } from 'node:fs';
const troca = (arq, de, para) => {
  const t = readFileSync(arq, 'utf8');
  if (t.split(de).length !== 2) throw new Error(`${arq}: ${de}`);
  writeFileSync(arq, t.replace(de, () => para));
};
const v = process.argv[2];
if (v === 'sem-suave') troca('src/estilos/base.css', 'scroll-behavior: smooth;', 'scroll-behavior: auto;');
else if (v === 'sem-ouvinte') troca('src/ilhas/ilhas.tsx', "  if (!apareceInteiro(target)) target.scrollIntoView({ block: 'nearest' });\n", '');
else if (v === 'sem-copiar') troca('src/ilhas/ilhas.tsx', `document.querySelectorAll<HTMLElement>('[data-ilha="copiar-email"]')`, '[] as HTMLElement[]');
else if (v === 'sem-margem') troca('src/estilos/base.css', '  scroll-margin-bottom: calc(var(--traco-forte) + 3px);\n', '');
else if (v !== 'base') throw new Error(v);
troca('tests/tela/idiomas.spec.ts', "    await page.goto(`${site()}/en/#contato`);\n", `    await page.addInitScript(() => {
      const L: unknown[] = ((window as unknown as { L: unknown[] }).L = []);
      const t = () => Math.round(performance.now());
      addEventListener('scroll', () => L.push([t(), 'rola', Math.round(scrollY)]), true);
      addEventListener('scrollend', () => L.push([t(), 'fim', Math.round(scrollY)]), true);
      document.addEventListener('focusin', (e) => L.push([t(), 'foco', (e.target as Element).id]), true);
      addEventListener('load', () => L.push([t(), 'load']), true);
      document.fonts.addEventListener('loadingdone', () => L.push([t(), 'fontes']));
      new ResizeObserver(() => L.push([t(), 'altura', document.documentElement.scrollHeight])).observe(document);
      const rolar = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (o) { L.push([t(), 'scrollIntoView', this.tagName]); rolar.call(this, o); };
    });
    await page.goto(\`\${site()}/en/#contato\`);
`.replace("new ResizeObserver(() =>", "addEventListener('DOMContentLoaded', () => new ResizeObserver(() =>").replace(".observe(document);", ".observe(document.documentElement));"));
troca('tests/tela/idiomas.spec.ts', "    await afirmarASecaoNaTela(page, 'contato', 'Contato');\n", `    try {
      await afirmarASecaoNaTela(page, 'contato', 'Contato');
    } finally {
      const L = await page.evaluate(() => JSON.stringify({ top: Math.round(document.getElementById('contato')!.getBoundingClientRect().top), y: Math.round(scrollY), alt: document.documentElement.scrollHeight, L: (window as unknown as { L: unknown[] }).L }));
      await test.info().attach('linha', { body: L });
    }
`);

// A faixa "Quem constrói" no HTML do build (R-38), sem rodar script: é o estado sem JavaScript. O
// desenho e o movimento são conferidos no navegador, em tests/tela/quem-constroi.spec.ts, e a ilha,
// em src/ilhas/QuemConstroi.test.tsx.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Site } from '../../conteudo/esquemas';
import type { Idioma } from '../../idiomas/tipos';
import { LugarDeQuemConstroi } from './LugarDeQuemConstroi';

const FALAS: NonNullable<Site['falasDosBots']> = {
  builder: { pt: 'Essa é pesada!', en: 'This one is heavy!' },
  designer: { pt: 'Mais para a esquerda…', en: 'More to the left…' },
  revisao: { pt: 'Aprovado!', en: 'Approved!' },
  lead: { pt: 'Liga!', en: 'Switch it on!' },
};

async function abrir(falas: Site['falasDosBots'], idioma: Idioma = 'pt'): Promise<Document> {
  const { prelude } = await prerenderToNodeStream(
    <LugarDeQuemConstroi idioma={idioma} falas={falas} />,
  );
  return lerHtml(`<body>${await text(prelude)}</body>`);
}

const falasNaPagina = (pagina: Document) =>
  [...pagina.querySelectorAll('figcaption p')].map((fala) => fala.textContent);

describe('sem JavaScript, a faixa é uma figura parada (R-38)', () => {
  it('tem o título num h3, que dá nome à figura', async () => {
    const pagina = await abrir(FALAS);

    const titulo = pagina.querySelector('h3');
    expect(titulo?.textContent).toBe('Quem constrói');
    expect(pagina.querySelector('figure')?.getAttribute('aria-labelledby')).toBe(titulo?.id);
    expect(titulo?.id).toBeTruthy();
  });

  it('mostra os quatro bots na ordem da linha de montagem, sem nenhum botão', async () => {
    const pagina = await abrir(FALAS);

    const bots = [...pagina.querySelectorAll('[data-bot]')];
    expect(bots.map((bot) => bot.getAttribute('data-bot'))).toEqual([
      'builder',
      'designer',
      'revisao',
      'lead',
    ]);
    expect(pagina.querySelectorAll('button, [role="status"]')).toHaveLength(0);
  });

  it('traz as falas em texto na legenda, no idioma da página', async () => {
    expect(falasNaPagina(await abrir(FALAS))).toEqual([
      'Builder: Essa é pesada!',
      'Designer: Mais para a esquerda…',
      'Revisão: Aprovado!',
      'Lead: Liga!',
    ]);
    expect(falasNaPagina(await abrir(FALAS, 'en'))).toEqual([
      'Builder: This one is heavy!',
      'Designer: More to the left…',
      'Reviewer: Approved!',
      'Lead: Switch it on!',
    ]);
  });

  it('o desenho é enfeite, com toda peça já ligada e sem nada em linha', async () => {
    const pagina = await abrir(FALAS);

    const desenhos = [...pagina.querySelectorAll('svg')];
    expect(desenhos.length).toBeGreaterThan(4);
    expect(desenhos.filter((desenho) => !desenho.closest('[aria-hidden="true"]'))).toEqual([]);
    const estados = [...pagina.querySelectorAll('[data-estado]')].map((peca) =>
      peca.getAttribute('data-estado'),
    );
    expect(new Set(estados)).toEqual(new Set(['ligada']));
    expect(pagina.querySelectorAll('[style], style, script')).toHaveLength(0);
  });
});

describe('falas que faltam', () => {
  it('o bot sem fala continua na fila, e só a fala dele some', async () => {
    const pagina = await abrir({ lead: FALAS.lead });

    expect(pagina.querySelectorAll('[data-bot]')).toHaveLength(4);
    expect(falasNaPagina(pagina)).toEqual(['Lead: Liga!']);
  });

  it('sem nenhuma fala, a faixa inteira some', async () => {
    for (const falas of [undefined, {}])
      expect((await abrir(falas)).body.childNodes).toHaveLength(0);
  });
});

describe('o que vai para a ilha', () => {
  it('as propriedades têm só o idioma da página', async () => {
    const lugar = (await abrir(FALAS)).querySelector('[data-ilha="quem-constroi"]');

    const propriedades = lugar?.getAttribute('data-propriedades') ?? '';
    expect(propriedades).toContain('Essa é pesada!');
    expect(propriedades).not.toContain('This one is heavy!');
  });

  it('uma fala com sinais de HTML continua texto', async () => {
    const pagina = await abrir({ lead: { pt: '<img src=x>"\'</script>', en: 'x' } });

    expect(pagina.querySelectorAll('img, script')).toHaveLength(0);
    expect(falasNaPagina(pagina)).toEqual(['Lead: <img src=x>"\'</script>']);
  });
});

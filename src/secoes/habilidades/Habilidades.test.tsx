// A seção de habilidades no HTML do build (R-11), sem rodar script: o que vale aqui vale também sem
// JavaScript. A seção no navegador é conferida em tests/tela/habilidades.spec.ts.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Categoria, Conteudo, Habilidade } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Habilidades } from './Habilidades';

async function conteudoFicticio(): Promise<Conteudo> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  return conteudo.valor;
}

/** O conteúdo das fixtures com estas categorias e estes itens, já na ordem da página. */
async function com(
  categorias: Categoria[],
  itens: [nome: string, categoria: string][],
): Promise<Conteudo> {
  const conteudo = await conteudoFicticio();
  const habilidades: Habilidade[] = itens.map(([nome, categoria], i) => ({
    id: `item-${i}`,
    nome,
    categoria,
    ordem: i + 1,
  }));
  return { ...conteudo, site: { ...conteudo.site, habilidades: { categorias } }, habilidades };
}

async function abrir(idioma: Idioma, conteudo: Conteudo): Promise<Document> {
  const { prelude } = await prerenderToNodeStream(
    <Habilidades idioma={idioma} conteudo={conteudo} />,
  );
  return lerHtml(`<body>${await text(prelude)}</body>`);
}

const textos = (pagina: Document | Element, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

const FRONT = { id: 'front-end', nome: { pt: 'Interfaces', en: 'Interfaces' } };
const BACK = { id: 'back-end', nome: { pt: 'Servidores', en: 'Servers' } };
const IA = { id: 'ia', nome: { pt: 'IA Aplicada', en: 'Applied AI' }, rede: true as const };

describe('categorias e itens (R-11)', () => {
  it('as categorias aparecem na ordem do conteúdo, com o nome do idioma da página', async () => {
    const conteudo = await com(
      [BACK, FRONT],
      [
        ['Java', 'back-end'],
        ['React', 'front-end'],
      ],
    );

    expect(textos(await abrir('pt', conteudo), 'h3')).toEqual(['Servidores', 'Interfaces']);
    expect(textos(await abrir('en', conteudo), 'h3')).toEqual(['Servers', 'Interfaces']);
  });

  it('os itens de cada categoria aparecem na ordem do conteúdo, em texto', async () => {
    const conteudo = await com(
      [BACK],
      [
        ['Java', 'back-end'],
        ['Spring Boot', 'back-end'],
        ['SQL', 'back-end'],
      ],
    );

    expect(textos(await abrir('pt', conteudo), 'section ul li')).toEqual([
      'Java',
      'Spring Boot',
      'SQL',
    ]);
  });

  it.each([
    ['pt', ['2 itens', '1 item']],
    ['en', ['2 items', '1 item']],
  ] as const)('em %s, a contagem fica no plural e no singular: %j', async (idioma, contagens) => {
    const conteudo = await com(
      [BACK, FRONT],
      [
        ['Java', 'back-end'],
        ['SQL', 'back-end'],
        ['React', 'front-end'],
      ],
    );

    expect(textos(await abrir(idioma, conteudo), '[data-contagem]')).toEqual(contagens);
  });

  it('a categoria sem itens some, e só ela', async () => {
    const vazia = { id: 'vazia', nome: { pt: 'Vazia', en: 'Empty' } };
    const conteudo = await com(
      [BACK, vazia, FRONT],
      [
        ['Java', 'back-end'],
        ['React', 'front-end'],
      ],
    );

    const pagina = await abrir('pt', conteudo);

    expect(textos(pagina, 'h3')).toEqual(['Servidores', 'Interfaces']);
    expect(pagina.querySelectorAll('section section')).toHaveLength(2);
  });

  it('mostra como texto um item que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const conteudo = await com([BACK], [[hostil, 'back-end']]);

    const pagina = await abrir('pt', conteudo);

    expect(textos(pagina, 'li')).toEqual([hostil]);
    expect(pagina.querySelector('img')).toBeNull();
  });
});

describe('estrutura de cada categoria', () => {
  it('cada categoria é uma section com h3 e uma lista dos itens, sem nada na ordem do Tab', async () => {
    const conteudo = await com([BACK], [['Java', 'back-end']]);

    const pagina = await abrir('pt', conteudo);
    const categoria = pagina.querySelector('section section');

    expect(categoria?.querySelector('h3')?.textContent).toBe('Servidores');
    expect(textos(categoria ?? pagina, 'ul > li')).toEqual(['Java']);
    expect(pagina.querySelectorAll('a, button, input, [tabindex]:not(h2)')).toHaveLength(0);
  });

  it.each([
    ['pt', ['1 item', '2 itens · ligados em rede']],
    ['en', ['1 item', '2 items · linked in a network']],
  ] as const)(
    'em %s, só a categoria com rede traz a marca, ao lado da contagem: %j',
    async (idioma, contagens) => {
      const conteudo = await com(
        [BACK, IA],
        [
          ['Java', 'back-end'],
          ['RAG', 'ia'],
          ['MCP', 'ia'],
        ],
      );

      expect(textos(await abrir(idioma, conteudo), '.habilidades-contagem')).toEqual(contagens);
    },
  );

  it('com a categoria da rede vazia, a marca não aparece', async () => {
    const conteudo = await com([BACK, IA], [['Java', 'back-end']]);

    const pagina = await abrir('pt', conteudo);

    expect(textos(pagina, 'h3')).toEqual(['Servidores']);
    expect(textos(pagina, '.habilidades-contagem')).toEqual(['1 item']);
  });
});

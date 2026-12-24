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
    expect(pagina.body.textContent).not.toContain('Vazia');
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

  it('no HTML do build não há botão, categoria para escolher nem bot: só o que se lê', async () => {
    const conteudo = await com([BACK], [['Java', 'back-end']]);

    const pagina = await abrir('pt', conteudo);

    expect(pagina.querySelector('[role="group"], [aria-pressed], [data-bot]')).toBeNull();
    expect(pagina.body.textContent).not.toMatch(/Bagunçar|Montar tudo/);
  });
});

describe('cor de cada categoria', () => {
  // A classe da cor de cada categoria da página, na ordem.
  const cores = (pagina: Document) =>
    [...pagina.querySelectorAll('section section')].map(
      (categoria) => /habilidades-cor-([a-z]+)/.exec(categoria.className)?.[1],
    );
  const categorias = (quantas: number): Categoria[] =>
    Array.from({ length: quantas }, (_, i) => ({
      id: `categoria-${i}`,
      nome: { pt: `Categoria ${i}`, en: `Category ${i}` },
    }));
  const umItemEmCada = (lista: Categoria[]): [string, string][] =>
    lista.map(({ id }) => ['Java', id]);

  it('segue a ordem do catálogo, sem pular a cor de quem sumiu por não ter itens', async () => {
    const [primeira, vazia, segunda] = categorias(3) as [Categoria, Categoria, Categoria];
    const conteudo = await com(
      [primeira, vazia, segunda],
      [
        ['Java', primeira.id],
        ['SQL', segunda.id],
      ],
    );

    expect(cores(await abrir('pt', conteudo))).toEqual(['linguagens', 'engenharia']);
  });

  it('a categoria com rede é a escura, na linha inteira, e não gasta a cor da seguinte', async () => {
    const conteudo = await com([BACK, IA, FRONT], umItemEmCada([BACK, IA, FRONT]));

    const pagina = await abrir('pt', conteudo);

    expect(cores(pagina)).toEqual(['linguagens', 'ia', 'engenharia']);
    expect(textos(pagina, '.habilidades-inteira h3')).toEqual(['IA Aplicada']);
  });

  it('com mais categorias do que cores, a ordem recomeça, sem usar a escura', async () => {
    const lista = categorias(8);

    expect(cores(await abrir('pt', await com(lista, umItemEmCada(lista))))).toEqual([
      'linguagens',
      'engenharia',
      'banco',
      'frameworks',
      'ferramentas',
      'metodologias',
      'idiomas',
      'linguagens',
    ]);
  });
});

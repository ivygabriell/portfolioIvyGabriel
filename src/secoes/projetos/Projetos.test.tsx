// A seção de projetos no HTML do build (R-03), sem rodar script: o que vale aqui vale também sem
// JavaScript. O abrir e fechar dos detalhes é conferido no navegador, em
// tests/tela/projetos.spec.ts.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Conteudo, Projeto } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { fraseDosProjetos, Projetos } from './Projetos';

const MINIMO: Projeto = {
  id: 'minimo',
  titulo: { pt: 'Loja', en: 'Store' },
  estado: 'em-construcao',
  resumo: { pt: 'Confere o estoque.', en: 'Checks the stock.' },
};
const COMPLETO: Projeto = {
  ...MINIMO,
  id: 'completo',
  tecnologias: ['Java', 'Spring Boot'],
  repositorio: 'https://exemplo.test/loja',
  demonstracao: 'https://exemplo.test/loja/demo',
  cliente: { nome: 'Empresa Fictícia' },
};

async function com(...projetos: Projeto[]): Promise<Conteudo> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  return { ...conteudo.valor, projetos };
}

async function abrir(idioma: Idioma, ...projetos: Projeto[]): Promise<Document> {
  const conteudo = await com(...projetos);
  const { prelude } = await prerenderToNodeStream(<Projetos idioma={idioma} conteudo={conteudo} />);
  return lerHtml(`<body>${await text(prelude)}</body>`);
}

const textos = (pagina: Document | Element, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

/** Cada rótulo dos detalhes com o texto dele. */
const detalhes = (pagina: Document) =>
  [...pagina.querySelectorAll('details dt')].map((rotulo) => [
    rotulo.textContent,
    rotulo.nextElementSibling?.textContent,
  ]);

describe('cada projeto (R-03)', () => {
  it('é um article com o título no h3, na ordem do conteúdo', async () => {
    const outro = { ...MINIMO, id: 'outro', titulo: { pt: 'Banco', en: 'Bank' } };

    expect(textos(await abrir('pt', MINIMO, outro), 'article h3')).toEqual(['Loja', 'Banco']);
    expect(textos(await abrir('en', MINIMO, outro), 'article h3')).toEqual(['Store', 'Bank']);
  });

  it.each([
    ['pt', 'Confere o estoque.'],
    ['en', 'Checks the stock.'],
  ] as const)('em %s, mostra o resumo', async (idioma, resumo) => {
    expect(textos(await abrir(idioma, MINIMO), '.projetos-linha')).toEqual([resumo]);
  });

  it.each([
    ['pt', 'Cliente'],
    ['en', 'Freelance client'],
  ] as const)('em %s, o cliente autorizado aparece nos detalhes', async (idioma, rotulo) => {
    expect(detalhes(await abrir(idioma, COMPLETO))).toEqual([[rotulo, 'Empresa Fictícia']]);
  });

  it('sem nada para os detalhes, o botão some', async () => {
    const pagina = await abrir('pt', MINIMO);

    expect(pagina.querySelectorAll('article')).toHaveLength(1);
    expect(pagina.querySelectorAll('details, summary, dl')).toHaveLength(0);
  });

  it.each([
    ['pt', 'em-inicio', 'Em início'],
    ['pt', 'em-construcao', 'Em construção'],
    ['pt', 'concluido', 'Concluído'],
    ['pt', 'arquivado', 'Arquivado'],
    ['en', 'em-inicio', 'Early stage'],
    ['en', 'em-construcao', 'In progress'],
    ['en', 'concluido', 'Completed'],
    ['en', 'arquivado', 'Archived'],
  ] as const)('em %s, o estado %s diz "%s"', async (...caso) => {
    const [idioma, estado, palavra] = caso;
    const pagina = await abrir(idioma, { ...MINIMO, estado });

    expect(textos(pagina, '.projetos-estado')).toEqual([palavra]);
  });

  it('mostra como texto um conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const dos2 = { pt: hostil, en: hostil };

    const pagina = await abrir('pt', {
      ...COMPLETO,
      titulo: dos2,
      resumo: dos2,
      cliente: { nome: hostil },
      tecnologias: [hostil],
      tecnologiasPlanejadas: [`${hostil}2`],
    });

    expect(pagina.querySelector('img')).toBeNull();
    expect(textos(pagina, 'h3')).toEqual([hostil]);
    expect(textos(pagina, '.projetos-linha')).toEqual([hostil]);
    expect(textos(pagina, 'details dd')).toEqual([hostil]);
  });
});

describe('destaque aberto (decisão 2 da prévia)', () => {
  const abertos = (pagina: Document) =>
    [...pagina.querySelectorAll('details')].map((lista) => lista.hasAttribute('open'));

  it('o primeiro projeto, em destaque, começa aberto; os outros, fechados', async () => {
    const pagina = await abrir('pt', { ...COMPLETO, destaque: true }, { ...COMPLETO, id: 'b' });

    expect(abertos(pagina)).toEqual([true, false]);
  });

  it('com mais de um destaque, só o primeiro começa aberto', async () => {
    const pagina = await abrir(
      'pt',
      { ...COMPLETO, destaque: true },
      { ...COMPLETO, id: 'b', destaque: true },
    );

    expect(abertos(pagina)).toEqual([true, false]);
  });

  it('sem nenhum destaque, todos começam fechados', async () => {
    expect(abertos(await abrir('pt', COMPLETO))).toEqual([false]);
  });
});

describe('links (R-03)', () => {
  const links = (pagina: Document) =>
    [...pagina.querySelectorAll('article a')].map((link) => [
      link.textContent,
      link.getAttribute('href'),
    ]);
  const CODIGO = ['Código de Loja', 'https://exemplo.test/loja'];
  const DEMONSTRACAO = ['Demonstração de Loja', 'https://exemplo.test/loja/demo'];

  it('com os dois, o nome de cada link diz de qual projeto é', async () => {
    const pagina = await abrir('pt', COMPLETO);

    expect(links(pagina)).toEqual([CODIGO, DEMONSTRACAO]);
    expect(textos(pagina, '.projetos-sem-demonstracao')).toEqual([]);
  });

  it('sem demonstração, o aviso entra no lugar do link, e o código fica', async () => {
    const pagina = await abrir('pt', { ...COMPLETO, demonstracao: undefined });

    expect(links(pagina)).toEqual([CODIGO]);
    expect(textos(pagina, '.projetos-sem-demonstracao')).toEqual(['Sem demonstração online']);
  });

  it('sem repositório, só o link do código some', async () => {
    const pagina = await abrir('pt', { ...COMPLETO, repositorio: undefined });

    expect(links(pagina)).toEqual([DEMONSTRACAO]);
    expect(textos(pagina, '.projetos-sem-demonstracao')).toEqual([]);
  });

  it('nenhum link fica dentro dos detalhes, que podem estar fechados', async () => {
    const pagina = await abrir('pt', COMPLETO);

    expect(pagina.querySelectorAll('article a')).toHaveLength(2);
    expect(pagina.querySelectorAll('details a')).toHaveLength(0);
  });

  it.each([
    ['pt', 'Detalhes de Loja'],
    ['en', 'Details for Store'],
  ] as const)('em %s, o botão dos detalhes se chama "%s"', async (idioma, nome) => {
    expect(textos(await abrir(idioma, COMPLETO), 'summary')).toEqual([nome]);
  });
});

describe('tecnologias (decisão 8 da prévia)', () => {
  const listas = (pagina: Document) =>
    [...pagina.querySelectorAll('ul')].map((lista) => [
      lista.getAttribute('aria-label'),
      textos(lista, 'li'),
    ]);

  it('as usadas e as planejadas ficam em listas separadas, com a palavra depois das planejadas', async () => {
    const pagina = await abrir('pt', { ...COMPLETO, tecnologiasPlanejadas: ['Docker'] });

    expect(listas(pagina)).toEqual([
      ['Tecnologias', ['Java', 'Spring Boot']],
      ['Tecnologias planejadas', ['Docker']],
    ]);
    expect(textos(pagina, 'ul + .projetos-planejada')).toEqual(['planejada']);
  });

  it('sem planejadas, a palavra não aparece', async () => {
    const pagina = await abrir('pt', COMPLETO);

    expect(listas(pagina)).toEqual([['Tecnologias', ['Java', 'Spring Boot']]]);
    expect(pagina.querySelector('.projetos-planejada')).toBeNull();
  });

  it('só com planejadas, a lista das usadas não existe', async () => {
    const pagina = await abrir('en', { ...MINIMO, tecnologiasPlanejadas: ['Docker'] });

    expect(listas(pagina)).toEqual([['Planned technologies', ['Docker']]]);
    expect(textos(pagina, '.projetos-planejada')).toEqual(['planned']);
  });

  it('sem tecnologias, nenhuma lista nem o lugar delas fica na página', async () => {
    const pagina = await abrir('pt', MINIMO);

    expect(pagina.querySelectorAll('article')).toHaveLength(1);
    expect(listas(pagina)).toEqual([]);
    expect(pagina.querySelector('.projetos-tecnologias')).toBeNull();
  });
});

describe('frase da abertura (R-03, nicho financeiro)', () => {
  const comFinancas = (quantos: number) =>
    com(
      { ...MINIMO, id: 'comum' },
      ...Array.from({ length: quantos }, (_, i) => ({
        ...MINIMO,
        id: `f${i}`,
        financas: true,
      })),
    );

  it.each([
    ['pt', 1, 'Um projeto de sistema financeiro.'],
    ['pt', 2, 'Dois projetos que formam um sistema financeiro.'],
    ['pt', 3, 'Três projetos que formam um sistema financeiro: pagamento, risco e banco.'],
    ['pt', 4, 'Quatro projetos que formam um sistema financeiro.'],
    ['pt', 10, 'Dez projetos que formam um sistema financeiro.'],
    ['pt', 11, '11 projetos que formam um sistema financeiro.'],
    ['en', 1, 'One financial system project.'],
    ['en', 2, 'Two projects that form a financial system.'],
    ['en', 3, 'Three projects that form a financial system: payments, risk and banking.'],
    ['en', 10, 'Ten projects that form a financial system.'],
    ['en', 11, '11 projects that form a financial system.'],
  ] as const)('em %s, com %i de finanças, diz "%s"', async (idioma, quantos, frase) => {
    expect(fraseDosProjetos(idioma, await comFinancas(quantos))).toBe(frase);
  });

  it('financas: false não conta', async () => {
    expect(fraseDosProjetos('pt', await com({ ...MINIMO, financas: false }))).toBeUndefined();
  });

  it('sem nenhum projeto de finanças, não há frase', async () => {
    expect(fraseDosProjetos('pt', await comFinancas(0))).toBeUndefined();
  });
});

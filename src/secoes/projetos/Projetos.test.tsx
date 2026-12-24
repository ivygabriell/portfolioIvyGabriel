// A seção de projetos no HTML do build (R-03), sem rodar script: o que vale aqui vale também sem
// JavaScript, com todos os detalhes abertos. A troca de projeto está em Projetos.ilha.test.tsx.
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
    expect(textos(await abrir(idioma, MINIMO), '.projetos-resumo')).toEqual([resumo]);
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

  it('só com o que é obrigatório, ficam o nome, o estado, o resumo e o "código em breve"', async () => {
    const pagina = await abrir('pt', MINIMO);

    expect(textos(pagina, 'article')).toEqual([
      'LojaEm construçãoConfere o estoque.Código em breve',
    ]);
    expect(pagina.querySelectorAll('article ul, article a')).toHaveLength(0);
  });

  it('mostra como texto um conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const dos2 = { pt: hostil, en: hostil };

    const pagina = await abrir('pt', {
      ...COMPLETO,
      titulo: dos2,
      resumo: dos2,
      tecnologias: [hostil],
    });

    expect(pagina.querySelector('img')).toBeNull();
    expect(textos(pagina, 'h3')).toEqual([hostil]);
    expect(textos(pagina, '.projetos-resumo')).toEqual([hostil]);
    expect(textos(pagina, 'li')).toEqual([hostil]);
  });

  // Decisão de 2026-12-24 (issue #193): o campo fica no conteúdo, e a página não o mostra.
  it('o cliente não aparece, nem nas propriedades da ilha', async () => {
    const pagina = await abrir('pt', COMPLETO);

    const lugar = pagina.querySelector<HTMLElement>('[data-propriedades]');

    expect(pagina.body.textContent).not.toContain('Empresa Fictícia');
    expect(lugar?.dataset.propriedades).toContain('Confere o estoque.');
    expect(lugar?.dataset.propriedades).not.toContain('Empresa Fictícia');
  });
});

describe('sem JavaScript', () => {
  it('todos os detalhes estão abertos, e não há botão que não funcione', async () => {
    const pagina = await abrir('pt', COMPLETO, { ...MINIMO, id: 'outro' });

    expect(pagina.querySelectorAll('article[data-aberto]')).toHaveLength(2);
    expect(pagina.querySelectorAll('button')).toHaveLength(0);
  });

  it('há um disco só, no primeiro projeto, com a ilustração e o bot na cor dele', async () => {
    const pagina = await abrir(
      'pt',
      { ...MINIMO, ilustracao: 'cartao' },
      { ...MINIMO, id: 'outro', ilustracao: 'cubos' },
    );

    expect(pagina.querySelectorAll('.projetos-disco')).toHaveLength(1);
    expect(pagina.querySelectorAll('article:first-child .projetos-ilustracao')).toHaveLength(1);
    expect(pagina.querySelectorAll('.projetos-disco.bot-cor-designer')).toHaveLength(1);
    expect(pagina.querySelectorAll('.projetos-disco [data-bot].bot-cor-lead')).toHaveLength(1);
    expect(pagina.querySelectorAll('article.bot-cor-lead, article.bot-cor-topo')).toHaveLength(2);
  });

  it('sem ilustração, fica só o disco com o bot', async () => {
    const pagina = await abrir('pt', MINIMO);

    expect(pagina.querySelectorAll('.projetos-disco [data-bot]')).toHaveLength(1);
    expect(pagina.querySelectorAll('.projetos-ilustracao')).toHaveLength(0);
  });
});

describe('links (R-03)', () => {
  const links = (pagina: Document) =>
    [...pagina.querySelectorAll('article a')].map((link) => [
      link.textContent,
      link.getAttribute('href'),
    ]);

  it.each([
    ['pt', 'Código de Loja', 'Demonstração de Loja'],
    ['en', 'Source code for Store', 'Live demo for Store'],
  ] as const)('em %s, o nome de cada link diz de qual projeto é', async (idioma, ...nomes) => {
    const pagina = await abrir(idioma, COMPLETO);

    expect(links(pagina)).toEqual([
      [nomes[0], 'https://exemplo.test/loja'],
      [nomes[1], 'https://exemplo.test/loja/demo'],
    ]);
    expect(textos(pagina, '.projetos-em-breve')).toEqual([]);
  });

  it('sem demonstração, só o link dela some, sem aviso no lugar', async () => {
    const pagina = await abrir('pt', { ...COMPLETO, demonstracao: undefined });

    expect(textos(pagina, '.projetos-links > *')).toEqual(['Código de Loja']);
  });

  it.each([
    ['pt', 'Código em breve', 'Demonstração de Loja'],
    ['en', 'Source code coming soon', 'Live demo for Store'],
  ] as const)('em %s, sem repositório, "%s" entra no lugar do link', async (idioma, ...lugares) => {
    const pagina = await abrir(idioma, { ...COMPLETO, repositorio: undefined });

    expect(textos(pagina, '.projetos-links > *')).toEqual(lugares);
    expect(textos(pagina, '.projetos-links > a')).toEqual([lugares[1]]);
  });
});

describe('tecnologias (R-03)', () => {
  const listas = (pagina: Document) =>
    [...pagina.querySelectorAll('ul')].map((lista) => [
      lista.getAttribute('aria-label'),
      textos(lista, 'li'),
    ]);

  it.each([
    ['pt', 'Tecnologias', 'planejada'],
    ['en', 'Technologies', 'planned'],
  ] as const)('em %s, cada planejada leva a palavra ao lado', async (idioma, nome, palavra) => {
    const pagina = await abrir(idioma, {
      ...COMPLETO,
      tecnologiasPlanejadas: ['Docker', 'OpenAPI'],
    });

    expect(listas(pagina)).toEqual([
      [nome, ['Java', 'Spring Boot', `Docker ${palavra}`, `OpenAPI ${palavra}`]],
    ]);
  });

  it('só com planejadas, a lista tem só elas', async () => {
    const pagina = await abrir('pt', { ...MINIMO, tecnologiasPlanejadas: ['Docker'] });

    expect(listas(pagina)).toEqual([['Tecnologias', ['Docker planejada']]]);
  });
});

describe('frase da abertura (R-03, nicho financeiro)', () => {
  const conteudoCom = async (financas: number, metodo: boolean): Promise<Conteudo> => {
    const conteudo = await com(
      { ...MINIMO, id: 'comum' },
      ...Array.from({ length: financas }, (_, i) => ({ ...MINIMO, id: `f${i}`, financas: true })),
    );
    const paradas = metodo
      ? [{ projeto: 'comum', frase: { pt: 'Método.', en: 'Method.' }, metodo: true as const }]
      : [];
    return {
      ...conteudo,
      site: { ...conteudo.site, ecossistema: { ligacao: 'planejada', paradas } },
    };
  };

  it.each([
    ['pt', 1, 'Um projeto de sistema financeiro.'],
    ['pt', 2, 'Dois projetos que formam um sistema financeiro.'],
    ['pt', 10, 'Dez projetos que formam um sistema financeiro.'],
    ['pt', 11, '11 projetos que formam um sistema financeiro.'],
    ['en', 1, 'One financial system project.'],
    ['en', 2, 'Two projects that form a financial system.'],
    ['en', 11, '11 projects that form a financial system.'],
  ] as const)('em %s, com %i de finanças, diz "%s"', async (idioma, quantos, frase) => {
    expect(fraseDosProjetos(idioma, await conteudoCom(quantos, false))).toBe(frase);
  });

  it.each([
    ['pt', 1, 'Um projeto de sistema financeiro, e o método com que eu construo.'],
    ['pt', 3, 'Três projetos que formam um sistema financeiro, e o método com que eu construo.'],
    ['en', 1, 'One financial system project, and the method I build with.'],
    ['en', 3, 'Three projects that form a financial system, and the method I build with.'],
  ] as const)('em %s, com %i e a parada do método, diz "%s"', async (idioma, quantos, frase) => {
    expect(fraseDosProjetos(idioma, await conteudoCom(quantos, true))).toBe(frase);
  });

  it('sem o Ecossistema no conteúdo, a frase fala só dos projetos', async () => {
    const conteudo = await conteudoCom(2, true);
    const site = { ...conteudo.site, ecossistema: undefined };

    expect(fraseDosProjetos('pt', { ...conteudo, site })).toBe(
      'Dois projetos que formam um sistema financeiro.',
    );
  });

  it('financas: false não conta', async () => {
    expect(fraseDosProjetos('pt', await com({ ...MINIMO, financas: false }))).toBeUndefined();
  });

  it('sem nenhum projeto de finanças, não há frase, nem com o método', async () => {
    expect(fraseDosProjetos('pt', await conteudoCom(0, true))).toBeUndefined();
  });
});

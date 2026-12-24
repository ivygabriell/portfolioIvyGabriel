// A seção de projetos no HTML do build (R-03), sem rodar script: o que vale aqui vale também sem
// JavaScript. O desenho e o abrir e fechar dos detalhes são conferidos no navegador, em
// tests/tela/projetos.spec.ts.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Conteudo, Projeto } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { fraseDosProjetos, PecasDeProjetos, Projetos } from './Projetos';

const MINIMO: Projeto = {
  id: 'minimo',
  titulo: { pt: 'Loja', en: 'Store' },
  estado: 'em-construcao',
  problema: { pt: 'O estoque não batia.', en: 'The stock was wrong.' },
};
const COMPLETO: Projeto = {
  ...MINIMO,
  id: 'completo',
  oQueFiz: { pt: 'Escrevi a API.', en: 'I wrote the API.' },
  decisao: { pt: 'Usei centavos inteiros.', en: 'I used integer cents.' },
  aprendizado: { pt: 'Testar antes.', en: 'Test first.' },
  tecnologias: ['Java', 'Spring Boot'],
  repositorio: 'https://exemplo.test/loja',
  demonstracao: 'https://exemplo.test/loja/demo',
  feitoComIa: { pt: 'Os testes, com IA.', en: 'The tests, with AI.' },
};
const FINANCAS = { pt: 'Conferir o pagamento.', en: 'Check the payment.' };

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

  it('com todos os campos, a linha é o problema, e o resto fica nos detalhes, com rótulo', async () => {
    const pagina = await abrir('pt', COMPLETO);

    expect(textos(pagina, '.projetos-linha')).toEqual(['O estoque não batia.']);
    expect(detalhes(pagina)).toEqual([
      ['O que fiz', 'Escrevi a API.'],
      ['Decisão técnica', 'Usei centavos inteiros.'],
      ['O que aprendi', 'Testar antes.'],
    ]);
    expect(textos(pagina, 'details .projetos-ia')).toEqual(['Os testes, com IA.']);
  });

  it('em inglês, os rótulos e os textos são os do inglês', async () => {
    expect(detalhes(await abrir('en', COMPLETO))).toEqual([
      ['What I did', 'I wrote the API.'],
      ['Technical decision', 'I used integer cents.'],
      ['What I learned', 'Test first.'],
    ]);
  });

  it('no projeto de finanças, a linha é a de finanças, e o problema vai para os detalhes', async () => {
    const pagina = await abrir('pt', { ...MINIMO, financas: FINANCAS });

    expect(textos(pagina, '.projetos-linha')).toEqual(['Conferir o pagamento.']);
    expect(detalhes(pagina)).toEqual([['Problema', 'O estoque não batia.']]);
  });

  it('sem o problema, a linha é o que fiz', async () => {
    const pagina = await abrir('pt', {
      ...MINIMO,
      problema: undefined,
      oQueFiz: { pt: 'Escrevi a API.', en: 'I wrote the API.' },
    });

    expect(textos(pagina, '.projetos-linha')).toEqual(['Escrevi a API.']);
  });

  it.each([
    ['oQueFiz', 'O que fiz'],
    ['decisao', 'Decisão técnica'],
    ['aprendizado', 'O que aprendi'],
  ])('sem %s, só esse rótulo some', async (campo, rotulo) => {
    const rotulos = ['O que fiz', 'Decisão técnica', 'O que aprendi'];

    const pagina = await abrir('pt', { ...COMPLETO, [campo]: undefined });

    expect(textos(pagina, 'details dt')).toEqual(rotulos.filter((nome) => nome !== rotulo));
  });

  it('sem nada para os detalhes, o botão some', async () => {
    const pagina = await abrir('pt', MINIMO);

    expect(pagina.querySelectorAll('article')).toHaveLength(1);
    expect(pagina.querySelectorAll('details, summary, dl')).toHaveLength(0);
  });

  it('só com a linha da IA, o botão continua, sem lista vazia', async () => {
    const pagina = await abrir('pt', { ...MINIMO, feitoComIa: COMPLETO.feitoComIa });

    expect(textos(pagina, 'details .projetos-ia')).toEqual(['Os testes, com IA.']);
    expect(pagina.querySelector('dl')).toBeNull();
  });

  it('sem o que a IA gerou, a linha dela some, com o ícone', async () => {
    const pagina = await abrir('pt', { ...COMPLETO, feitoComIa: undefined });

    expect(pagina.querySelectorAll('details dt')).toHaveLength(3);
    expect(pagina.querySelector('.projetos-ia')).toBeNull();
  });

  it('o cliente autorizado aparece nos detalhes', async () => {
    const pagina = await abrir('pt', { ...MINIMO, cliente: { nome: 'Empresa Fictícia' } });

    expect(detalhes(pagina)).toEqual([['Cliente', 'Empresa Fictícia']]);
  });

  it.each([
    ['pt', 'em-construcao', 'Em construção'],
    ['pt', 'concluido', 'Concluído'],
    ['pt', 'arquivado', 'Arquivado'],
    ['en', 'em-construcao', 'In progress'],
    ['en', 'concluido', 'Completed'],
    ['en', 'arquivado', 'Archived'],
  ] as const)(
    'em %s, o estado %s diz "%s", com o ícone fora do leitor de tela',
    async (...caso) => {
      const [idioma, estado, palavra] = caso;
      const pagina = await abrir(idioma, { ...MINIMO, estado });

      expect(textos(pagina, '.projetos-estado')).toEqual([palavra]);
      expect(pagina.querySelectorAll('.projetos-estado svg[aria-hidden="true"]')).toHaveLength(1);
    },
  );

  it('cada estado tem o próprio desenho', async () => {
    const pagina = await abrir(
      'pt',
      { ...MINIMO, id: 'a', estado: 'em-construcao' },
      { ...MINIMO, id: 'b', estado: 'concluido' },
      { ...MINIMO, id: 'c', estado: 'arquivado' },
    );
    const desenhos = [...pagina.querySelectorAll('.projetos-estado svg')].map((icone) =>
      [...icone.children].map((traco) => traco.getAttribute('d') ?? traco.tagName).join(' '),
    );

    expect(desenhos).toHaveLength(3);
    expect(new Set(desenhos).size).toBe(3);
  });

  it('mostra como texto um conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const dos2 = { pt: hostil, en: hostil };

    const pagina = await abrir('pt', {
      ...COMPLETO,
      titulo: dos2,
      problema: dos2,
      oQueFiz: dos2,
      feitoComIa: dos2,
      tecnologias: [hostil],
      tecnologiasPlanejadas: [`${hostil}2`],
    });

    expect(pagina.querySelector('img')).toBeNull();
    expect(textos(pagina, 'h3')).toEqual([hostil, 'Quem constrói']);
  });
});

describe('destaque aberto (decisão 2 da prévia)', () => {
  const abertos = (pagina: Document) =>
    [...pagina.querySelectorAll('details')].map((lista) => lista.hasAttribute('open'));

  it('o primeiro projeto, em destaque, começa aberto e com o rótulo da linha; os outros, fechados', async () => {
    const pagina = await abrir('pt', { ...COMPLETO, destaque: true }, { ...COMPLETO, id: 'b' });

    expect(abertos(pagina)).toEqual([true, false]);
    expect(textos(pagina, '.projetos-rotulo-da-linha')).toEqual(['Problema']);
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

  it('no destaque de finanças, o rótulo da linha é "Problema de finanças"', async () => {
    const pagina = await abrir('pt', { ...MINIMO, destaque: true, financas: FINANCAS });

    expect(textos(pagina, '.projetos-rotulo-da-linha')).toEqual(['Problema de finanças']);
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
        financas: FINANCAS,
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

  it('sem nenhum projeto de finanças, não há frase', async () => {
    expect(fraseDosProjetos('pt', await comFinancas(0))).toBeUndefined();
  });
});

describe('peça da seção (R-36)', () => {
  it.each([
    ['pt', 'API em Java com Spring Boot: recebe e valida o pagamento'],
    ['en', 'API in Java with Spring Boot: receives and validates the payment'],
  ] as const)('em %s, a peça API abre a seção, ligada e com nome', async (idioma, nome) => {
    const { prelude } = await prerenderToNodeStream(<PecasDeProjetos idioma={idioma} />);

    const pagina = lerHtml(`<body>${await text(prelude)}</body>`);
    const peca = pagina.querySelector('svg[role="img"]');

    expect(pagina.getElementById(peca?.getAttribute('aria-labelledby') ?? '')?.textContent).toBe(
      nome,
    );
    expect(peca?.getAttribute('data-estado')).toBe('ligada');
    expect(peca?.closest('[aria-hidden="true"]')).toBeNull();
  });
});

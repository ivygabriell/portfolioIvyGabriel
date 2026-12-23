// A seção de habilidades no HTML do build (R-11, 2A), sem rodar script: o que vale aqui vale
// também sem JavaScript. A grade de cada largura é conferida em bancada.test.ts, e o desenho no
// navegador, em tests/tela/habilidades.spec.ts.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Categoria, Conteudo, Habilidade } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Habilidades, PecasDeHabilidades } from './Habilidades';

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
    expect(pagina.querySelectorAll('section')).toHaveLength(2);
  });

  it('mostra como texto um item que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const conteudo = await com([BACK], [[hostil, 'back-end']]);

    const pagina = await abrir('pt', conteudo);

    expect(textos(pagina, 'li')).toEqual([hostil]);
    expect(pagina.querySelector('img')).toBeNull();
  });
});

describe('módulos da bancada (2A)', () => {
  it('cada módulo é uma section com h3 e uma lista dos itens, sem nada que receba o foco', async () => {
    const conteudo = await com([BACK], [['Java', 'back-end']]);

    const pagina = await abrir('pt', conteudo);
    const modulo = pagina.querySelector('section');

    expect(modulo?.querySelector(':scope > * h3, :scope > h3')?.textContent).toBe('Servidores');
    expect(textos(modulo ?? pagina, 'ul > li')).toEqual(['Java']);
    expect(pagina.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(0);
  });

  it('o ícone de cada módulo fica fora do leitor de tela', async () => {
    const conteudo = await com([BACK], [['Java', 'back-end']]);

    const pagina = await abrir('pt', conteudo);
    const desenhos = [...pagina.querySelectorAll('section svg')];

    expect(desenhos).toHaveLength(1);
    expect(desenhos.every((desenho) => desenho.closest('[aria-hidden="true"]'))).toBe(true);
  });

  it('a categoria com ícone mostra o dela; sem ícone, o neutro', async () => {
    const conteudo = await com(
      [{ ...BACK, icone: 'engrenagem' }, FRONT],
      [
        ['Java', 'back-end'],
        ['React', 'front-end'],
      ],
    );

    const icones = [...(await abrir('pt', conteudo)).querySelectorAll('section [data-icone]')];

    expect(icones.map((icone) => icone.getAttribute('data-icone'))).toEqual([
      'engrenagem',
      'neutro',
    ]);
  });

  it.each([
    ['pt', 'ligados em rede'],
    ['en', 'linked in a network'],
  ] as const)(
    'em %s, a categoria com rede vira o módulo da rede, com "%s" ao lado da contagem',
    async (idioma, marca) => {
      const conteudo = await com(
        [BACK, IA],
        [
          ['Java', 'back-end'],
          ['RAG', 'ia'],
          ['MCP', 'ia'],
        ],
      );

      const pagina = await abrir(idioma, conteudo);
      const redes = [...pagina.querySelectorAll('section[data-rede]')];

      expect(redes.map((rede) => rede.querySelector('h3')?.textContent)).toEqual([IA.nome[idioma]]);
      expect(redes[0]?.textContent).toContain(marca);
    },
  );

  it('sem categoria com rede, nenhum módulo é o da rede', async () => {
    const conteudo = await com([BACK], [['Java', 'back-end']]);

    expect((await abrir('pt', conteudo)).querySelectorAll('[data-rede]')).toHaveLength(0);
  });

  it('cada módulo leva o lugar dele na grade, para o CSS', async () => {
    const conteudo = await com(
      [BACK, IA],
      [
        ['Java', 'back-end'],
        ['RAG', 'ia'],
      ],
    );

    const modulos = [...(await abrir('pt', conteudo)).querySelectorAll('section')];

    expect(modulos.map((modulo) => modulo.getAttribute('data-tres'))).toEqual([
      'largura-1 altura-2 liga',
      'largura-2 altura-2 coluna-2',
    ]);
    expect(modulos.map((modulo) => modulo.getAttribute('data-duas'))).toEqual([
      'largura-2 desce-ultima',
      'largura-2',
    ]);
  });

  it('a categoria vazia fica fora da grade: o lugar é o dos módulos que aparecem', async () => {
    const conteudo = await com(
      [FRONT, BACK, IA],
      [
        ['Java', 'back-end'],
        ['RAG', 'ia'],
      ],
    );

    const modulos = [...(await abrir('pt', conteudo)).querySelectorAll('section')];

    expect(modulos.map((modulo) => modulo.getAttribute('data-tres'))).toEqual([
      'largura-1 altura-2 liga',
      'largura-2 altura-2 coluna-2',
    ]);
  });

  it('com a categoria da rede vazia, nenhum módulo é a rede, e a grade é a de sem rede', async () => {
    const conteudo = await com(
      [BACK, FRONT, IA],
      [
        ['Java', 'back-end'],
        ['React', 'front-end'],
      ],
    );

    const modulos = [...(await abrir('pt', conteudo)).querySelectorAll('section')];

    expect(modulos.filter((modulo) => modulo.hasAttribute('data-rede'))).toEqual([]);
    expect(modulos.map((modulo) => modulo.getAttribute('data-tres'))).toEqual([
      'largura-1 liga',
      'largura-2',
    ]);
  });
});

describe('peças da seção (R-36)', () => {
  it.each([
    ['pt', ['CI: testa, gera o build e publica', 'Contêiner Docker: onde a API roda']],
    ['en', ['CI: tests, builds and publishes', 'Docker container: where the API runs']],
  ] as const)(
    'em %s, as peças CI e Contêiner abrem a seção, com o nome do idioma',
    async (idioma, nomes) => {
      const { prelude } = await prerenderToNodeStream(<PecasDeHabilidades idioma={idioma} />);

      const pagina = lerHtml(`<body>${await text(prelude)}</body>`);
      const pecas = [...pagina.querySelectorAll('svg[role="img"]')];

      expect(
        pecas.map(
          (peca) => pagina.getElementById(peca.getAttribute('aria-labelledby') ?? '')?.textContent,
        ),
      ).toEqual(nomes);
      expect(pecas.every((peca) => !peca.closest('[aria-hidden="true"]'))).toBe(true);
    },
  );
});

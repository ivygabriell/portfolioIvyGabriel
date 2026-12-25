// Quem constrói no HTML do build (R-38), sem rodar script: é o estado parado do catálogo.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Conteudo } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { QuemConstroi } from './QuemConstroi';

async function lerConteudo(): Promise<Conteudo> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  return conteudo.valor;
}
async function abrir(idioma: Idioma, conteudo?: Conteudo): Promise<Document> {
  const { prelude } = await prerenderToNodeStream(
    <QuemConstroi idioma={idioma} conteudo={conteudo ?? (await lerConteudo())} />,
  );
  return lerHtml(`<body>${await text(prelude)}</body>`);
}
const lidos = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

describe('título', () => {
  const letras = (pagina: Document, seletor: string) =>
    [...pagina.querySelectorAll(`${seletor}[data-letra]`)].map((letra) =>
      letra.getAttribute('data-letra'),
    );

  it.each([
    ['pt', 'Quem constrói', 'QUEMCONSTRÓI'],
    ['en', 'Who builds', 'WHOBUILDS'],
  ] as const)(
    'em %s, o leitor de tela lê o nome inteiro, e as letras são só desenho',
    async (idioma, nome, desenho) => {
      const pagina = await abrir(idioma);

      expect(pagina.querySelector('h2#quem-constroi')?.textContent).toBe(nome);
      expect(letras(pagina, 'h2 [aria-hidden="true"] > ').join('')).toBe(desenho);
    },
  );

  it.each([
    ['pt', ['O', 'S', 'R', 'I']],
    ['en', ['B', 'I', 'L', 'S']],
  ] as const)(
    'em %s, quatro letras têm a cor do bot que as conserta',
    async (idioma, esperadas) => {
      const pagina = await abrir(idioma);

      expect(
        ['lead', 'designer', 'builder', 'revisao'].flatMap((bot) =>
          letras(pagina, `h2 [data-conserta="${bot}"]`),
        ),
      ).toEqual([...esperadas]);
    },
  );
});

describe('mensagem', () => {
  it.each([
    [
      'pt',
      'Mensagem fictícia sobre como trabalho com IA.',
      'trabalho com IA',
      'Quem decide sou eu.',
    ],
    ['en', 'Sample message about how I work with AI.', 'work with AI', 'I make the decisions.'],
  ] as const)(
    'em %s, traz a mensagem inteira, com o trecho em destaque, e quem decide',
    async (idioma, mensagem, destaque, quemDecide) => {
      const pagina = await abrir(idioma);

      expect(lidos(pagina, '.quem-constroi-fala p')).toEqual([mensagem, quemDecide]);
      expect(lidos(pagina, '.quem-constroi-fala strong')).toEqual([destaque]);
    },
  );

  it('sem o destaque, a mensagem fica inteira, sem marca nenhuma', async () => {
    const conteudo = await lerConteudo();
    const quemConstroi = { ...conteudo.site.quemConstroi, destaque: undefined };

    const pagina = await abrir('pt', { ...conteudo, site: { ...conteudo.site, quemConstroi } });

    expect(lidos(pagina, '.quem-constroi-mensagem')).toEqual([
      'Mensagem fictícia sobre como trabalho com IA.',
    ]);
    expect(lidos(pagina, '.quem-constroi-fala strong')).toEqual([]);
  });
});

describe('os quatro bots', () => {
  it.each([
    ['pt', ['Lead', 'Designer', 'Builder', 'Revisão'], 'função fictícia'],
    ['en', ['Lead', 'Designer', 'Builder', 'Review'], 'sample role'],
  ] as const)('em %s, cada um tem o nome e o que faz, em texto', async (idioma, nomes, funcao) => {
    const pagina = await abrir(idioma);

    expect(lidos(pagina, 'li h3')).toEqual([...nomes]);
    expect(lidos(pagina, 'li p')).toEqual([
      expect.stringContaining(funcao),
      expect.stringContaining(funcao),
      expect.stringContaining(funcao),
      expect.stringContaining(funcao),
    ]);
  });

  it('são enfeite, cada um na cor do seu papel', async () => {
    const pagina = await abrir('pt');

    const bots = [...pagina.querySelectorAll('li [data-bot]')];
    expect(bots.map((bot) => bot.getAttribute('aria-hidden'))).toEqual(Array(4).fill('true'));
    expect(bots.map((bot) => /bot-cor-(\w+)/.exec(bot.getAttribute('class') ?? '')?.[1])).toEqual([
      'lead',
      'designer',
      'builder',
      'revisao',
    ]);
  });

  it('sem JavaScript, não há botão de derrubar as letras', async () => {
    const pagina = await abrir('pt');

    expect(pagina.querySelectorAll('button')).toHaveLength(0);
  });
});

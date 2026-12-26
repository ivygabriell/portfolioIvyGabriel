// O ecossistema no HTML do build (R-37), sem rodar script: o mapa e as frases em lista.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { beforeAll, describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Conteudo, Projeto } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Ecossistema } from './Ecossistema';

let fixtures: Conteudo;
beforeAll(async () => {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  fixtures = conteudo.valor;
});

async function abrir(conteudo: Conteudo, idioma: Idioma = 'pt'): Promise<Document> {
  const { prelude } = await prerenderToNodeStream(
    <Ecossistema idioma={idioma} conteudo={conteudo} />,
  );
  return lerHtml(`<body>${await text(prelude)}</body>`);
}
const lidos = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

const nosDois = (texto: string) => ({ pt: texto, en: texto });
type Parada = NonNullable<Conteudo['site']['ecossistema']>['paradas'][number];
const parada = (projeto: string): Parada => ({ projeto, frase: nosDois(`frase de ${projeto}`) });
const metodo = (projeto: string): Parada => ({ ...parada(projeto), metodo: true });

/** O conteúdo das fixtures com estas paradas, cada uma com o projeto dela, sem ilustração. */
function com(paradas: Parada[], ligacao: 'planejada' | 'pronta' = 'planejada'): Conteudo {
  const projetos = paradas.map(({ projeto: id }): Projeto => ({
    id,
    titulo: nosDois(id),
    resumo: nosDois('Resumo.'),
    estado: 'em-inicio',
  }));
  return { ...fixtures, projetos, site: { ...fixtures.site, ecossistema: { ligacao, paradas } } };
}

describe('paradas do ecossistema', () => {
  it.each([
    [
      'pt',
      ['Projeto fictício', 'Projeto com planejada', 'Outro projeto fictício'],
      'recebe o pagamento fictício.',
    ],
    [
      'en',
      ['Sample project', 'Project with planned items', 'Another sample project'],
      'receives the sample payment.',
    ],
  ] as const)('em %s, mostra cada projeto e a frase, na ordem', async (idioma, nomes, frase) => {
    const pagina = await abrir(fixtures, idioma);

    expect(lidos(pagina, 'ol > li > h3')).toEqual([...nomes]);
    expect(lidos(pagina, 'ol > li > p')).toHaveLength(3);
    expect(lidos(pagina, 'ol > li > p')[0]).toBe(frase);
  });

  it('segue a ordem do conteúdo também com o método no meio', async () => {
    const pagina = await abrir(com([parada('a'), metodo('m'), parada('b')]));

    expect(lidos(pagina, 'ol > li > h3')).toEqual(['a', 'm', 'b']);
  });

  it('o leitor de tela ouve o título, a frase e uma lista só: o mapa fica de fora', async () => {
    const pagina = await abrir(fixtures);

    pagina.querySelectorAll('[aria-hidden="true"]').forEach((enfeite) => enfeite.remove());

    expect(pagina.querySelectorAll('ol, ul')).toHaveLength(1);
    expect(pagina.querySelector('section')?.textContent).toBe(
      'Ecossistema' +
        'Três projetos que trabalham juntos. A ligação entre eles é planejada.' +
        'Projeto fictíciorecebe o pagamento fictício.' +
        'Projeto com planejadadá uma nota de risco ao pagamento fictício.' +
        'Outro projeto fictíciocuida do método, fora do caminho.',
    );
  });

  it('não tem nada que receba o foco, a não ser a âncora do título', async () => {
    const pagina = await abrir(fixtures);

    expect(pagina.querySelectorAll('a, button, [tabindex]:not(h2)')).toHaveLength(0);
  });
});

describe('a frase da abertura', () => {
  it.each([
    ['pt', 'planejada', 'Dois projetos que trabalham juntos. A ligação entre eles é planejada.'],
    ['en', 'planejada', 'Two projects that work together. The link between them is planned.'],
    ['pt', 'pronta', 'Dois projetos que trabalham juntos.'],
    ['en', 'pronta', 'Two projects that work together.'],
  ] as const)('em %s, com a ligação %s: "%s"', async (idioma, ligacao, frase) => {
    const pagina = await abrir(com([parada('a'), parada('b')], ligacao), idioma);

    expect(lidos(pagina, '.secao-frase')).toEqual([frase]);
  });
});

describe('o mapa', () => {
  it('tem o nome, o disco e a ilustração de cada projeto', async () => {
    const pagina = await abrir(fixtures);

    expect(lidos(pagina, '.ecossistema-no b')).toEqual([
      'Projeto fictício',
      'Projeto com planejada',
      'Outro projeto fictício',
    ]);
    expect(pagina.querySelectorAll('.ecossistema-disco .projetos-ilustracao')).toHaveLength(3);
  });

  it('o projeto sem ilustração fica só com o disco de cor', async () => {
    const pagina = await abrir(com([parada('a'), parada('b')]));

    expect(pagina.querySelectorAll('.ecossistema-disco')).toHaveLength(2);
    expect(pagina.querySelectorAll('.projetos-ilustracao')).toHaveLength(0);
  });

  it('um bot sai de cada projeto do caminho, na cor dele, e o da Revisão anda no anel do método', async () => {
    const pagina = await abrir(fixtures);
    const cores = [...pagina.querySelectorAll('[data-bot]')].map(
      (bot) => /bot-cor-(\w+)/.exec(bot.getAttribute('class') ?? '')?.[1],
    );

    expect(cores).toEqual(['builder', 'topo', 'revisao']);
  });

  it('sem o método, não há anel nem bot nele', async () => {
    const pagina = await abrir(com([parada('a'), parada('b'), parada('c')]));

    expect(pagina.querySelectorAll('.ecossistema-anel')).toHaveLength(0);
    expect(pagina.querySelectorAll('[data-bot]')).toHaveLength(3);
  });

  it('o desenho tem lugar para três projetos: com quatro no caminho, fica só a lista inteira', async () => {
    const pagina = await abrir(
      com([parada('a'), parada('b'), parada('c'), parada('d'), metodo('m')]),
    );

    expect(lidos(pagina, 'ol > li > h3')).toEqual(['a', 'b', 'c', 'd', 'm']);
    expect(lidos(pagina, '.secao-frase')).toEqual([
      'Cinco projetos que trabalham juntos. A ligação entre eles é planejada.',
    ]);
    // Sem a classe que guarda a altura da viagem.
    expect(
      pagina.querySelectorAll('.ecossistema-com-mapa, .ecossistema-mapa, [data-ilha]'),
    ).toHaveLength(0);
    const comTres = await abrir(com([parada('a'), parada('b'), parada('c'), metodo('m')]));
    expect(comTres.querySelectorAll('section.ecossistema-com-mapa'), 'controle').toHaveLength(1);
  });
});

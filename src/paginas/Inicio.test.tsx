import { text } from 'node:stream/consumers';
import type { ReactNode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import type { Conteudo } from '../conteudo/esquemas';
import { carregarConteudo } from '../conteudo/ler';
import { SECOES } from '../idiomas/tipos';
import { Secao } from '../secoes/Secao';
import { Inicio } from './Inicio';
import { NaoEncontrada } from './NaoEncontrada';

async function conteudoFicticio(): Promise<Conteudo> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  return conteudo.valor;
}

async function abrir(pagina: ReactNode): Promise<Document> {
  const { prelude } = await prerenderToNodeStream(pagina);
  return lerHtml(`<body>${await text(prelude)}</body>`);
}

const textosDe = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

const NOS_DOIS = (texto: string) => ({ pt: texto, en: texto });

it('mostra como texto um conteúdo que parece HTML', async () => {
  const hostil = '<img src=x onerror=alert(1)>';
  const conteudo = await conteudoFicticio();
  const topo = {
    nome: hostil,
    titulo: NOS_DOIS(hostil),
    nivel: NOS_DOIS('júnior'),
    modalidade: NOS_DOIS('remoto'),
    frase: NOS_DOIS(hostil),
    foco: NOS_DOIS(hostil),
  };

  const pagina = await abrir(
    <Inicio idioma="pt" conteudo={{ ...conteudo, site: { ...conteudo.site, topo } }} />,
  );

  expect(pagina.querySelector('h1')?.textContent).toBe(hostil);
  expect(pagina.querySelector('img')).toBeNull();
});

it('a ordem das seções é a dos requisitos, também a das que ainda não têm componente', () => {
  expect(SECOES).toEqual([
    'projetos',
    'ecossistema',
    'quem-constroi',
    'habilidades',
    'experiencia',
    'sobre-mim',
    'certificacoes',
    'contato',
  ]);
});

describe('seção vazia (R-01 e R-36)', () => {
  const MENU = 'header nav[aria-label="Seções"] li a';
  // A ordem é a dos requisitos. O menu leva só às quatro do desenho e ao contato.
  const NA_PAGINA = [
    'Projetos',
    'Ecossistema',
    'Quem constrói',
    'Habilidades',
    'Experiência',
    'Sobre mim',
    'Certificações',
    'Contato',
  ];
  const NO_MENU = ['Projetos', 'Habilidades', 'Experiência', 'Sobre mim', 'Contato'];

  it.each([
    // Sem os projetos, o ecossistema fica sem paradas (R-37).
    ['projetos', ['Projetos', 'Ecossistema']],
    ['habilidades', ['Habilidades']],
    ['experiencias', ['Experiência']],
    ['certificacoes', ['Certificações']],
  ])('sem %s, a seção e o item do menu somem, e só eles', async (campo, somem) => {
    const conteudo = { ...(await conteudoFicticio()), [campo]: [] };

    const pagina = await abrir(<Inicio idioma="pt" conteudo={conteudo} />);

    expect(textosDe(pagina, 'h2')).toEqual(NA_PAGINA.filter((secao) => !somem.includes(secao)));
    expect(textosDe(pagina, MENU)).toEqual(NO_MENU.filter((secao) => !somem.includes(secao)));
  });

  it('sem texto, soft skills e prêmio, o sobre mim some, com o item do menu', async () => {
    const { site, ...resto } = await conteudoFicticio();
    const vazio = { ...resto, site: { ...site, sobreMim: { softSkills: [] } } };

    const pagina = await abrir(<Inicio idioma="pt" conteudo={vazio} />);

    expect(textosDe(pagina, 'h2')).toEqual(NA_PAGINA.filter((secao) => secao !== 'Sobre mim'));
    expect(textosDe(pagina, MENU)).toEqual(NO_MENU.filter((secao) => secao !== 'Sobre mim'));
  });

  // Como na tela: os dois primeiros antes da marca, e os outros depois, também quando falta um.
  it('a marca fica entre Habilidades e Experiência, também sem uma das seções', async () => {
    const conteudo = await conteudoFicticio();
    const itens = 'header nav[aria-label="Seções"] li';

    const inteira = await abrir(<Inicio idioma="pt" conteudo={conteudo} />);
    const semProjetos = await abrir(
      <Inicio idioma="pt" conteudo={{ ...conteudo, projetos: [] }} />,
    );

    expect(textosDe(inteira, itens).slice(1, 4)).toEqual(['Habilidades', 'Pessoa', 'Experiência']);
    expect(textosDe(semProjetos, itens).slice(0, 3)).toEqual([
      'Habilidades',
      'Pessoa',
      'Experiência',
    ]);
  });

  it.each([['texto'], ['softSkills'], ['premio']])(
    'só com %s, o sobre mim continua',
    async (parte) => {
      const { site, ...resto } = await conteudoFicticio();
      const { texto, softSkills, premio } = site.sobreMim;
      const conteudo = {
        ...resto,
        site: {
          ...site,
          sobreMim: {
            texto: parte === 'texto' ? texto : undefined,
            softSkills: parte === 'softSkills' ? softSkills : [],
            premio: parte === 'premio' ? premio : undefined,
          },
        },
      };

      const pagina = await abrir(<Inicio idioma="pt" conteudo={conteudo} />);

      expect(textosDe(pagina, 'h2')).toContain('Sobre mim');
    },
  );

  it('com menos de dois projetos no caminho, o ecossistema some', async () => {
    const conteudo = await conteudoFicticio();
    const { ecossistema } = conteudo.site;
    const [primeira] = ecossistema?.paradas ?? [];
    if (!ecossistema || !primeira) throw new Error('as fixtures não têm paradas');
    const site = { ...conteudo.site, ecossistema: { ...ecossistema, paradas: [primeira] } };

    const pagina = await abrir(<Inicio idioma="pt" conteudo={{ ...conteudo, site }} />);

    expect(textosDe(pagina, 'h2')).toEqual(NA_PAGINA.filter((secao) => secao !== 'Ecossistema'));
  });

  it('com um item só em cada pasta, só o ecossistema some', async () => {
    const { projetos, habilidades, experiencias, ...resto } = await conteudoFicticio();
    const conteudo = {
      ...resto,
      projetos: projetos.slice(0, 1),
      habilidades: habilidades.slice(0, 1),
      experiencias: experiencias.slice(0, 1),
    };

    const pagina = await abrir(<Inicio idioma="pt" conteudo={conteudo} />);

    expect(textosDe(pagina, 'h2')).toEqual(NA_PAGINA.filter((secao) => secao !== 'Ecossistema'));
  });

  it.each([
    [true, ['Voltar ao início', 'Ver os projetos']],
    [false, ['Voltar ao início']],
  ])('na 404, com projetos = %s, os links são %j', async (temProjetos, links) => {
    const pagina = await abrir(
      <NaoEncontrada idioma="pt" nome="Pessoa Fictícia" temProjetos={temProjetos} />,
    );

    expect(textosDe(pagina, 'main a')).toEqual(links);
  });
});

describe('conteúdo de cada seção', () => {
  it.each([
    ['projetos'],
    ['habilidades'],
    ['experiencia'],
    ['sobre-mim'],
    ['certificacoes'],
    ['contato'],
  ])('em %s, o h2 vem primeiro', async (ancora) => {
    const pagina = await abrir(<Inicio idioma="pt" conteudo={await conteudoFicticio()} />);
    const secao = pagina.querySelector(`section[aria-labelledby="${ancora}"]`);

    expect(secao?.firstElementChild?.id).toBe(ancora);
    expect(secao?.firstElementChild?.tagName).toBe('H2');
  });

  it.each([
    [
      'pt',
      'projetos',
      'Dois projetos que formam um sistema financeiro, e o método com que eu construo.',
    ],
    ['en', 'projetos', 'Two projects that form a financial system, and the method I build with.'],
    ['pt', 'habilidades', 'As peças com que eu construo.'],
    ['en', 'habilidades', 'The pieces I build with.'],
    ['pt', 'contato', 'Vamos conversar sobre uma vaga?'],
    ['en', 'contato', 'Shall we talk about a role?'],
  ] as const)('em %s, a frase de %s vem logo depois do h2: "%s"', async (idioma, ancora, frase) => {
    const pagina = await abrir(<Inicio idioma={idioma} conteudo={await conteudoFicticio()} />);

    expect(pagina.querySelector(`h2#${ancora} + .secao-frase`)?.textContent).toBe(frase);
  });

  // Pelos textos, e não pelas tags: o desenho de cada seção muda sem mexer aqui.
  it.each<[ancora: string, textos: (conteudo: Conteudo) => (string | undefined)[]]>([
    ['projetos', ({ projetos }) => projetos.map(({ titulo }) => titulo.pt)],
    ['ecossistema', ({ site }) => (site.ecossistema?.paradas ?? []).map(({ frase }) => frase.pt)],
    [
      'quem-constroi',
      ({ site }) => Object.values(site.quemConstroi.bots).map(({ funcao }) => funcao.pt),
    ],
    ['habilidades', ({ habilidades }) => habilidades.map(({ nome }) => nome)],
    ['sobre-mim', ({ site }) => (site.sobreMim.texto ?? []).map(({ pt }) => pt)],
    [
      'certificacoes',
      ({ certificacoes }) =>
        certificacoes.flatMap(({ grupos }) =>
          grupos.flatMap(({ temas }) => temas.map(({ pt }) => pt)),
        ),
    ],
    ['contato', ({ site }) => [site.contato.email]],
  ])('em %s, o conteúdo inteiro está na seção', async (ancora, textos) => {
    const conteudo = await conteudoFicticio();
    const esperados = textos(conteudo);
    const pagina = await abrir(<Inicio idioma="pt" conteudo={conteudo} />);
    const secao = pagina.querySelector(`section[aria-labelledby="${ancora}"]`)?.textContent ?? '';

    expect(esperados.length).toBeGreaterThan(0);
    expect(esperados.filter((texto) => !texto || !secao.includes(texto))).toEqual([]);
  });

  it('sem projeto de finanças, a frase da abertura some, sem parágrafo vazio', async () => {
    const conteudo = await conteudoFicticio();
    const projetos = conteudo.projetos.map((projeto) => ({ ...projeto, financas: undefined }));

    const pagina = await abrir(<Inicio idioma="pt" conteudo={{ ...conteudo, projetos }} />);
    const secao = pagina.querySelector('section[aria-labelledby="projetos"]');

    for (const { titulo } of projetos) expect(secao?.textContent).toContain(titulo.pt);
    expect(secao?.querySelector('.secao-frase')).toBeNull();
  });

  it('a classe da seção vale para o título e a frase, e não tira a que todas têm', async () => {
    const pagina = await abrir(<Secao id="contato" idioma="pt" className="contato" frase="Oi" />);

    expect(textosDe(pagina, '.secao.contato > :is(h2, .secao-frase)')).toEqual(['Contato', 'Oi']);
  });

  it('a seção que ainda não tem componente fica só com o título', async () => {
    const pagina = await abrir(<Inicio idioma="pt" conteudo={await conteudoFicticio()} />);
    const secao = pagina.querySelector('section[aria-labelledby="experiencia"]');

    expect([...(secao?.children ?? [])].map((filho) => filho.tagName)).toEqual(['H2']);
  });
});

describe('currículo (R-12)', () => {
  const CURRICULO = { endereco: '/curriculo/pt.pdf', arquivo: 'pessoa-ficticia-curriculo-pt' };
  const LINKS = 'a[href^="/curriculo/"]';

  it('com o PDF, o botão está no topo e no contato, e os dois baixam o mesmo arquivo', async () => {
    const conteudo = await conteudoFicticio();

    const pagina = await abrir(<Inicio idioma="pt" conteudo={conteudo} curriculo={CURRICULO} />);

    const links = [...pagina.querySelectorAll(LINKS)];
    expect(links).toHaveLength(2);
    expect(
      ['.topo', '.contato'].map((lugar) => pagina.querySelectorAll(`${lugar} ${LINKS}`).length),
    ).toEqual([1, 1]);
    for (const link of links) {
      expect(link.textContent).toBe('Currículo (PDF)');
      expect(link.getAttribute('href')).toBe(CURRICULO.endereco);
      expect(link.getAttribute('download')).toBe(CURRICULO.arquivo);
    }
  });

  it('sem o PDF, o botão some nos dois lugares, e Contato vira o principal no topo', async () => {
    const pagina = await abrir(<Inicio idioma="pt" conteudo={await conteudoFicticio()} />);

    expect(pagina.querySelectorAll(LINKS)).toHaveLength(0);
    expect(textosDe(pagina, 'main .botao-principal')).toEqual(['Contato']);
  });
});

describe('contato do rodapé', () => {
  it.each([
    ['linkedin', ['E-mail', 'GitHub']],
    ['github', ['E-mail', 'LinkedIn']],
  ])('sem o %s, só aquele link some', async (campo, links) => {
    const conteudo = await conteudoFicticio();
    const contato = { ...conteudo.site.contato, [campo]: undefined };

    const pagina = await abrir(
      <Inicio idioma="pt" conteudo={{ ...conteudo, site: { ...conteudo.site, contato } }} />,
    );

    expect(textosDe(pagina, 'footer .rodape-contato a')).toEqual(links);
  });
});

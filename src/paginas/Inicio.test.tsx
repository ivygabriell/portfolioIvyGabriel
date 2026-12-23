import { text } from 'node:stream/consumers';
import type { ReactNode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import type { Conteudo } from '../conteudo/esquemas';
import { carregarConteudo } from '../conteudo/ler';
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

describe('seção vazia (R-01 e R-36)', () => {
  it.each([
    ['projetos', 'Projetos'],
    ['habilidades', 'Habilidades'],
    ['experiencias', 'Experiência'],
  ])('sem %s, a seção e o item do menu somem, e só eles', async (campo, nome) => {
    const conteudo = { ...(await conteudoFicticio()), [campo]: [] };
    const restantes = ['Projetos', 'Habilidades', 'Experiência', 'Sobre mim', 'Contato'].filter(
      (secao) => secao !== nome,
    );

    const pagina = await abrir(<Inicio idioma="pt" conteudo={conteudo} />);

    expect(textosDe(pagina, 'h2')).toEqual(restantes);
    expect(textosDe(pagina, 'header nav[aria-label="Seções"] a')).toEqual(restantes);
  });

  it('sem texto, soft skills, prêmio e certificações, o sobre mim some, com o item do menu', async () => {
    const { site, ...resto } = await conteudoFicticio();
    const vazio = { ...resto, site: { ...site, sobreMim: { softSkills: [] } }, certificacoes: [] };

    const pagina = await abrir(<Inicio idioma="pt" conteudo={vazio} />);

    const restantes = ['Projetos', 'Habilidades', 'Experiência', 'Contato'];
    expect(textosDe(pagina, 'h2')).toEqual(restantes);
    expect(textosDe(pagina, 'header nav[aria-label="Seções"] a')).toEqual(restantes);
  });

  it.each([['texto'], ['softSkills'], ['premio'], ['certificacoes']])(
    'só com %s, o sobre mim continua',
    async (parte) => {
      const { site, certificacoes, ...resto } = await conteudoFicticio();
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
        certificacoes: parte === 'certificacoes' ? certificacoes : [],
      };

      const pagina = await abrir(<Inicio idioma="pt" conteudo={conteudo} />);

      expect(textosDe(pagina, 'h2')).toContain('Sobre mim');
    },
  );

  it('com um item só em cada pasta, todas as seções continuam', async () => {
    const { projetos, habilidades, experiencias, ...resto } = await conteudoFicticio();
    const conteudo = {
      ...resto,
      projetos: projetos.slice(0, 1),
      habilidades: habilidades.slice(0, 1),
      experiencias: experiencias.slice(0, 1),
    };

    const pagina = await abrir(<Inicio idioma="pt" conteudo={conteudo} />);

    expect(textosDe(pagina, 'h2')).toHaveLength(5);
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
  it('na abertura do sobre mim, o h2 vem primeiro, com a peça Autenticação ao lado', async () => {
    const pagina = await abrir(<Inicio idioma="pt" conteudo={await conteudoFicticio()} />);
    const secao = pagina.querySelector('section[aria-labelledby="sobre-mim"]');
    const abertura = secao?.querySelector(':scope > .inicio-abertura');

    expect(secao?.querySelector('h2, h3, p, svg, li')?.id).toBe('sobre-mim');
    expect(abertura?.querySelectorAll('svg[role="img"]')).toHaveLength(1);
    expect(secao?.querySelectorAll('h3')).toHaveLength(2);
  });

  it('na seção de habilidades, o h2 vem primeiro no HTML, antes da frase, das peças e dos módulos', async () => {
    const pagina = await abrir(<Inicio idioma="pt" conteudo={await conteudoFicticio()} />);
    const secao = pagina.querySelector('section[aria-labelledby="habilidades"]');

    expect(secao?.querySelector('h2, h3, p, svg, li')?.tagName).toBe('H2');
    expect(secao?.querySelectorAll('h3').length).toBeGreaterThan(0);
  });

  // A abertura da seção (2A): o h2 e a frase, à esquerda, e as peças, que o CSS põe à direita,
  // na altura do título.
  it.each([
    ['pt', 'As peças com que eu construo.'],
    ['en', 'The pieces I build with.'],
  ] as const)(
    'em %s, a abertura de habilidades junta o h2, a frase e as peças',
    async (idioma, frase) => {
      const pagina = await abrir(<Inicio idioma={idioma} conteudo={await conteudoFicticio()} />);
      const abertura = pagina.querySelector(
        'section[aria-labelledby="habilidades"] > .inicio-abertura',
      );

      expect(abertura?.querySelector('h2')?.id).toBe('habilidades');
      expect(abertura?.querySelector('.inicio-frase')?.textContent).toBe(frase);
      expect(abertura?.querySelectorAll('svg[role="img"]')).toHaveLength(2);
    },
  );

  it.each([
    ['pt', 'Dois projetos que formam um sistema financeiro.'],
    ['en', 'Two projects that form a financial system.'],
  ] as const)(
    'em %s, a abertura de projetos junta o h2, a frase e a peça API, antes dos projetos',
    async (idioma, frase) => {
      const pagina = await abrir(<Inicio idioma={idioma} conteudo={await conteudoFicticio()} />);
      const secao = pagina.querySelector('section[aria-labelledby="projetos"]');
      const abertura = secao?.querySelector(':scope > .inicio-abertura');

      expect(secao?.querySelector('h2, h3, p, svg, li')?.id).toBe('projetos');
      expect(abertura?.querySelector('.inicio-frase')?.textContent).toBe(frase);
      expect(abertura?.querySelectorAll('svg[role="img"]')).toHaveLength(1);
      expect(secao?.querySelectorAll('article')).toHaveLength(4);
    },
  );

  it('sem projeto de finanças, a frase da abertura some, sem parágrafo vazio', async () => {
    const conteudo = await conteudoFicticio();
    const projetos = conteudo.projetos.map((projeto) => ({ ...projeto, financas: undefined }));

    const pagina = await abrir(<Inicio idioma="pt" conteudo={{ ...conteudo, projetos }} />);
    const secao = pagina.querySelector('section[aria-labelledby="projetos"]');

    expect(secao?.querySelectorAll('article')).toHaveLength(4);
    expect(secao?.querySelector('.inicio-frase')).toBeNull();
  });

  it.each([
    ['pt', 'Cada trabalho é um registro.'],
    ['en', 'Each job is a log entry.'],
  ] as const)(
    'em %s, a abertura da experiência junta o h2, a frase e o bot, antes dos registros',
    async (idioma, frase) => {
      const pagina = await abrir(<Inicio idioma={idioma} conteudo={await conteudoFicticio()} />);
      const secao = pagina.querySelector('section[aria-labelledby="experiencia"]');
      const abertura = secao?.querySelector(':scope > .inicio-abertura');

      expect(secao?.querySelector('h2, h3, p, svg, li')?.id).toBe('experiencia');
      expect(abertura?.querySelector('.inicio-frase')?.textContent).toBe(frase);
      // A Revisão é enfeite: fica de pé na impressora, que vem logo depois da abertura.
      expect(abertura?.querySelector('[aria-hidden="true"] [data-bot="revisao"]')).not.toBeNull();
      expect(abertura?.nextElementSibling?.className).toBe('experiencia');
      expect(secao?.querySelectorAll('ol > li > article')).toHaveLength(2);
    },
  );
});

describe('currículo (R-12)', () => {
  const CURRICULO = { endereco: '/curriculo/pt.pdf', arquivo: 'pessoa-ficticia-curriculo-pt' };
  const LINKS = 'a[href^="/curriculo/"]';

  it('com o PDF, o botão está no menu, no topo e no contato, e os três baixam o mesmo arquivo', async () => {
    const conteudo = await conteudoFicticio();

    const pagina = await abrir(<Inicio idioma="pt" conteudo={conteudo} curriculo={CURRICULO} />);

    const links = [...pagina.querySelectorAll(LINKS)];
    expect(
      links.map((link) => link.closest('.menu, .topo, .contato')?.className.split(' ')[0]),
    ).toEqual(['menu', 'topo', 'contato']);
    for (const link of links) {
      expect(link.textContent).toBe('Currículo (PDF)');
      expect(link.getAttribute('href')).toBe(CURRICULO.endereco);
      expect(link.getAttribute('download')).toBe(CURRICULO.arquivo);
    }
  });

  it('sem o PDF, o botão some nos três lugares, e Contato vira o principal no topo', async () => {
    const pagina = await abrir(<Inicio idioma="pt" conteudo={await conteudoFicticio()} />);

    expect(pagina.querySelectorAll(LINKS)).toHaveLength(0);
    expect(pagina.querySelector('.menu-curriculo')).toBeNull();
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

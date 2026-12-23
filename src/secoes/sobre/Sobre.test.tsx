// A seção sobre mim no HTML do build (R-19, 4B), sem rodar script: o que vale aqui vale também sem
// JavaScript. Os cordões, os tamanhos e as colunas são conferidos no navegador, em
// tests/tela/sobre.spec.ts, e o agrupamento por emissor, em emissores.test.ts.
import { readFile } from 'node:fs/promises';
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Certificacao, Conteudo, Premio, Site } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { PecasDoSobre, Sobre } from './Sobre';

async function conteudoFicticio(): Promise<Conteudo> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  return conteudo.valor;
}

/** O conteúdo das fixtures com estas trocas no sobre mim e nas certificações. */
async function com(
  sobreMim: Partial<Site['sobreMim']>,
  certificacoes?: Certificacao[],
): Promise<Conteudo> {
  const conteudo = await conteudoFicticio();
  return {
    ...conteudo,
    site: { ...conteudo.site, sobreMim: { ...conteudo.site.sobreMim, ...sobreMim } },
    certificacoes: certificacoes ?? conteudo.certificacoes,
  };
}

async function abrir(idioma: Idioma, conteudo: Conteudo): Promise<Document> {
  const { prelude } = await prerenderToNodeStream(<Sobre idioma={idioma} conteudo={conteudo} />);
  return lerHtml(`<body>${await text(prelude)}</body>`);
}

/** O texto de cada elemento como quem ouve o recebe: sem os enfeites e com um espaço só. */
function lidos(pagina: Document | Element, seletor: string): string[] {
  return [...pagina.querySelectorAll(seletor)].map((elemento) => {
    const copia = elemento.cloneNode(true) as Element;
    for (const enfeite of copia.querySelectorAll('[aria-hidden="true"]')) enfeite.remove();
    return (copia.textContent ?? '').replace(/\s+/g, ' ').trim();
  });
}

const nomeDaLista = (pagina: Document, lista: Element | null) =>
  pagina.getElementById(lista?.getAttribute('aria-labelledby') ?? '')?.textContent;

const CRACHA = '.sobre-cracha';
const PREMIO = 'figure';
const CARTAO = '.sobre-cartao';

const nosDois = (nome: string) => ({ pt: nome, en: nome });
const curso = (id: string, emissor: string, horas: number, temas: string[]): Certificacao => ({
  id,
  nome: nosDois('Curso'),
  emissor,
  horas,
  temas: temas.map(nosDois),
});

describe('crachá (4B)', () => {
  it.each([
    ['pt', 'Acesso · sobre mim', 'Acessos liberados', ['Comunicação liberado', 'Foco liberado']],
    ['en', 'Access · about me', 'Access granted', ['Communication granted', 'Focus granted']],
  ] as const)(
    'em %s, mostra o rótulo, o texto e as soft skills como lista, cada uma com o estado escrito',
    async (idioma, rotulo, acessos, itens) => {
      const conteudo = await com({
        texto: { pt: 'Quem eu sou.', en: 'Who I am.' },
        softSkills: [
          { pt: 'Comunicação', en: 'Communication' },
          { pt: 'Foco', en: 'Focus' },
        ],
      });

      const pagina = await abrir(idioma, conteudo);
      const cracha = pagina.querySelector(CRACHA);

      expect(cracha?.textContent).toContain(rotulo);
      expect(cracha?.textContent).toContain(idioma === 'pt' ? 'Quem eu sou.' : 'Who I am.');
      expect(nomeDaLista(pagina, cracha?.querySelector('ul') ?? null)).toBe(acessos);
      expect(lidos(pagina, `${CRACHA} li`)).toEqual(itens);
    },
  );

  it('sem soft skills, a lista e o título dela somem, e o texto fica', async () => {
    const pagina = await abrir('pt', await com({ texto: nosDois('Quem eu sou.'), softSkills: [] }));

    expect(pagina.querySelector(CRACHA)?.textContent).toContain('Quem eu sou.');
    expect(pagina.querySelector(`${CRACHA} ul`)).toBeNull();
    expect(pagina.querySelector(CRACHA)?.textContent).not.toContain('Acessos liberados');
    expect(pagina.querySelector('.sobre-acessos')).toBeNull();
  });

  it('sem texto, o crachá fica com a faixa e a lista, sem parágrafo vazio', async () => {
    const pagina = await abrir('pt', await com({ texto: undefined }));

    expect(pagina.querySelector(CRACHA)?.textContent).toContain('Acesso · sobre mim');
    expect(pagina.querySelectorAll(`${CRACHA} li`)).toHaveLength(5);
    expect(pagina.querySelector('.sobre-texto')).toBeNull();
  });

  it('sem texto e sem soft skills, só o crachá some', async () => {
    const pagina = await abrir('pt', await com({ texto: undefined, softSkills: [] }));

    expect(pagina.querySelector(CRACHA)).toBeNull();
    expect(pagina.querySelectorAll(PREMIO)).toHaveLength(1);
    expect(pagina.querySelectorAll(CARTAO)).toHaveLength(1);
  });
});

describe('prêmio (4B)', () => {
  const premio: Premio = {
    colocacao: 1,
    evento: { pt: 'na Maratona Fictícia', en: 'at the Sample Marathon' },
    duracao: { pt: '48 horas', en: '48 hours' },
    valor: { pt: 'Prêmio de exemplo', en: 'Sample prize' },
    frase: { pt: 'o que foi feito.', en: 'what was done.' },
    link: 'https://exemplo.test/post',
  };

  it.each([
    [
      'pt',
      '1º lugar na Maratona Fictícia',
      ['48 horas: o que foi feito.', 'Prêmio de exemplo'],
      'Ver o post sobre o prêmio',
    ],
    [
      'en',
      '1st place at the Sample Marathon',
      ['48 hours: what was done.', 'Sample prize'],
      'See the post about the award',
    ],
  ] as const)(
    'em %s, a legenda da figura traz a colocação, o evento, a duração, o valor e o link',
    async (idioma, titulo, linhas, link) => {
      const pagina = await abrir(idioma, await com({ premio }));

      expect(lidos(pagina, 'figure > figcaption h3')).toEqual([titulo]);
      expect(lidos(pagina, 'figure > figcaption p')).toEqual([...linhas]);
      expect(lidos(pagina, 'figure > figcaption a')).toEqual([link]);
      expect(pagina.querySelector('figure a')?.getAttribute('href')).toBe(premio.link);
    },
  );

  it.each([
    [1, '1st place'],
    [2, '2nd place'],
    [3, '3rd place'],
    [4, '4th place'],
    [11, '11th place'],
    [22, '22nd place'],
  ])('em inglês, a colocação %s vira "%s"', async (colocacao, lugar) => {
    const pagina = await abrir('en', await com({ premio: { ...premio, colocacao } }));

    expect(lidos(pagina, 'figure h3')).toEqual([`${lugar} at the Sample Marathon`]);
  });

  it('a medalha é desenho, fora do leitor de tela, com a mesma colocação', async () => {
    const pagina = await abrir('pt', await com({ premio }));
    const medalha = pagina.querySelector('figure .sobre-disco');

    expect(medalha?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect([...(medalha?.querySelectorAll('text') ?? [])].map((t) => t.textContent)).toEqual([
      '1º',
      'lugar',
    ]);
  });

  it('sem link, só o link some', async () => {
    const pagina = await abrir('pt', await com({ premio: { ...premio, link: undefined } }));

    expect(pagina.querySelector('figure a')).toBeNull();
    expect(lidos(pagina, 'figure h3')).toEqual(['1º lugar na Maratona Fictícia']);
    expect(lidos(pagina, 'figure p')).toHaveLength(2);
  });

  it('sem prêmio, a medalha, a argola e a fita somem, e o resto fica', async () => {
    const pagina = await abrir('pt', await com({ premio: undefined }));

    expect(pagina.querySelector(PREMIO)).toBeNull();
    expect(pagina.querySelector('.sobre-argola, .sobre-fita, .sobre-disco')).toBeNull();
    expect(pagina.querySelectorAll(CRACHA)).toHaveLength(1);
    expect(pagina.querySelectorAll(CARTAO)).toHaveLength(1);
  });
});

describe('cordões (R-36)', () => {
  const cordoes = async (conteudo: Conteudo) =>
    [...(await abrir('pt', conteudo)).querySelectorAll('.sobre-cordao')].map((cordao) =>
      cordao.getAttribute('data-cordao'),
    );
  const semCracha = { texto: undefined, softSkills: [] };

  it('com o crachá e o prêmio, há o da peça, o do crachá e o que sai do trilho no celular', async () => {
    expect(await cordoes(await com({}))).toEqual(['peca', 'reto', 'cracha', 'trilho']);
  });

  it('sem prêmio, o cordão da medalha some', async () => {
    expect(await cordoes(await com({ premio: undefined }))).toEqual(['peca', 'reto', 'cracha']);
  });

  it('sem crachá, a medalha pende direto do cordão da peça', async () => {
    expect(await cordoes(await com(semCracha))).toEqual(['peca', 'reto']);
  });

  it('só com as certificações, não sobra cordão', async () => {
    expect(await cordoes(await com({ ...semCracha, premio: undefined }))).toEqual([]);
  });
});

describe('certificações (4B)', () => {
  it.each([
    ['pt', 'Certificações', 'Escola Fictícia · 60 horas de cursos', 'Testes automatizados'],
    ['en', 'Certifications', 'Escola Fictícia · 60 hours of courses', 'Automated testing'],
  ] as const)(
    'em %s, mostra o emissor, as horas somadas e os temas numa lista com o nome do emissor',
    async (idioma, titulo, emissor, tema) => {
      const pagina = await abrir(idioma, await conteudoFicticio());
      const lista = pagina.querySelector(`${CARTAO} ul`);

      expect(lidos(pagina, '.sobre-certificacoes h3')).toEqual([titulo]);
      expect(nomeDaLista(pagina, lista)).toBe(emissor);
      expect(lista?.querySelectorAll('li')).toHaveLength(15);
      expect(lista?.querySelector('li')?.textContent).toBe(tema);
    },
  );

  it.each([
    ['pt', 1, 'Escola A · 1 hora de cursos'],
    ['pt', 1200, 'Escola A · 1.200 horas de cursos'],
    ['en', 1, 'Escola A · 1 hour of courses'],
    ['en', 1200, 'Escola A · 1,200 hours of courses'],
  ] as const)('em %s com %s horas, a linha diz "%s"', async (idioma, horas, linha) => {
    const pagina = await abrir(idioma, await com({}, [curso('a', 'Escola A', horas, ['CSS'])]));

    expect(nomeDaLista(pagina, pagina.querySelector(`${CARTAO} ul`))).toBe(linha);
  });

  it('sem horas, a linha diz só o emissor', async () => {
    const semHoras = { ...curso('a', 'Escola A', 1, ['CSS']), horas: undefined };
    const pagina = await abrir('pt', await com({}, [semHoras]));

    expect(nomeDaLista(pagina, pagina.querySelector(`${CARTAO} ul`))).toBe('Escola A');
  });

  it('com dois emissores, há um cartão para cada um, só com os temas dele, sob um título só', async () => {
    const pagina = await abrir(
      'pt',
      await com({}, [curso('a', 'Escola A', 40, ['CSS']), curso('b', 'Escola B', 8, ['Redes'])]),
    );
    const listas = [...pagina.querySelectorAll(`${CARTAO} ul`)];

    expect(listas.map((lista) => [nomeDaLista(pagina, lista), lista.textContent])).toEqual([
      ['Escola A · 40 horas de cursos', 'CSS'],
      ['Escola B · 8 horas de cursos', 'Redes'],
    ]);
    expect(pagina.querySelectorAll('.sobre-certificacoes :is(h3, h4)')).toHaveLength(1);
  });

  it('sem certificações, o cartão e o título somem, e o resto fica', async () => {
    const pagina = await abrir('pt', await com({}, []));

    expect(pagina.querySelector('.sobre-certificacoes')).toBeNull();
    expect(pagina.querySelectorAll(CRACHA)).toHaveLength(1);
    expect(pagina.querySelectorAll(PREMIO)).toHaveLength(1);
  });
});

describe('só desenho', () => {
  it('nada recebe o foco nem é controle, fora o link do prêmio', async () => {
    const pagina = await abrir('pt', await conteudoFicticio());

    expect(
      [...pagina.querySelectorAll('a, button, input, [tabindex], [role]')].map((e) => e.tagName),
    ).toEqual(['A']);
  });

  it('todo desenho fica fora do leitor de tela', async () => {
    const pagina = await abrir('pt', await conteudoFicticio());
    const desenhos = [...pagina.querySelectorAll('svg')];

    expect(desenhos.length).toBeGreaterThan(8);
    expect(desenhos.filter((desenho) => !desenho.closest('[aria-hidden="true"]'))).toEqual([]);
  });

  it('mostra como texto o conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const conteudo = await com(
      {
        texto: nosDois(hostil),
        softSkills: [nosDois(hostil)],
        premio: {
          colocacao: 1,
          evento: nosDois(hostil),
          duracao: nosDois(hostil),
          valor: nosDois(hostil),
          frase: nosDois(hostil),
        },
      },
      [curso('a', hostil, 1, [hostil])],
    );

    const pagina = await abrir('pt', conteudo);

    expect(pagina.querySelector('img')).toBeNull();
    expect(pagina.querySelector('.sobre-texto')?.textContent).toBe(hostil);
    expect(lidos(pagina, 'figure h3')).toEqual([`1º lugar ${hostil}`]);
    expect(lidos(pagina, `${CARTAO} li`)).toEqual([hostil]);
  });
});

describe('peça da seção (R-36)', () => {
  it.each([
    ['pt', 'Autenticação com token JWT: libera ou barra a requisição'],
    ['en', 'Authentication with a JWT token: allows or blocks the request'],
  ] as const)(
    'em %s, a peça Autenticação aparece ligada, com o nome do idioma',
    async (idioma, nome) => {
      const { prelude } = await prerenderToNodeStream(<PecasDoSobre idioma={idioma} />);

      const pagina = lerHtml(`<body>${await text(prelude)}</body>`);
      const peca = pagina.querySelector('svg[role="img"]');

      expect(nomeDaLista(pagina, peca)).toBe(nome);
      expect(peca?.getAttribute('data-estado')).toBe('ligada');
      expect(peca?.closest('[aria-hidden="true"]')).toBeNull();
    },
  );
});

// O Chromium tira do nome acessível os nós de texto que só têm espaço, e o React põe cada {valor} num
// nó: o título do prêmio chegava ao leitor de tela como "2ºlugarno Evento Fictício".
describe('nomes lidos com os espaços', () => {
  const comNoSoDeEspaco = (nomes: Element[]) =>
    nomes
      .filter((nome) =>
        [...nome.childNodes].some((no) => no.nodeType === no.TEXT_NODE && !no.nodeValue?.trim()),
      )
      .map((nome) => nome.textContent);

  it('controle: acusa o título com um valor em cada nó', () => {
    const pagina = lerHtml('<body><h3>2º<!-- --> <!-- -->lugar</h3><h3>2º lugar</h3></body>');

    expect(comNoSoDeEspaco([...pagina.querySelectorAll('h3')])).toEqual(['2º lugar']);
  });

  it.each(['pt', 'en'] as const)(
    'em %s, os títulos e o link não têm nó só de espaço',
    async (idioma) => {
      const pagina = await abrir(idioma, await conteudoFicticio());
      const nomes = [...pagina.querySelectorAll('h3, a')];

      expect(nomes).toHaveLength(3);
      expect(comNoSoDeEspaco(nomes)).toEqual([]);
    },
  );
});

// Os testes de tela montam cada falta tirando elementos da página inteira. A tabela e o montarFalta
// são a cópia dos de tests/tela/sobre.spec.ts, que só importa de tests/apoio/: mude as duas juntas.
// Aqui, cada montagem é igual ao que o componente gera com aquele conteúdo, fora os ids.
interface Falta {
  /** O que some da seção. */
  readonly tirar?: readonly string[];
  /** A classe que o elemento ganha ou perde. */
  readonly classe?: readonly [seletor: string, classe: string];
  /** O que aparece duas vezes, com ids próprios. */
  readonly duplicar?: string;
}

const FALTAS = {
  completo: {},
  'sem soft skills': { tirar: ['.sobre-acessos'] },
  'sem texto': { tirar: ['.sobre-texto'] },
  'sem texto e sem soft skills': {
    tirar: ['.sobre-cracha', '[data-cordao="cracha"]', '[data-cordao="trilho"]'],
    classe: ['.sobre-varal', 'sobre-varal-sem-cracha'],
  },
  'prêmio sem link': { tirar: ['.sobre-premio a'] },
  'sem prêmio': { tirar: ['.sobre-premio'] },
  'sem certificações': { tirar: ['.sobre-certificacoes'] },
  'só as certificações': { tirar: ['.sobre-varal'] },
  'dois emissores': {
    duplicar: '.sobre-emissor',
    classe: ['.sobre-certificacoes', 'sobre-um-emissor'],
  },
} as const satisfies Record<string, Falta>;

type NomeDaFalta = keyof typeof FALTAS;

/** Roda na página (locator.evaluate): não usa nada de fora dela. */
function montarFalta(secao: Element, { tirar = [], classe, duplicar }: Falta): void {
  const achar = (seletor: string) => {
    const elemento = secao.querySelector(seletor);
    if (!elemento) throw new Error(`a página das fixtures não tem ${seletor}`);
    return elemento;
  };
  for (const seletor of tirar) achar(seletor).remove();
  if (classe) achar(classe[0]).classList.toggle(classe[1]);
  if (duplicar) {
    const copia = achar(duplicar).cloneNode(true) as Element;
    for (const elemento of copia.querySelectorAll('[id]')) elemento.id = `${elemento.id}-copia`;
    for (const elemento of copia.querySelectorAll('[aria-labelledby]'))
      elemento.setAttribute('aria-labelledby', `${elemento.getAttribute('aria-labelledby')}-copia`);
    for (const elemento of copia.querySelectorAll('[fill^="url("]'))
      elemento.setAttribute('fill', `url(#${copia.querySelector('pattern')?.id})`);
    achar(duplicar).after(copia);
  }
}
describe('faltas montadas nos testes de tela', () => {
  const OUTRO = 'Outra escola';
  /** O corpo sem os ids, que mudam com o que há na página, e com o nome de um emissor só. */
  const comparavel = (pagina: Document) => {
    for (const elemento of pagina.querySelectorAll('[id], [aria-labelledby], [fill]')) {
      elemento.removeAttribute('id');
      elemento.removeAttribute('aria-labelledby');
      elemento.removeAttribute('fill');
    }
    const linhas = pagina.querySelectorAll('.sobre-linha-do-emissor');
    for (const linha of linhas)
      linha.textContent = linha.textContent.replace(OUTRO, 'Escola Fictícia');
    return pagina.body;
  };
  const premioSemLink = async () => {
    const { premio } = (await conteudoFicticio()).site.sobreMim;
    return premio && { ...premio, link: undefined };
  };
  const doisEmissores = async () => {
    const { certificacoes } = await conteudoFicticio();
    const outras = certificacoes.map((item) => ({ ...item, emissor: OUTRO }));
    return [...certificacoes, ...outras];
  };
  const conteudos: Record<NomeDaFalta, () => Promise<Conteudo>> = {
    completo: () => com({}),
    'sem soft skills': () => com({ softSkills: [] }),
    'sem texto': () => com({ texto: undefined }),
    'sem texto e sem soft skills': () => com({ texto: undefined, softSkills: [] }),
    'prêmio sem link': async () => com({ premio: await premioSemLink() }),
    'sem prêmio': () => com({ premio: undefined }),
    'sem certificações': () => com({}, []),
    'só as certificações': () => com({ texto: undefined, softSkills: [], premio: undefined }),
    'dois emissores': async () => com({}, await doisEmissores()),
  };

  it('a tabela e o montarFalta são iguais aos do teste de tela', async () => {
    const trecho = (arquivo: string) =>
      /^interface Falta \{.*?^function montarFalta.*?^\}$/ms.exec(arquivo)?.[0];
    const [daqui, daTela] = await Promise.all(
      ['src/secoes/sobre/Sobre.test.tsx', 'tests/tela/sobre.spec.ts'].map((caminho) =>
        readFile(caminho, 'utf8'),
      ),
    );

    expect(trecho(daqui ?? '')).toContain('montarFalta');
    expect(trecho(daqui ?? '')).toBe(trecho(daTela ?? ''));
  });

  it('controle: acusa a montagem que deixa sobrar um cordão', async () => {
    const montada = await abrir('pt', await conteudoFicticio());
    montarFalta(montada.body, { tirar: ['.sobre-cracha'] });
    const gerada = await abrir('pt', await conteudos['sem texto e sem soft skills']());

    expect(comparavel(montada).isEqualNode(comparavel(gerada))).toBe(false);
  });

  it.each(Object.keys(FALTAS) as NomeDaFalta[])('"%s" é igual ao componente', async (nome) => {
    const montada = await abrir('pt', await conteudoFicticio());
    montarFalta(montada.body, FALTAS[nome]);
    const gerada = await abrir('pt', await conteudos[nome]());

    expect(comparavel(montada).isEqualNode(comparavel(gerada))).toBe(true);
  });
});

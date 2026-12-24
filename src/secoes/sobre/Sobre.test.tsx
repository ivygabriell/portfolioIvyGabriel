// A seção sobre mim no HTML do build (R-19), sem rodar script: o que vale aqui vale também sem
// JavaScript. A seção no navegador é conferida em tests/tela/sobre.spec.ts, e o agrupamento por
// emissor, em emissores.test.ts.
import { readFile } from 'node:fs/promises';
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Certificacao, Conteudo, Premio, Site } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Sobre } from './Sobre';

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

const TEXTO = '.sobre-texto';
const ACESSOS = '.sobre-acessos';
const PREMIO = '.sobre-premio';
const EMISSOR = '.sobre-emissor';
const LINHA = '.sobre-linha-do-emissor';

const nosDois = (nome: string) => ({ pt: nome, en: nome });
const curso = (id: string, emissor: string, horas: number, temas: string[]): Certificacao => ({
  id,
  nome: nosDois('Curso'),
  emissor,
  horas,
  grupos: [{ nome: nosDois('Grupo'), temas: temas.map(nosDois) }],
});

describe('texto e soft skills', () => {
  it.each([
    [
      'pt',
      ['Quem eu sou.', 'Como trabalho.'],
      'Acessos liberados',
      ['Comunicação · liberado', 'Foco · liberado'],
    ],
    [
      'en',
      ['Who I am.', 'How I work.'],
      'Access granted',
      ['Communication · granted', 'Focus · granted'],
    ],
  ] as const)(
    'em %s, mostra os parágrafos e as soft skills como lista, cada uma com o estado escrito',
    async (idioma, paragrafos, acessos, itens) => {
      const conteudo = await com({
        texto: [
          { pt: 'Quem eu sou.', en: 'Who I am.' },
          { pt: 'Como trabalho.', en: 'How I work.' },
        ],
        softSkills: [
          { pt: 'Comunicação', en: 'Communication' },
          { pt: 'Foco', en: 'Focus' },
        ],
      });

      const pagina = await abrir(idioma, conteudo);

      expect(lidos(pagina, `${TEXTO} p`)).toEqual([...paragrafos]);
      expect(nomeDaLista(pagina, pagina.querySelector(`${ACESSOS} ul`))).toBe(acessos);
      expect(lidos(pagina, `${ACESSOS} li`)).toEqual(itens);
    },
  );

  it('sem soft skills, a lista e o título dela somem, e o texto fica', async () => {
    const pagina = await abrir(
      'pt',
      await com({ texto: [nosDois('Quem eu sou.')], softSkills: [] }),
    );

    expect(lidos(pagina, TEXTO)).toEqual(['Quem eu sou.']);
    expect(pagina.querySelector(ACESSOS)).toBeNull();
    expect(pagina.body.textContent).not.toContain('Acessos liberados');
  });

  it('sem texto, a lista fica, sem parágrafo vazio', async () => {
    const pagina = await abrir('pt', await com({ texto: undefined }));

    expect(pagina.querySelectorAll(`${ACESSOS} li`)).toHaveLength(5);
    expect(pagina.querySelector(TEXTO)).toBeNull();
  });

  it('sem texto e sem soft skills, só os dois somem', async () => {
    const pagina = await abrir('pt', await com({ texto: undefined, softSkills: [] }));

    expect(pagina.querySelector(`${TEXTO}, ${ACESSOS}`)).toBeNull();
    expect(pagina.querySelectorAll(PREMIO)).toHaveLength(1);
    expect(pagina.querySelectorAll(EMISSOR)).toHaveLength(1);
  });
});

describe('prêmio', () => {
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
    'em %s, o bloco traz a colocação, o evento, a duração, o valor e o link',
    async (idioma, titulo, linhas, link) => {
      const pagina = await abrir(idioma, await com({ premio }));

      expect(lidos(pagina, `${PREMIO} h3`)).toEqual([titulo]);
      expect(lidos(pagina, `${PREMIO} p`)).toEqual([...linhas]);
      expect(lidos(pagina, `${PREMIO} a`)).toEqual([link]);
      expect(pagina.querySelector(`${PREMIO} a`)?.getAttribute('href')).toBe(premio.link);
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

    expect(lidos(pagina, `${PREMIO} h3`)).toEqual([`${lugar} at the Sample Marathon`]);
  });

  it('sem link, só o link some', async () => {
    const pagina = await abrir('pt', await com({ premio: { ...premio, link: undefined } }));

    expect(pagina.querySelector(`${PREMIO} a`)).toBeNull();
    expect(lidos(pagina, `${PREMIO} h3`)).toEqual(['1º lugar na Maratona Fictícia']);
    expect(lidos(pagina, `${PREMIO} p`)).toHaveLength(2);
  });

  it('sem prêmio, só ele some', async () => {
    const pagina = await abrir('pt', await com({ premio: undefined }));

    expect(pagina.querySelector(PREMIO)).toBeNull();
    expect(pagina.querySelectorAll(ACESSOS)).toHaveLength(1);
    expect(pagina.querySelectorAll(EMISSOR)).toHaveLength(1);
  });
});

describe('certificações', () => {
  it.each([
    [
      'pt',
      'Certificações',
      'Escola Fictícia · 60 horas de cursos',
      ['Grupo A', 'Grupo B', 'Grupo C', 'Grupo D'],
      'Testes automatizados',
    ],
    [
      'en',
      'Certifications',
      'Escola Fictícia · 60 hours of courses',
      ['Group A', 'Group B', 'Group C', 'Group D'],
      'Automated testing',
    ],
  ] as const)(
    'em %s, mostra o emissor, as horas somadas e uma lista de temas com o nome de cada grupo',
    async (idioma, titulo, emissor, grupos, tema) => {
      const pagina = await abrir(idioma, await conteudoFicticio());
      const listas = [...pagina.querySelectorAll(`${EMISSOR} ul`)];

      expect(lidos(pagina, '.sobre-certificacoes h3')).toEqual([titulo]);
      expect(lidos(pagina, LINHA)).toEqual([emissor]);
      expect(nomeDaLista(pagina, pagina.querySelector(`${EMISSOR}[role="group"]`))).toBe(emissor);
      expect(listas.map((lista) => nomeDaLista(pagina, lista))).toEqual([...grupos]);
      expect(listas.map((lista) => lista.children.length)).toEqual([5, 4, 3, 3]);
      expect(pagina.querySelector(`${EMISSOR} li`)?.textContent).toBe(tema);
    },
  );

  it.each([
    ['pt', 1, 'Escola A · 1 hora de cursos'],
    ['pt', 1200, 'Escola A · 1.200 horas de cursos'],
    ['en', 1, 'Escola A · 1 hour of courses'],
    ['en', 1200, 'Escola A · 1,200 hours of courses'],
  ] as const)('em %s com %s horas, a linha diz "%s"', async (idioma, horas, linha) => {
    const pagina = await abrir(idioma, await com({}, [curso('a', 'Escola A', horas, ['CSS'])]));

    expect(lidos(pagina, LINHA)).toEqual([linha]);
  });

  it('sem horas, a linha diz só o emissor', async () => {
    const semHoras = { ...curso('a', 'Escola A', 1, ['CSS']), horas: undefined };
    const pagina = await abrir('pt', await com({}, [semHoras]));

    expect(lidos(pagina, LINHA)).toEqual(['Escola A']);
  });

  it('com dois emissores, cada um tem a própria linha e só os temas dele, sob um título só', async () => {
    const pagina = await abrir(
      'pt',
      await com({}, [curso('a', 'Escola A', 40, ['CSS']), curso('b', 'Escola B', 8, ['Redes'])]),
    );
    const emissores = [...pagina.querySelectorAll(EMISSOR)];

    expect(
      emissores.map((emissor) => [
        emissor.querySelector(LINHA)?.textContent,
        emissor.querySelector('ul')?.textContent,
      ]),
    ).toEqual([
      ['Escola A · 40 horas de cursos', 'CSS'],
      ['Escola B · 8 horas de cursos', 'Redes'],
    ]);
    expect(pagina.querySelectorAll('.sobre-certificacoes :is(h3, h4)')).toHaveLength(1);
  });

  it('sem certificações, a lista e o título somem, e o resto fica', async () => {
    const pagina = await abrir('pt', await com({}, []));

    expect(pagina.querySelector('.sobre-certificacoes')).toBeNull();
    expect(pagina.querySelectorAll(ACESSOS)).toHaveLength(1);
    expect(pagina.querySelectorAll(PREMIO)).toHaveLength(1);
  });
});

describe('só texto', () => {
  it('nada recebe o foco nem é controle, fora o link do prêmio', async () => {
    const pagina = await abrir('pt', await conteudoFicticio());

    expect(
      [
        // O role="group" só dá nome ao conjunto de cada emissor: não é um controle.
        ...pagina.querySelectorAll('a, button, input, [tabindex], [role]:not([role="group"])'),
      ].map((e) => e.tagName),
    ).toEqual(['A']);
  });

  it('mostra como texto o conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const conteudo = await com(
      {
        texto: [nosDois(hostil)],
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
    expect(pagina.querySelector(TEXTO)?.textContent).toBe(hostil);
    expect(lidos(pagina, `${PREMIO} h3`)).toEqual([`1º lugar ${hostil}`]);
    expect(lidos(pagina, `${EMISSOR} li`)).toEqual([hostil]);
  });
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
  /** O que aparece duas vezes, com ids próprios. */
  readonly duplicar?: string;
}

const FALTAS = {
  completo: {},
  'sem soft skills': { tirar: ['.sobre-acessos'] },
  'sem texto': { tirar: ['.sobre-texto'] },
  'sem texto e sem soft skills': { tirar: ['.sobre-texto', '.sobre-acessos'] },
  'prêmio sem link': { tirar: ['.sobre-premio a'] },
  'sem prêmio': { tirar: ['.sobre-premio'] },
  'sem certificações': { tirar: ['.sobre-certificacoes'] },
  'só as certificações': { tirar: ['.sobre-texto', '.sobre-acessos', '.sobre-premio'] },
  'dois emissores': { duplicar: '.sobre-emissor' },
} as const satisfies Record<string, Falta>;

type NomeDaFalta = keyof typeof FALTAS;

/** Roda na página (locator.evaluate): não usa nada de fora dela. */
function montarFalta(secao: Element, { tirar = [], duplicar }: Falta): void {
  const achar = (seletor: string) => {
    const elemento = secao.querySelector(seletor);
    if (!elemento) throw new Error(`a página das fixtures não tem ${seletor}`);
    return elemento;
  };
  for (const seletor of tirar) achar(seletor).remove();
  if (duplicar) {
    const copia = achar(duplicar).cloneNode(true) as Element;
    for (const elemento of copia.querySelectorAll('[id]')) elemento.id = `${elemento.id}-copia`;
    for (const elemento of [copia, ...copia.querySelectorAll('[aria-labelledby]')])
      elemento.setAttribute('aria-labelledby', `${elemento.getAttribute('aria-labelledby')}-copia`);
    achar(duplicar).after(copia);
  }
}
describe('faltas montadas nos testes de tela', () => {
  const OUTRO = 'Outra escola';
  /** O corpo sem os ids, que mudam com o que há na página, e com o nome de um emissor só. */
  const comparavel = (pagina: Document) => {
    for (const elemento of pagina.querySelectorAll('[id], [aria-labelledby]')) {
      elemento.removeAttribute('id');
      elemento.removeAttribute('aria-labelledby');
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

  it('controle: acusa a montagem que deixa sobrar uma parte', async () => {
    const montada = await abrir('pt', await conteudoFicticio());
    montarFalta(montada.body, { tirar: ['.sobre-texto'] });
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

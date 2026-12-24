// A seção sobre mim no HTML do build (R-19), sem rodar script: o que vale aqui vale também sem
// JavaScript. A seção no navegador é conferida em tests/tela/sobre.spec.ts.
import { readFile } from 'node:fs/promises';
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Conteudo, Premio, Site } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Sobre } from './Sobre';

async function conteudoFicticio(): Promise<Conteudo> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  return conteudo.valor;
}

/** O conteúdo das fixtures com estas trocas no sobre mim. */
async function com(sobreMim: Partial<Site['sobreMim']>): Promise<Conteudo> {
  const conteudo = await conteudoFicticio();
  return {
    ...conteudo,
    site: { ...conteudo.site, sobreMim: { ...conteudo.site.sobreMim, ...sobreMim } },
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

const TEXTO = '.sobre-texto';
const QUALIDADES = '.sobre-qualidades';
const CRACHA = '.sobre-cracha';
const PREMIO = '.sobre-premio';

const nosDois = (nome: string) => ({ pt: nome, en: nome });

describe('texto e qualidades', () => {
  it.each([
    ['pt', 'Acesso liberado.', ['Quem eu sou.', 'Como trabalho.'], ['Comunicação', 'Foco']],
    ['en', 'Access granted.', ['Who I am.', 'How I work.'], ['Communication', 'Focus']],
  ] as const)(
    'em %s, mostra a frase, os parágrafos e as qualidades numa lista',
    async (idioma, frase, paragrafos, qualidades) => {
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

      expect(lidos(pagina, '.secao-frase')).toEqual([frase]);
      expect(lidos(pagina, `${TEXTO} p`)).toEqual([...paragrafos]);
      expect(lidos(pagina, `ul${QUALIDADES} > li`)).toEqual([...qualidades]);
    },
  );

  it('sem qualidades, o crachá fica com o rosto, o nome e o título', async () => {
    const pagina = await abrir('pt', await com({ softSkills: [] }));

    expect(pagina.querySelector('ul')).toBeNull();
    expect(pagina.querySelectorAll(`${CRACHA} [data-bot]`)).toHaveLength(1);
    expect(lidos(pagina, `${CRACHA} p`)).toEqual(['Pessoa Fictícia', 'Full Stack Developer']);
    expect(pagina.querySelectorAll(`${TEXTO}, ${PREMIO}`)).toHaveLength(2);
  });

  it('sem texto, ficam o prêmio e o crachá, sem parágrafo vazio', async () => {
    const pagina = await abrir('pt', await com({ texto: undefined }));

    expect(pagina.querySelector(TEXTO)).toBeNull();
    expect(pagina.querySelectorAll(PREMIO)).toHaveLength(1);
    expect(pagina.querySelectorAll(`${QUALIDADES} li`)).toHaveLength(5);
  });

  it('sem texto e sem prêmio, fica só o crachá', async () => {
    const pagina = await abrir('pt', await com({ texto: undefined, premio: undefined }));

    expect(pagina.querySelector(`.sobre-coluna, ${TEXTO}, ${PREMIO}`)).toBeNull();
    expect(pagina.querySelectorAll(CRACHA)).toHaveLength(1);
  });
});

describe('crachá parado, como sai do build', () => {
  it('a primeira qualidade está acesa, e só ela', async () => {
    const pagina = await abrir('pt', await conteudoFicticio());

    expect(lidos(pagina, '[data-acesa]')).toEqual(['Comunicação']);
  });

  it('o destaque não é anunciado: nem estado, nem nome, nem aviso', async () => {
    const pagina = await abrir('pt', await conteudoFicticio());

    expect(
      pagina.querySelector(
        '[aria-current], [aria-selected], [aria-live], .sobre-gancho :is([aria-label], .so-leitor)',
      ),
    ).toBeNull();
  });

  it('o bot é laranja, e a seção não tem foto', async () => {
    const pagina = await abrir('pt', await conteudoFicticio());

    expect(pagina.querySelectorAll(`${CRACHA} .bot-cor-topo[aria-hidden="true"]`)).toHaveLength(1);
    expect(pagina.querySelector('img, picture')).toBeNull();
  });

  it('o HTML da ilha só leva o que o crachá mostra', async () => {
    const pagina = await abrir('en', await com({ softSkills: [{ pt: 'Foco', en: 'Focus' }] }));
    const ilha = pagina.querySelector<HTMLElement>('[data-ilha="sobre"]');

    expect(JSON.parse(ilha?.dataset.propriedades ?? '')).toEqual({
      nome: 'Pessoa Fictícia',
      titulo: 'Full Stack Developer',
      langDoTitulo: 'en',
      qualidades: ['Focus'],
    });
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
      '48 horas: o que foi feito. Prêmio de exemplo.',
      'Ver a publicação sobre o prêmio',
      '1º',
    ],
    [
      'en',
      '1st place at the Sample Marathon',
      '48 hours: what was done. Sample prize.',
      'See the post about the award',
      '1st',
    ],
  ] as const)(
    'em %s, o bloco traz a colocação, o evento, a duração, o valor, o link e a medalha',
    async (idioma, titulo, linha, link, medalha) => {
      const pagina = await abrir(idioma, await com({ premio }));

      expect(lidos(pagina, `${PREMIO} h3`)).toEqual([titulo]);
      expect(lidos(pagina, `${PREMIO} p`)).toEqual([linha]);
      expect(lidos(pagina, `${PREMIO} a`)).toEqual([link]);
      expect(pagina.querySelector(`${PREMIO} a`)?.getAttribute('href')).toBe(premio.link);
      expect(pagina.querySelector(`${PREMIO} svg[aria-hidden="true"]`)?.textContent).toBe(medalha);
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

  it.each([
    [1, false],
    [11, true],
  ])('na medalha, a letra de %s em inglês é menor: %s', async (colocacao, menor) => {
    const pagina = await abrir('en', await com({ premio: { ...premio, colocacao } }));

    expect(pagina.querySelector('.sobre-lugar')?.matches('.sobre-lugar-comprido')).toBe(menor);
  });

  it('sem link, só o link some', async () => {
    const pagina = await abrir('pt', await com({ premio: { ...premio, link: undefined } }));

    expect(pagina.querySelector(`${PREMIO} a`)).toBeNull();
    expect(lidos(pagina, `${PREMIO} h3`)).toEqual(['1º lugar na Maratona Fictícia']);
    expect(lidos(pagina, `${PREMIO} p`)).toHaveLength(1);
  });

  it('sem prêmio, só ele some', async () => {
    const pagina = await abrir('pt', await com({ premio: undefined }));

    expect(pagina.querySelector(PREMIO)).toBeNull();
    expect(pagina.querySelectorAll(`${TEXTO}, ${CRACHA}`)).toHaveLength(2);
  });
});

describe('só texto', () => {
  it('nada recebe o foco nem é controle, fora o link do prêmio e o título, que é a âncora', async () => {
    const pagina = await abrir('pt', await conteudoFicticio());

    expect(
      [...pagina.querySelectorAll('a, button, input, [tabindex], [role]')].map((e) => e.tagName),
    ).toEqual(['H2', 'A']);
  });

  it('mostra como texto o conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const conteudo = await com({
      texto: [nosDois(hostil)],
      softSkills: [nosDois(hostil)],
      premio: {
        colocacao: 1,
        evento: nosDois(hostil),
        duracao: nosDois(hostil),
        valor: nosDois(hostil),
        frase: nosDois(hostil),
      },
    });

    const pagina = await abrir('pt', conteudo);

    expect(pagina.querySelector('img')).toBeNull();
    expect(pagina.querySelector(TEXTO)?.textContent).toBe(hostil);
    expect(lidos(pagina, `${QUALIDADES} li`)).toEqual([hostil]);
    expect(lidos(pagina, `${PREMIO} h3`)).toEqual([`1º lugar ${hostil}`]);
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

      expect(nomes).toHaveLength(2);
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
}

const FALTAS = {
  completo: {},
  'sem soft skills': { tirar: ['.sobre-qualidades'] },
  'sem texto': { tirar: ['.sobre-texto'] },
  'sem texto e sem soft skills': { tirar: ['.sobre-texto', '.sobre-qualidades'] },
  'prêmio sem link': { tirar: ['.sobre-premio a'] },
  'sem prêmio': { tirar: ['.sobre-premio'] },
} as const satisfies Record<string, Falta>;

type NomeDaFalta = keyof typeof FALTAS;

/** Roda na página (locator.evaluate): não usa nada de fora dela. */
function montarFalta(secao: Element, { tirar = [] }: Falta): void {
  const achar = (seletor: string) => {
    const elemento = secao.querySelector(seletor);
    if (!elemento) throw new Error(`a página das fixtures não tem ${seletor}`);
    return elemento;
  };
  for (const seletor of tirar) achar(seletor).remove();
}
describe('faltas montadas nos testes de tela', () => {
  /** O corpo sem os ids, que mudam com o que há na página. */
  const comparavel = (pagina: Document) => {
    for (const elemento of pagina.querySelectorAll('[id], [aria-labelledby]')) {
      elemento.removeAttribute('id');
      elemento.removeAttribute('aria-labelledby');
    }
    // As propriedades da ilha também dizem o que há no conteúdo.
    pagina.querySelector('[data-ilha]')?.removeAttribute('data-propriedades');
    return pagina.body;
  };
  const premioSemLink = async () => {
    const { premio } = (await conteudoFicticio()).site.sobreMim;
    return premio && { ...premio, link: undefined };
  };
  const conteudos: Record<NomeDaFalta, () => Promise<Conteudo>> = {
    completo: () => com({}),
    'sem soft skills': () => com({ softSkills: [] }),
    'sem texto': () => com({ texto: undefined }),
    'sem texto e sem soft skills': () => com({ texto: undefined, softSkills: [] }),
    'prêmio sem link': async () => com({ premio: await premioSemLink() }),
    'sem prêmio': () => com({ premio: undefined }),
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

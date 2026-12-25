// A seção de certificações no HTML do build (R-19), sem rodar script. O agrupamento por emissor está
// em emissores.test.ts.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Certificacao, Conteudo } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Certificacoes } from './Certificacoes';

async function conteudoFicticio(): Promise<Conteudo> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  return conteudo.valor;
}

const com = async (certificacoes: Certificacao[]): Promise<Conteudo> => ({
  ...(await conteudoFicticio()),
  certificacoes,
});

async function abrir(idioma: Idioma, conteudo: Conteudo): Promise<Document> {
  const { prelude } = await prerenderToNodeStream(
    <Certificacoes idioma={idioma} conteudo={conteudo} />,
  );
  return lerHtml(`<body>${await text(prelude)}</body>`);
}

const EMISSOR = '.certificacoes-emissor';
const LINHA = '.certificacoes-linha-do-emissor';
const FITA = '.certificacoes-fita';
const lidos = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);
/** O nome que o aria-labelledby dá ao elemento. */
const nomeDe = (pagina: Document, elemento: Element | null) =>
  pagina.getElementById(elemento?.getAttribute('aria-labelledby') ?? '')?.textContent;
/** A classe de cor de cada elemento: a fita e o bot usam a mesma. */
const coresDe = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) =>
    [...elemento.classList].find((classe) => classe.startsWith('bot-cor-')),
  );

const nosDois = (nome: string) => ({ pt: nome, en: nome });
const grupo = (nome: string, temas: string[]) => ({
  nome: nosDois(nome),
  temas: temas.map(nosDois),
});
const curso = (
  emissor: string,
  horas: number | undefined,
  grupos: Certificacao['grupos'],
): Certificacao => ({ id: 'curso', nome: nosDois('Curso'), emissor, horas, grupos });

describe('certificações', () => {
  it.each([
    [
      'pt',
      'Certificações',
      'Escola Fictícia · 60 horas de cursos.',
      ['Grupo A', 'Grupo B', 'Grupo C', 'Grupo D'],
      'Testes automatizados',
    ],
    [
      'en',
      'Certifications',
      'Escola Fictícia · 60 hours of courses.',
      ['Group A', 'Group B', 'Group C', 'Group D'],
      'Automated testing',
    ],
  ] as const)(
    'em %s, mostra o emissor, as horas somadas e uma lista de temas com o nome de cada grupo',
    async (idioma, titulo, linha, grupos, tema) => {
      const pagina = await abrir(idioma, await conteudoFicticio());
      const listas = [...pagina.querySelectorAll('ul')];

      expect(lidos(pagina, 'h2')).toEqual([titulo]);
      expect(lidos(pagina, 'h2 + .secao-frase')).toEqual([linha]);
      expect(listas.map((lista) => nomeDe(pagina, lista))).toEqual([...grupos]);
      expect(listas.map((lista) => lista.children.length)).toEqual([5, 4, 3, 3]);
      expect(pagina.querySelector('li')?.textContent).toBe(tema);
    },
  );

  it.each([
    ['pt', 1, 'Escola A · 1 hora de cursos.'],
    ['pt', 1200, 'Escola A · 1.200 horas de cursos.'],
    ['en', 1, 'Escola A · 1 hour of courses.'],
    ['en', 1200, 'Escola A · 1,200 hours of courses.'],
    ['pt', undefined, 'Escola A'],
  ] as const)('em %s com %s horas, a frase diz "%s"', async (idioma, horas, frase) => {
    const certificacoes = [curso('Escola A', horas, [grupo('Grupo', ['CSS'])])];
    const pagina = await abrir(idioma, await com(certificacoes));

    expect(lidos(pagina, '.secao-frase')).toEqual([frase]);
  });

  it('mostra todos os temas do grupo, na ordem, em cada idioma', async () => {
    const temas = [
      { pt: 'Redes', en: 'Networks' },
      { pt: 'Testes', en: 'Testing' },
      { pt: 'Nuvem', en: 'Cloud' },
      { pt: 'Dados', en: 'Data' },
      { pt: 'Filas', en: 'Queues' },
      { pt: 'Telas', en: 'Screens' },
      { pt: 'Senhas', en: 'Passwords' },
    ];
    const conteudo = await com([curso('Escola A', 1, [{ nome: nosDois('Grupo'), temas }])]);

    expect(lidos(await abrir('pt', conteudo), 'li')).toEqual(temas.map(({ pt }) => pt));
    expect(lidos(await abrir('en', conteudo), 'li')).toEqual(temas.map(({ en }) => en));
  });

  it('com dois emissores, cada um dá nome às próprias fitas, sob um título só', async () => {
    const certificacoes = [
      curso('Escola A', 40, [grupo('Interface', ['CSS'])]),
      curso('Escola B', undefined, [grupo('Infra', ['Redes'])]),
    ];
    const pagina = await abrir('pt', await com(certificacoes));
    const emissores = [...pagina.querySelectorAll(`${EMISSOR}[role="group"]`)];

    expect(lidos(pagina, '.secao-frase')).toEqual([]);
    expect(lidos(pagina, LINHA)).toEqual(['Escola A · 40 horas de cursos.', 'Escola B']);
    expect(emissores.map((emissor) => nomeDe(pagina, emissor))).toEqual(lidos(pagina, LINHA));
    expect(emissores.map((emissor) => nomeDe(pagina, emissor.querySelector('ul')))).toEqual([
      'Interface',
      'Infra',
    ]);
    expect(lidos(pagina, 'h2, h3, h4')).toEqual(['Certificações']);
  });

  it('cada fita tem um bot da mesma cor, e as cores recomeçam depois da quarta', async () => {
    const tres = ['A', 'B', 'C'].map((nome) => grupo(nome, ['Tema']));
    const certificacoes = [curso('Escola A', 1, tres), curso('Escola B', 1, tres)];
    const pagina = await abrir('pt', await com(certificacoes));

    expect(coresDe(pagina, FITA)).toEqual([
      'bot-cor-topo',
      'bot-cor-builder',
      'bot-cor-designer',
      'bot-cor-revisao',
      'bot-cor-topo',
      'bot-cor-builder',
    ]);
    expect(coresDe(pagina, `${FITA} svg`)).toEqual(coresDe(pagina, FITA));
  });

  it('as fitas e os bots são desenho: nada recebe foco nem é anunciado como controle', async () => {
    const pagina = await abrir('pt', await conteudoFicticio());

    expect(pagina.querySelectorAll(`${FITA} svg[aria-hidden="true"]`)).toHaveLength(4);
    expect(pagina.querySelectorAll(`${FITA} svg:not([aria-hidden="true"])`)).toHaveLength(0);
    expect(
      pagina.querySelectorAll('a, button, input, summary, [role="button"], :not(h2)[tabindex]'),
    ).toHaveLength(0);
  });

  it('mostra como texto o conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const pagina = await abrir('pt', await com([curso(hostil, 1, [grupo(hostil, [hostil])])]));

    expect(pagina.querySelector('img')).toBeNull();
    expect(lidos(pagina, 'li')).toEqual([hostil]);
  });
});

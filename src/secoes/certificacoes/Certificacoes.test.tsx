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
const lidos = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);
/** O nome que o aria-labelledby dá ao elemento. */
const nomeDe = (pagina: Document, lista: Element | null) =>
  pagina.getElementById(lista?.getAttribute('aria-labelledby') ?? '')?.textContent;

const nosDois = (nome: string) => ({ pt: nome, en: nome });
const curso = (id: string, emissor: string, horas: number, temas: string[]): Certificacao => ({
  id,
  nome: nosDois('Curso'),
  emissor,
  horas,
  grupos: [{ nome: nosDois('Grupo'), temas: temas.map(nosDois) }],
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

      expect(lidos(pagina, 'h2')).toEqual([titulo]);
      expect(lidos(pagina, LINHA)).toEqual([emissor]);
      expect(nomeDe(pagina, pagina.querySelector(`${EMISSOR}[role="group"]`))).toBe(emissor);
      expect(listas.map((lista) => nomeDe(pagina, lista))).toEqual([...grupos]);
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
    const pagina = await abrir(idioma, await com([curso('a', 'Escola A', horas, ['CSS'])]));

    expect(lidos(pagina, LINHA)).toEqual([linha]);
  });

  it('sem horas, a linha diz só o emissor', async () => {
    const semHoras = { ...curso('a', 'Escola A', 1, ['CSS']), horas: undefined };
    const pagina = await abrir('pt', await com([semHoras]));

    expect(lidos(pagina, LINHA)).toEqual(['Escola A']);
  });

  it('com dois emissores, cada um tem a própria linha e só os temas dele, sob um título só', async () => {
    const pagina = await abrir(
      'pt',
      await com([curso('a', 'Escola A', 40, ['CSS']), curso('b', 'Escola B', 8, ['Redes'])]),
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
    expect(pagina.querySelectorAll('h2, h3, h4')).toHaveLength(1);
  });

  it('mostra como texto o conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const pagina = await abrir('pt', await com([curso('a', hostil, 1, [hostil])]));

    expect(pagina.querySelector('img')).toBeNull();
    expect(pagina.querySelector(`${EMISSOR} li`)?.textContent).toBe(hostil);
  });
});

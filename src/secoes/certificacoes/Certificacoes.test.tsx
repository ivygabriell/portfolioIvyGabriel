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
const nomeDaLista = (pagina: Document, lista: Element | null) =>
  pagina.getElementById(lista?.getAttribute('aria-labelledby') ?? '')?.textContent;

const nosDois = (nome: string) => ({ pt: nome, en: nome });
const curso = (id: string, emissor: string, horas: number, temas: string[]): Certificacao => ({
  id,
  nome: nosDois('Curso'),
  emissor,
  horas,
  temas: temas.map(nosDois),
});

describe('certificações', () => {
  it.each([
    ['pt', 'Certificações', 'Escola Fictícia · 60 horas de cursos', 'Testes automatizados'],
    ['en', 'Certifications', 'Escola Fictícia · 60 hours of courses', 'Automated testing'],
  ] as const)(
    'em %s, mostra o emissor, as horas somadas e os temas numa lista com o nome do emissor',
    async (idioma, titulo, emissor, tema) => {
      const pagina = await abrir(idioma, await conteudoFicticio());
      const lista = pagina.querySelector(`${EMISSOR} ul`);

      expect(pagina.querySelector('h2')?.textContent).toBe(titulo);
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
    const pagina = await abrir(idioma, await com([curso('a', 'Escola A', horas, ['CSS'])]));

    expect(nomeDaLista(pagina, pagina.querySelector(`${EMISSOR} ul`))).toBe(linha);
  });

  it('sem horas, a linha diz só o emissor', async () => {
    const semHoras = { ...curso('a', 'Escola A', 1, ['CSS']), horas: undefined };
    const pagina = await abrir('pt', await com([semHoras]));

    expect(nomeDaLista(pagina, pagina.querySelector(`${EMISSOR} ul`))).toBe('Escola A');
  });

  it('com dois emissores, há uma lista para cada um, só com os temas dele, sob um título só', async () => {
    const pagina = await abrir(
      'pt',
      await com([curso('a', 'Escola A', 40, ['CSS']), curso('b', 'Escola B', 8, ['Redes'])]),
    );
    const listas = [...pagina.querySelectorAll(`${EMISSOR} ul`)];

    expect(listas.map((lista) => [nomeDaLista(pagina, lista), lista.textContent])).toEqual([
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

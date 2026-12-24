// Quem constrói no HTML do build (R-38), sem rodar script.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { QuemConstroi } from './QuemConstroi';

async function abrir(idioma: Idioma): Promise<Document> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  const { prelude } = await prerenderToNodeStream(
    <QuemConstroi idioma={idioma} conteudo={conteudo.valor} />,
  );
  return lerHtml(`<body>${await text(prelude)}</body>`);
}
const lidos = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

describe('quem constrói', () => {
  it.each([
    [
      'pt',
      ['Mensagem fictícia sobre como trabalho com IA.', 'Quem decide sou eu.'],
      ['Lead', 'Designer', 'Builder', 'Revisão'],
      'função fictícia um',
    ],
    [
      'en',
      ['Sample message about how I work with AI.', 'I make the decisions.'],
      ['Lead', 'Designer', 'Builder', 'Review'],
      'sample role one',
    ],
  ] as const)(
    'em %s, mostra a mensagem, quem decide e os quatro bots',
    async (idioma, frases, bots, funcao) => {
      const pagina = await abrir(idioma);

      expect(lidos(pagina, '.quem-constroi > p')).toEqual([...frases]);
      expect(lidos(pagina, 'li > h3')).toEqual([...bots]);
      expect(lidos(pagina, 'li > p')[0]).toBe(funcao);
    },
  );
});

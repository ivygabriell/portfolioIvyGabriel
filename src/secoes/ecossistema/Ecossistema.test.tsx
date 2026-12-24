// O ecossistema no HTML do build (R-37), sem rodar script.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Ecossistema } from './Ecossistema';

async function abrir(idioma: Idioma): Promise<Document> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  const { prelude } = await prerenderToNodeStream(
    <Ecossistema idioma={idioma} conteudo={conteudo.valor} />,
  );
  return lerHtml(`<body>${await text(prelude)}</body>`);
}
const lidos = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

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
    const pagina = await abrir(idioma);

    expect(lidos(pagina, 'ol > li > h3')).toEqual([...nomes]);
    expect(lidos(pagina, 'ol > li > p')).toHaveLength(3);
    expect(lidos(pagina, 'ol > li > p')[0]).toBe(frase);
  });
});

import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { PaginaDeProva } from './PaginaDeProva';

it('mostra como texto um título que parece HTML', async () => {
  const titulo = '<img src=x onerror=alert(1)>';
  const { prelude } = await prerenderToNodeStream(
    <PaginaDeProva
      idioma="pt-BR"
      titulo={titulo}
      estilos="/assets/a.css"
      siteUrl="https://previa.test"
      token={null}
    />,
  );
  const pagina = lerHtml(await text(prelude));

  expect(pagina.querySelector('h1')?.textContent).toBe(titulo);
  expect(pagina.querySelector('img')).toBeNull();
});

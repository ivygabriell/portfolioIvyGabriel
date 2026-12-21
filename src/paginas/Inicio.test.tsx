import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { Inicio } from './Inicio';

const NOS_DOIS = (texto: string) => ({ pt: texto, en: texto });

it('mostra como texto um conteúdo que parece HTML', async () => {
  const hostil = '<img src=x onerror=alert(1)>';
  const { prelude } = await prerenderToNodeStream(
    <Inicio
      idioma="pt"
      topo={{
        nome: hostil,
        titulo: NOS_DOIS(hostil),
        nivel: NOS_DOIS('júnior'),
        modalidade: NOS_DOIS('remoto'),
        frase: NOS_DOIS(hostil),
        foco: NOS_DOIS('foco'),
      }}
    />,
  );
  const pagina = lerHtml(`<body>${await text(prelude)}</body>`);

  expect(pagina.querySelector('h1')?.textContent).toBe(hostil);
  expect(pagina.querySelector('img')).toBeNull();
});

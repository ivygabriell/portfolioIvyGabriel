// A moldura da Secao: um elemento em volta do título, da frase e do conteúdo, para a seção que
// prende os três na tela. Sem ela, o HTML é o de sempre.
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Secao } from './Secao';

const MIOLO = '<h2 id="contato" tabindex="-1">Contato</h2><p class="secao-frase">Oi</p><ul></ul>';

it('sem moldura, o título, a frase e o conteúdo ficam direto na seção', () => {
  expect(
    renderToStaticMarkup(
      <Secao id="contato" idioma="pt" frase="Oi">
        <ul />
      </Secao>,
    ),
  ).toBe(`<section class="secao" aria-labelledby="contato">${MIOLO}</section>`);
});

it('com moldura, os três ficam dentro dela, na mesma ordem', () => {
  expect(
    renderToStaticMarkup(
      <Secao id="contato" idioma="pt" frase="Oi" moldura="contato-moldura">
        <ul />
      </Secao>,
    ),
  ).toBe(
    `<section class="secao" aria-labelledby="contato"><div class="contato-moldura">${MIOLO}</div></section>`,
  );
});

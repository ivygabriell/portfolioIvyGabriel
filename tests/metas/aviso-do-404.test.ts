// A regra do aviso do 404 da guarda da tela (tests/apoio/tela.ts), numa função pura: sai do
// console só o aviso do navegador sobre o 404 de uma página afirmada como não encontrada.
// Antes rodava nos nove projetos do Playwright sem abrir o navegador (issue #82).
import { expect, it } from 'vitest';
import { semOAvisoDo404 } from '../apoio/tela';

const AVISO = 'Failed to load resource: the server responded with a status of 404 (Not Found)';
const NAO_ENCONTRADA = 'http://site.test/nao-existe';
const OUTRO_ARQUIVO = 'http://site.test/assets/sumiu.js';

it('retira o aviso do 404 da página afirmada como não encontrada', () => {
  const erros = semOAvisoDo404(
    [{ texto: AVISO, endereco: NAO_ENCONTRADA }],
    new Set([NAO_ENCONTRADA]),
  );

  expect(erros).toEqual([]);
});

it('mantém o aviso do 404 de um endereço que não foi afirmado', () => {
  const erros = semOAvisoDo404(
    [{ texto: AVISO, endereco: OUTRO_ARQUIVO }],
    new Set([NAO_ENCONTRADA]),
  );

  expect(erros).toEqual([`${AVISO} (${OUTRO_ARQUIVO})`]);
});

it('mantém, na página afirmada, um erro que só cita 404 no meio do texto', () => {
  const erros = semOAvisoDo404(
    [{ texto: 'Erro qualquer com 404 no meio', endereco: NAO_ENCONTRADA }],
    new Set([NAO_ENCONTRADA]),
  );

  expect(erros).toEqual([`Erro qualquer com 404 no meio (${NAO_ENCONTRADA})`]);
});

it('mantém, na página afirmada, o aviso de outro código', () => {
  const aviso500 =
    'Failed to load resource: the server responded with a status of 500 (Internal Server Error)';

  const erros = semOAvisoDo404(
    [{ texto: aviso500, endereco: NAO_ENCONTRADA }],
    new Set([NAO_ENCONTRADA]),
  );

  expect(erros).toEqual([`${aviso500} (${NAO_ENCONTRADA})`]);
});

it('mantém, na página afirmada, um erro que traz o aviso do 404 depois do começo', () => {
  const texto = `Erro da página: ${AVISO}`;

  const erros = semOAvisoDo404([{ texto, endereco: NAO_ENCONTRADA }], new Set([NAO_ENCONTRADA]));

  expect(erros).toEqual([`${texto} (${NAO_ENCONTRADA})`]);
});

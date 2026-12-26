// @vitest-environment node
// Quando os projetos podem fechar acima da tela (R-03). Na página, em tests/tela/projetos.spec.ts.
import { expect, it } from 'vitest';
import { podeFecharAcima } from './escolha';

it('na tela alta, com página de sobra embaixo, os projetos fecham acima dela', () => {
  expect(podeFecharAcima({ tela: 1366, comeco: 1053, resto: 3000, some: 400 })).toBe(true);
});

it('se o que vai fechar cabe abaixo da tela, eles esperam a página voltar ao alto', () => {
  expect(podeFecharAcima({ tela: 740, comeco: 1403, resto: 3000, some: 400 })).toBe(false);
});

it('perto do fim da página, eles esperam: o que resta para rolar não cobre o que some', () => {
  expect(podeFecharAcima({ tela: 1366, comeco: 1053, resto: 240, some: 506 })).toBe(false);
});

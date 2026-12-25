import { describe, expect, it } from 'vitest';
import { TEXTOS } from '../../idiomas/textos';
import { letrasQueCaem } from './letras';

const caem = (palavra: string) =>
  letrasQueCaem(palavra).map((indice) => (indice === undefined ? undefined : palavra[indice]));
const ultimaPalavra = (titulo: string) => titulo.split(' ').at(-1) ?? '';

describe('as letras que caem', () => {
  it.each([
    ['pt', ['o', 's', 'r', 'i']],
    ['en', ['b', 'i', 'l', 's']],
  ] as const)('no título em %s, uma de cada quarto da palavra de baixo', (idioma, letras) => {
    expect(caem(ultimaPalavra(TEXTOS[idioma].secoes['quem-constroi']))).toEqual([...letras]);
  });

  it('a letra com acento não cai: deitada, ela não assenta no chão', () => {
    expect(caem('abcdefgé')).toEqual(['b', 'd', 'f', 'g']);
  });

  it('numa palavra de menos de quatro letras, nenhuma cai duas vezes, e sobra bot sem letra', () => {
    expect(caem('dev')).toEqual([undefined, 'd', 'e', 'v']);
    expect(caem('')).toEqual([undefined, undefined, undefined, undefined]);
  });
});

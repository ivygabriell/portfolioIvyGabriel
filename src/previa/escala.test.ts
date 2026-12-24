// A escala do nome na imagem de prévia (R-07): os passos em que um nome mais largo diminui.
import { describe, expect, it } from 'vitest';
import { escalaDoNome } from './escala';

describe('escala do nome', () => {
  it('um nome do tamanho do real fica na regra do desenho', () => {
    expect(escalaDoNome('Ivo Gabriel')).toEqual({ celular: 100, desktop: 100 });
  });

  it('o nome das fixtures cabe inteiro no celular e diminui numa linha só', () => {
    expect(escalaDoNome('Pessoa Fictícia')).toEqual({ celular: 100, desktop: 70 });
  });

  // Um pouco acima do que cabe em 100%: 3467 de 3420 milésimos no celular, 4995 de 4978 numa linha.
  it('um nome logo acima do que cabe já diminui', () => {
    expect(escalaDoNome('Ruy Chaves').celular).toBe(85);
    expect(escalaDoNome('Davi Lopez')).toEqual({ celular: 100, desktop: 85 });
  });

  it('um nome de letras largas diminui mais que um de letras estreitas', () => {
    expect(escalaDoNome('Nome de Exemplo')).toEqual({ celular: 55, desktop: 55 });
    expect(escalaDoNome('Pilili de Filiti')).toEqual({ celular: 100, desktop: 85 });
  });

  it('no celular, conta a linha mais larga, seja a primeira palavra ou o resto', () => {
    expect(escalaDoNome('Mamma Ivo').celular).toBe(85);
    expect(escalaDoNome('Ivo Mamma').celular).toBe(85);
  });

  it('o acento não muda a escala, escrito junto ou separado da letra', () => {
    expect(escalaDoNome('Ívó Gábríêl')).toEqual({ celular: 100, desktop: 100 });
    expect(escalaDoNome('Ívó Gábríêl'.normalize('NFD'))).toEqual({ celular: 100, desktop: 100 });
  });

  it('espaços a mais ou inseparáveis não mudam a escala', () => {
    expect(escalaDoNome(' Ivo  Gabriel ')).toEqual({ celular: 100, desktop: 100 });
    expect(escalaDoNome('Ivo\u00a0Gabriel')).toEqual({ celular: 100, desktop: 100 });
  });

  it('o apóstrofo curvo conta como estreito', () => {
    expect(escalaDoNome('Ivo D’Ávila')).toEqual({ celular: 100, desktop: 100 });
  });

  it('uma letra fora da tabela conta como a mais larga', () => {
    expect(escalaDoNome('ЖЖЖЖ')).toEqual(escalaDoNome('WWWW'));
  });

  it('um nome curto não cresce além da regra', () => {
    expect(escalaDoNome('Ana')).toEqual({ celular: 100, desktop: 100 });
  });

  it('um nome muito longo para no menor passo', () => {
    expect(escalaDoNome('Maria Aparecida dos Santos Albuquerque Ferreira')).toEqual({
      celular: 25,
      desktop: 25,
    });
  });
});

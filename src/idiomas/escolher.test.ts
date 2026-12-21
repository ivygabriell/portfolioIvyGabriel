import { describe, expect, it } from 'vitest';
import { comASecao, idiomaDoNavegador } from './escolher';

describe('idiomaDoNavegador (R-02)', () => {
  it.each(['pt', 'pt-BR', 'pt-PT', 'PT-br'])('o primeiro idioma %s leva ao português', (lingua) => {
    expect(idiomaDoNavegador([lingua, 'en-US'])).toBe('pt');
  });

  it.each(['en-US', 'fr-FR', 'es', 'ptx'])('o primeiro idioma %s leva ao inglês', (lingua) => {
    expect(idiomaDoNavegador([lingua, 'pt-BR'])).toBe('en');
  });

  it('olha só o primeiro idioma da lista', () => {
    expect(idiomaDoNavegador(['en-GB', 'pt-BR'])).toBe('en');
  });

  it('sem nenhum idioma, não escolhe: a raiz fica com os dois links', () => {
    expect(idiomaDoNavegador([])).toBeNull();
  });
});

describe('comASecao (R-02)', () => {
  it('acrescenta a seção ao início do outro idioma', () => {
    expect(comASecao('/en/', '#projetos')).toBe('/en/#projetos');
  });

  it('troca a seção que o link já tinha', () => {
    expect(comASecao('/en/#habilidades', '#sobre-mim')).toBe('/en/#sobre-mim');
  });

  it('sem seção, devolve o início', () => {
    expect(comASecao('/pt/#contato', '')).toBe('/pt/');
  });

  // R-02: o destino é o início fixo "mais uma seção conhecida".
  it.each(['#topo', '#projetos', '#habilidades', '#experiencia', '#sobre-mim', '#contato'])(
    'aceita a âncora %s, de uma seção do site',
    (ancora) => {
      expect(comASecao('/en/', ancora)).toBe(`/en/${ancora}`);
    },
  );

  it.each([
    '#',
    '#//evil.com',
    '#a b',
    '#<x>',
    '#Projetos',
    '#projetos?x=1',
    '#nao-e-secao',
    '#projetos-1',
  ])('recusa a âncora %s, que não é de uma seção, e devolve o início', (ancora) => {
    expect(comASecao('/en/', ancora)).toBe('/en/');
  });
});

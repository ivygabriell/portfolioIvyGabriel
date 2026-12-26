// As cores de cada projeto (design-system.md, "Projetos"): Projetos e o Ecossistema usam as mesmas.
import { describe, expect, it } from 'vitest';
import type { Projeto } from '../../../conteudo/esquemas';
import { coresDoProjeto } from './cores';

const projeto = (id: string, ilustracao?: Projeto['ilustracao']): Projeto => ({
  id,
  titulo: { pt: id, en: id },
  resumo: { pt: 'Resumo.', en: 'Summary.' },
  estado: 'em-inicio',
  ilustracao,
});

describe('cores do projeto', () => {
  it.each([
    ['moedas', { nome: 'builder', disco: 'builder' }],
    ['cartao', { nome: 'lead', disco: 'designer' }],
    ['cubos', { nome: 'topo', disco: 'lead' }],
    ['esferas', { nome: 'revisao', disco: 'topo' }],
  ] as const)(
    'com a ilustração %s, a cor é a dela, em qualquer lugar da lista',
    (desenho, cores) => {
      const este = projeto('este', desenho);

      expect(coresDoProjeto(este, [este])).toEqual(cores);
      expect(coresDoProjeto(este, [projeto('a'), projeto('b'), este])).toEqual(cores);
    },
  );

  it('sem ilustração, a cor vem da posição na lista, e recomeça depois da quarta', () => {
    const cinco = ['a', 'b', 'c', 'd', 'e'].map((id) => projeto(id));

    expect(cinco.map((este) => coresDoProjeto(este, cinco).nome)).toEqual([
      'builder',
      'lead',
      'topo',
      'revisao',
      'builder',
    ]);
  });
});

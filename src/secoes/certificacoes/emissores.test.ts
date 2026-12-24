// O agrupamento das certificações por emissor (R-19), com o conteúdo escrito no próprio teste.
import { describe, expect, it } from 'vitest';
import type { Certificacao } from '../../conteudo/esquemas';
import { porEmissor } from './emissores';

const nome = (texto: string) => ({ pt: texto, en: `${texto} (en)` });

/** Um curso com os grupos escritos como { Grupo: ['Tema', 'Tema'] }. */
function curso(
  emissor: string,
  horas: number | undefined,
  grupos: Record<string, string[]>,
): Certificacao {
  return {
    id: 'curso',
    nome: nome('Curso'),
    emissor,
    horas,
    grupos: Object.entries(grupos).map(([grupo, temas]) => ({
      nome: nome(grupo),
      temas: temas.map(nome),
    })),
  };
}

describe('certificações por emissor (R-19)', () => {
  it('as horas do mesmo emissor somam, e os grupos ficam na ordem do conteúdo', () => {
    const emissores = porEmissor(
      [
        curso('Escola A', 40, { Qualidade: ['Testes'], Redes: ['HTTP'] }),
        curso('Escola A', 20, { Interface: ['CSS'] }),
      ],
      'pt',
    );

    expect(emissores).toEqual([
      {
        emissor: 'Escola A',
        horas: 60,
        grupos: [
          { nome: 'Qualidade', temas: ['Testes'] },
          { nome: 'Redes', temas: ['HTTP'] },
          { nome: 'Interface', temas: ['CSS'] },
        ],
      },
    ]);
  });

  it('cada emissor fica com os próprios grupos, na ordem em que aparece no conteúdo', () => {
    const emissores = porEmissor(
      [
        curso('Escola B', 10, { Qualidade: ['Testes'] }),
        curso('Escola A', 20, { Interface: ['CSS'] }),
        curso('Escola B', 5, { Redes: ['HTTP'] }),
      ],
      'pt',
    );

    expect(emissores).toEqual([
      {
        emissor: 'Escola B',
        horas: 15,
        grupos: [
          { nome: 'Qualidade', temas: ['Testes'] },
          { nome: 'Redes', temas: ['HTTP'] },
        ],
      },
      { emissor: 'Escola A', horas: 20, grupos: [{ nome: 'Interface', temas: ['CSS'] }] },
    ]);
  });

  it('o grupo de mesmo nome em dois cursos do emissor vira um, também com outras maiúsculas', () => {
    const [emissor] = porEmissor(
      [
        curso('Escola A', 40, { 'Back-end': ['Java'] }),
        curso('Escola A', 20, { 'back-end': ['SQL'] }),
      ],
      'pt',
    );

    expect(emissor?.grupos).toEqual([{ nome: 'Back-end', temas: ['Java', 'SQL'] }]);
  });

  it('o tema repetido no mesmo grupo aparece uma vez, também com outras maiúsculas', () => {
    const [emissor] = porEmissor(
      [
        curso('Escola A', 40, { 'Back-end': ['APIs REST', 'Testes'] }),
        curso('Escola A', 20, { 'Back-end': ['apis rest', 'SQL'] }),
      ],
      'pt',
    );

    expect(emissor?.grupos).toEqual([{ nome: 'Back-end', temas: ['APIs REST', 'Testes', 'SQL'] }]);
  });

  it('o mesmo tema em dois grupos fica nos dois', () => {
    const [emissor] = porEmissor(
      [curso('Escola A', 1, { 'Back-end': ['Testes'], 'Front-end': ['Testes'] })],
      'pt',
    );

    expect(emissor?.grupos.map(({ temas }) => temas)).toEqual([['Testes'], ['Testes']]);
  });

  it('o repetido é o do idioma da página: dois nomes em português podem ser um só em inglês', () => {
    const cursos: Certificacao[] = [
      {
        ...curso('Escola A', 1, {}),
        grupos: [
          {
            nome: { pt: 'Infraestrutura', en: 'Infrastructure' },
            temas: [
              { pt: 'Nuvem', en: 'Cloud' },
              { pt: 'Computação em nuvem', en: 'Cloud' },
            ],
          },
          {
            nome: { pt: 'Infra', en: 'Infrastructure' },
            temas: [{ pt: 'Contêineres', en: 'Containers' }],
          },
        ],
      },
    ];

    expect(porEmissor(cursos, 'pt')[0]?.grupos).toEqual([
      { nome: 'Infraestrutura', temas: ['Nuvem', 'Computação em nuvem'] },
      { nome: 'Infra', temas: ['Contêineres'] },
    ]);
    expect(porEmissor(cursos, 'en')[0]?.grupos).toEqual([
      { nome: 'Infrastructure', temas: ['Cloud', 'Containers'] },
    ]);
  });

  it('o mesmo grupo em dois emissores fica nos dois', () => {
    const emissores = porEmissor(
      [curso('Escola A', 1, { Interface: ['CSS'] }), curso('Escola B', 1, { Interface: ['CSS'] })],
      'pt',
    );

    expect(emissores.map(({ grupos }) => grupos)).toEqual([
      [{ nome: 'Interface', temas: ['CSS'] }],
      [{ nome: 'Interface', temas: ['CSS'] }],
    ]);
  });

  it('o emissor escrito com outras maiúsculas é o mesmo, com o nome do primeiro', () => {
    const emissores = porEmissor(
      [curso('Escola A', 1, { Interface: ['CSS'] }), curso('ESCOLA  A', 2, { Redes: ['HTTP'] })],
      'pt',
    );

    expect(emissores.map(({ emissor, horas }) => [emissor, horas])).toEqual([['Escola A', 3]]);
  });

  it('sem horas em nenhum curso, o emissor fica sem horas', () => {
    const [emissor] = porEmissor([curso('Escola A', undefined, { Interface: ['CSS'] })], 'pt');

    expect(emissor?.emissor).toBe('Escola A');
    expect(emissor?.horas).toBeUndefined();
  });

  it('o curso sem horas não apaga as dos outros', () => {
    const emissores = porEmissor(
      [
        curso('Escola A', undefined, { Interface: ['CSS'] }),
        curso('Escola A', 30, { Redes: ['HTTP'] }),
      ],
      'pt',
    );

    expect(emissores[0]?.horas).toBe(30);
  });

  it('sem certificações, a lista é vazia', () => {
    expect(porEmissor([], 'pt')).toEqual([]);
  });
});

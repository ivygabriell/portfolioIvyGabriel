// O agrupamento das certificações por emissor (R-19), com o conteúdo escrito no próprio teste.
import { describe, expect, it } from 'vitest';
import type { Certificacao } from '../../conteudo/esquemas';
import { porEmissor } from './emissores';

const tema = (nome: string) => ({ pt: nome, en: `${nome} (en)` });

function curso(emissor: string, horas: number | undefined, temas: string[]): Certificacao {
  return { id: 'curso', nome: tema('Curso'), emissor, horas, temas: temas.map(tema) };
}

describe('certificações por emissor (R-19)', () => {
  it('as horas do mesmo emissor somam', () => {
    const emissores = porEmissor(
      [curso('Escola A', 40, ['Testes']), curso('Escola A', 20, ['CSS'])],
      'pt',
    );

    expect(emissores).toEqual([{ emissor: 'Escola A', horas: 60, temas: ['Testes', 'CSS'] }]);
  });

  it('cada emissor fica com os próprios temas, na ordem em que aparece no conteúdo', () => {
    const emissores = porEmissor(
      [
        curso('Escola B', 10, ['Testes']),
        curso('Escola A', 20, ['CSS']),
        curso('Escola B', 5, ['Redes']),
      ],
      'pt',
    );

    expect(emissores).toEqual([
      { emissor: 'Escola B', horas: 15, temas: ['Testes', 'Redes'] },
      { emissor: 'Escola A', horas: 20, temas: ['CSS'] },
    ]);
  });

  it('o tema repetido no mesmo emissor aparece uma vez, também com outras maiúsculas', () => {
    const [emissor] = porEmissor(
      [curso('Escola A', 40, ['APIs REST', 'Testes']), curso('Escola A', 20, ['apis rest', 'CSS'])],
      'pt',
    );

    expect(emissor?.temas).toEqual(['APIs REST', 'Testes', 'CSS']);
  });

  it('o repetido é o do idioma da página: dois nomes em português podem ser um só em inglês', () => {
    const cursos: Certificacao[] = [
      {
        ...curso('Escola A', 1, []),
        temas: [
          { pt: 'Nuvem', en: 'Cloud' },
          { pt: 'Computação em nuvem', en: 'Cloud' },
        ],
      },
    ];

    expect(porEmissor(cursos, 'pt')[0]?.temas).toEqual(['Nuvem', 'Computação em nuvem']);
    expect(porEmissor(cursos, 'en')[0]?.temas).toEqual(['Cloud']);
  });

  it('o mesmo tema em dois emissores fica nos dois', () => {
    const emissores = porEmissor(
      [curso('Escola A', 1, ['CSS']), curso('Escola B', 1, ['CSS'])],
      'pt',
    );

    expect(emissores.map(({ temas }) => temas)).toEqual([['CSS'], ['CSS']]);
  });

  it('o emissor escrito com outras maiúsculas é o mesmo, com o nome do primeiro', () => {
    const emissores = porEmissor(
      [curso('Escola A', 1, ['CSS']), curso('ESCOLA  A', 2, ['Redes'])],
      'pt',
    );

    expect(emissores.map(({ emissor, horas }) => [emissor, horas])).toEqual([['Escola A', 3]]);
  });

  it('sem horas em nenhum curso, o emissor fica sem horas', () => {
    expect(porEmissor([curso('Escola A', undefined, ['CSS'])], 'pt')[0]?.horas).toBeUndefined();
  });

  it('o curso sem horas não apaga as dos outros', () => {
    const emissores = porEmissor(
      [curso('Escola A', undefined, ['CSS']), curso('Escola A', 30, ['Redes'])],
      'pt',
    );

    expect(emissores[0]?.horas).toBe(30);
  });

  it('sem certificações, a lista é vazia', () => {
    expect(porEmissor([], 'pt')).toEqual([]);
  });
});

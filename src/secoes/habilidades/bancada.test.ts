// A grade da bancada (2A), calculada no build a partir da ordem das categorias e da marca da
// rede. Cada caso diz, para cada módulo na ordem do conteúdo, quantas colunas ele ocupa e de
// onde saem as ligações.
import { describe, expect, it } from 'vitest';
import { montarBancada, palavrasDoLugar } from './bancada';

const comum = { rede: false };
const rede = { rede: true };
/** N módulos comuns. */
const comuns = (n: number) => Array.from({ length: n }, () => comum);

// As categorias da tela aprovada: Linguagens, Engenharia de Software, Banco de Dados,
// Frameworks, Ferramentas e DevOps, Metodologias Ágeis, IA Aplicada (rede) e Idiomas.
const DA_TELA = [...comuns(6), rede, comum];

describe('em três colunas (a partir de 1024 px)', () => {
  it('na tela aprovada, Ferramentas fecha a linha e a rede fica entre Metodologias e Idiomas', () => {
    const bancada = montarBancada(DA_TELA);

    expect(bancada.map((modulo) => modulo.tres.largura)).toEqual([1, 1, 1, 1, 2, 1, 2, 1]);
    expect(bancada.map((modulo) => modulo.tres.altura)).toEqual([1, 1, 1, 1, 1, 1, 2, 1]);
    expect(bancada.map((modulo) => modulo.tres.colunaDaRede)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
      false,
    ]);
  });

  it('na tela aprovada, cada módulo liga ao vizinho da mesma linha, e os dois da coluna 1 à rede', () => {
    const bancada = montarBancada(DA_TELA);

    expect(bancada.map((modulo) => modulo.tres.ligaADireita)).toEqual([
      true,
      true,
      false,
      true,
      false,
      true,
      false,
      true,
    ]);
  });

  it('na tela aprovada, as linhas descem de Banco de Dados, de Frameworks e de Metodologias', () => {
    const bancada = montarBancada(DA_TELA);

    expect(bancada.map((modulo) => modulo.tres.desce)).toEqual([
      undefined,
      undefined,
      'ultima',
      'primeira',
      undefined,
      'primeira',
      undefined,
      undefined,
    ]);
  });

  it('sem rede, três por linha, e o último cresce até fechar a linha', () => {
    expect(montarBancada(comuns(5)).map((modulo) => modulo.tres.largura)).toEqual([1, 1, 1, 1, 2]);
    expect(montarBancada(comuns(4)).map((modulo) => modulo.tres.largura)).toEqual([1, 1, 1, 3]);
    expect(montarBancada(comuns(3)).map((modulo) => modulo.tres.largura)).toEqual([1, 1, 1]);
  });

  it('sem rede, as linhas descem em zigue-zague: do último da linha 1, do primeiro da linha 2', () => {
    const bancada = montarBancada(comuns(7));

    expect(bancada.map((modulo) => modulo.tres.desce)).toEqual([
      undefined,
      undefined,
      'ultima',
      'primeira',
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('com a rede em primeiro, o vizinho de depois se estica pelas duas linhas da coluna 1', () => {
    const bancada = montarBancada([rede, ...comuns(4)]);

    expect(bancada.map((modulo) => modulo.tres.largura)).toEqual([2, 1, 1, 1, 1]);
    expect(bancada.map((modulo) => modulo.tres.altura)).toEqual([2, 2, 1, 1, 1]);
    expect(bancada.map((modulo) => modulo.tres.ligaADireita)).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  it('com a rede em primeiro, a linha desce do vizinho, na coluna 1, até a linha de baixo', () => {
    const bancada = montarBancada([rede, ...comuns(4)]);

    expect(bancada.map((modulo) => modulo.tres.desce)).toEqual([
      undefined,
      'primeira',
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('a linha desce da própria rede quando a linha de baixo começa depois do trio', () => {
    const bancada = montarBancada([...comuns(4), rede, comum, comum]);

    expect(bancada.map((modulo) => modulo.tres.desce)).toEqual([
      undefined,
      undefined,
      'ultima',
      'primeira',
      'ultima',
      undefined,
      undefined,
    ]);
  });

  it('com a rede em último, o vizinho de antes se estica pelas duas linhas da coluna 1', () => {
    const bancada = montarBancada([...comuns(4), rede]);

    expect(bancada.map((modulo) => modulo.tres.largura)).toEqual([1, 1, 1, 1, 2]);
    expect(bancada.map((modulo) => modulo.tres.altura)).toEqual([1, 1, 1, 2, 2]);
    expect(bancada.map((modulo) => modulo.tres.desce)).toEqual([
      undefined,
      undefined,
      'ultima',
      undefined,
      undefined,
    ]);
  });

  it('com a rede sozinha, ela ocupa a largura toda', () => {
    const [modulo] = montarBancada([rede]);

    expect(modulo?.tres).toEqual({
      largura: 3,
      altura: 1,
      colunaDaRede: false,
      ligaADireita: false,
      desce: undefined,
    });
  });

  it('com um módulo só antes da rede, ele se estica ao lado dela', () => {
    const bancada = montarBancada([comum, rede]);

    expect(bancada.map((modulo) => modulo.tres.largura)).toEqual([1, 2]);
    expect(bancada.map((modulo) => modulo.tres.altura)).toEqual([2, 2]);
  });

  it('depois do trio da rede, os módulos voltam a três por linha, e a linha desce do lado certo', () => {
    const bancada = montarBancada([comum, rede, ...comuns(5)]);

    expect(bancada.map((modulo) => modulo.tres.largura)).toEqual([1, 2, 1, 1, 1, 1, 3]);
    // Linha 1: o de antes e a rede; linha 2: o de depois e a rede; linha 3: três; linha 4: um.
    expect(bancada.map((modulo) => modulo.tres.desce)).toEqual([
      'primeira',
      undefined,
      'primeira',
      undefined,
      undefined,
      'ultima',
      undefined,
    ]);
  });
});

describe('em duas colunas (de 768 a 1023 px)', () => {
  it('na tela aprovada, dois por linha, com a rede e Idiomas na largura toda', () => {
    const bancada = montarBancada(DA_TELA);

    expect(bancada.map((modulo) => modulo.duas.largura)).toEqual([1, 1, 1, 1, 1, 1, 2, 2]);
    expect(bancada.map((modulo) => modulo.duas.ligaADireita)).toEqual([
      true,
      false,
      true,
      false,
      true,
      false,
      false,
      false,
    ]);
  });

  it('na tela aprovada, as linhas descem em zigue-zague até a rede e dela a Idiomas', () => {
    const bancada = montarBancada(DA_TELA);

    expect(bancada.map((modulo) => modulo.duas.desce)).toEqual([
      undefined,
      'ultima',
      'primeira',
      undefined,
      undefined,
      'ultima',
      'primeira',
      undefined,
    ]);
  });

  it('o módulo sozinho antes da rede cresce até a largura toda', () => {
    const bancada = montarBancada([...comuns(3), rede, comum, comum]);

    expect(bancada.map((modulo) => modulo.duas.largura)).toEqual([1, 1, 2, 2, 1, 1]);
  });

  it('com a rede em primeiro, ela fica sozinha na linha, e os outros seguem dois a dois', () => {
    const bancada = montarBancada([rede, ...comuns(3)]);

    expect(bancada.map((modulo) => modulo.duas.largura)).toEqual([2, 1, 1, 2]);
    expect(bancada.map((modulo) => modulo.duas.desce)).toEqual([
      'ultima',
      'primeira',
      undefined,
      undefined,
    ]);
  });

  it('com a rede sozinha, ela ocupa a largura toda', () => {
    expect(montarBancada([rede]).map((modulo) => modulo.duas.largura)).toEqual([2]);
  });
});

describe('em qualquer grade', () => {
  it('sem nenhum módulo, a bancada fica vazia', () => {
    expect(montarBancada([])).toEqual([]);
  });

  it('recusa duas redes: o conteúdo só deixa uma (validar.ts)', () => {
    expect(() => montarBancada([rede, comum, rede])).toThrow('só uma categoria pode ter rede');
  });
});

describe('as palavras que o CSS lê (data-duas e data-tres)', () => {
  it('juntam a largura, a altura, a coluna da rede, a ligação e o lado da linha que desce', () => {
    const palavras = montarBancada(DA_TELA).map(palavrasDoLugar);

    expect(palavras.map((lugar) => lugar.tres)).toEqual([
      'largura-1 liga',
      'largura-1 liga',
      'largura-1 desce-ultima',
      'largura-1 liga desce-primeira',
      'largura-2',
      'largura-1 liga desce-primeira',
      'largura-2 altura-2 coluna-2',
      'largura-1 liga',
    ]);
    expect(palavras.map((lugar) => lugar.duas)).toEqual([
      'largura-1 liga',
      'largura-1 desce-ultima',
      'largura-1 liga desce-primeira',
      'largura-1',
      'largura-1 liga',
      'largura-1 desce-ultima',
      'largura-2 desce-primeira',
      'largura-2',
    ]);
  });
});

// Os arranjos que tests/tela/habilidades.spec.ts monta no navegador, copiados de lá: o teste de
// tela não importa de src/ (lint da guarda da tela). Se a regra mudar, este teste quebra e lembra
// de atualizar os dois.
const ARRANJOS: Readonly<Record<string, readonly (readonly [boolean, string, string])[]>> = {
  'rede em primeiro': [
    [true, 'largura-2 desce-ultima', 'largura-2 altura-2 coluna-2'],
    [false, 'largura-1 liga desce-primeira', 'largura-1 altura-2 liga desce-primeira'],
    [false, 'largura-1', 'largura-1 liga'],
    [false, 'largura-1 liga', 'largura-1 liga'],
    [false, 'largura-1', 'largura-1'],
  ],
  'rede em último': [
    [false, 'largura-1 liga', 'largura-1 liga'],
    [false, 'largura-1 desce-ultima', 'largura-1 liga'],
    [false, 'largura-1 liga desce-primeira', 'largura-1 desce-ultima'],
    [false, 'largura-1', 'largura-1 altura-2 liga'],
    [true, 'largura-2', 'largura-2 altura-2 coluna-2'],
  ],
  'rede sozinha': [[true, 'largura-2', 'largura-3']],
  'um módulo antes da rede': [
    [false, 'largura-2 desce-ultima', 'largura-1 altura-2 liga'],
    [true, 'largura-2', 'largura-2 altura-2 coluna-2'],
  ],
  'rede no meio de quatro': [
    [false, 'largura-1 liga', 'largura-3 desce-ultima'],
    [false, 'largura-1 desce-ultima', 'largura-1 liga desce-primeira'],
    [true, 'largura-2 desce-primeira', 'largura-2 altura-2 coluna-2'],
    [false, 'largura-2', 'largura-1 liga'],
  ],
  'sem rede, quatro módulos': [
    [false, 'largura-1 liga', 'largura-1 liga'],
    [false, 'largura-1 desce-ultima', 'largura-1 liga'],
    [false, 'largura-1 liga', 'largura-1 desce-ultima'],
    [false, 'largura-1', 'largura-3'],
  ],
};

describe('os arranjos do teste de tela', () => {
  it.each(Object.entries(ARRANJOS))('%s: as palavras são as que o build calcula', (_, arranjo) => {
    const palavras = montarBancada(arranjo.map(([ehRede]) => ({ rede: ehRede }))).map(
      palavrasDoLugar,
    );

    expect(palavras.map(({ duas, tres }) => [duas, tres])).toEqual(
      arranjo.map(([, duas, tres]) => [duas, tres]),
    );
  });
});

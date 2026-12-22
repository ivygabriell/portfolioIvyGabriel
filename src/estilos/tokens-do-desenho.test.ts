// O src/estilos/tokens.json é o registro do desenho (processo/telas/tokens.json) escrito em
// valores de CSS: o teste prova a regra de conversão e que o arquivo do código está em dia
// com o do desenho.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tokensDoCodigo } from './tokens-do-desenho';

const lerJson = (caminho: string): unknown => JSON.parse(readFileSync(caminho, 'utf8'));

describe('tokensDoCodigo', () => {
  it('escreve a cor primitiva em minúsculas, como o Prettier pede no CSS gerado', () => {
    const desenho = {
      primitivos: { cor: { papel: { 50: { $type: 'color', $value: '#FBF7F0' } } } },
    };

    expect(tokensDoCodigo(desenho)).toEqual({
      cor: { papel: { 50: { $type: 'color', $value: '#fbf7f0' } } },
    });
  });

  it('põe px no espaço, no raio e no traço, que o desenho exporta sem unidade', () => {
    const desenho = {
      primitivos: {
        espaco: { 4: { $type: 'spacing', $value: '16' } },
        raio: { pilula: { $type: 'borderRadius', $value: '999' } },
        traco: { modulo: { $type: 'borderWidth', $value: '2.5' } },
      },
    };

    expect(tokensDoCodigo(desenho)).toEqual({
      espaco: { 4: { $type: 'dimension', $value: '16px' } },
      raio: { pilula: { $type: 'dimension', $value: '999px' } },
      traco: { modulo: { $type: 'dimension', $value: '2.5px' } },
    });
  });

  it('escreve o tamanho de letra em rem, para seguir a letra escolhida no navegador', () => {
    const desenho = { primitivos: { tamanho: { 1: { $type: 'fontSizes', $value: '13' } } } };

    expect(tokensDoCodigo(desenho)).toEqual({
      tamanho: { 1: { $type: 'dimension', $value: '0.8125rem' } },
    });
  });

  it('deixa o teto do nome em px, como manda o catálogo ("O nome é fluido")', () => {
    const desenho = {
      primitivos: { tamanho: { nome: { celular: { $type: 'fontSizes', $value: '88' } } } },
    };

    expect(tokensDoCodigo(desenho)).toEqual({
      tamanho: { nome: { celular: { $type: 'dimension', $value: '88px' } } },
    });
  });

  it('escreve a família da fonte com a reserva do sistema', () => {
    const desenho = {
      primitivos: { fonte: { nome: { $type: 'fontFamilies', $value: ['Bricolage Grotesque'] } } },
    };

    expect(tokensDoCodigo(desenho)).toEqual({
      fonte: {
        nome: { $type: 'fontFamily', $value: "'Bricolage Grotesque', system-ui, sans-serif" },
      },
    });
  });

  it('escreve o peso como número', () => {
    const desenho = { primitivos: { peso: { nome: { $type: 'fontWeights', $value: '800' } } } };

    expect(tokensDoCodigo(desenho)).toEqual({
      peso: { nome: { $type: 'fontWeight', $value: 800 } },
    });
  });

  it('troca a referência do semântico pela propriedade do primitivo', () => {
    const desenho = {
      primitivos: { cor: { tinta: { 900: { $type: 'color', $value: '#1B1613' } } } },
      'semantico/claro': { texto: { principal: { $type: 'color', $value: '{cor.tinta.900}' } } },
    };

    expect(tokensDoCodigo(desenho)).toEqual({
      cor: { tinta: { 900: { $type: 'color', $value: '#1b1613' } } },
      texto: { principal: { $type: 'color', $value: 'var(--cor-tinta-900)' } },
    });
  });

  it('escreve a curva, a duração e o número do movimento em CSS', () => {
    const desenho = {
      movimento: {
        curva: { saida: { $type: 'cubicBezier', $value: [0.16, 1, 0.3, 1] } },
        duracao: { nome: { $type: 'duration', $value: '700ms' } },
        limiar: { secao: { $type: 'number', $value: 0.3 } },
      },
    };

    expect(tokensDoCodigo(desenho)).toEqual({
      curva: { saida: { $type: 'cubicBezier', $value: 'cubic-bezier(0.16, 1, 0.3, 1)' } },
      duracao: { nome: { $type: 'duration', $value: '700ms' } },
      limiar: { secao: { $type: 'number', $value: 0.3 } },
    });
  });

  it('ignora o que começa com $ no registro e nos grupos, mesmo com cara de token', () => {
    const desenho = {
      $themes: [{ name: 'claro' }],
      $metadata: { solto: { $type: 'color', $value: '#000000' } },
      primitivos: {
        $extensions: { solto: { $type: 'color', $value: '#000000' } },
        peso: { regular: { $type: 'fontWeights', $value: '400' } },
      },
    };

    expect(tokensDoCodigo(desenho)).toEqual({
      peso: { regular: { $type: 'fontWeight', $value: 400 } },
    });
  });

  it.each([
    ['um tipo que a regra não conhece', { primitivos: { xis: { $type: 'sombra', $value: '1' } } }],
    ['uma medida que não é número', { primitivos: { xis: { $type: 'spacing', $value: 'x' } } }],
    [
      'uma referência a um token que não existe',
      { 'semantico/claro': { xis: { $type: 'color', $value: '{cor.nao.existe}' } } },
    ],
    [
      'o mesmo nome em dois conjuntos',
      {
        primitivos: { xis: { $type: 'number', $value: 1 } },
        movimento: { xis: { $type: 'number', $value: 2 } },
      },
    ],
  ])('recusa %s, com o nome do token', (_caso, desenho) => {
    expect(() => tokensDoCodigo(desenho)).toThrow('xis');
  });

  it.each([
    ['uma família que não é lista', { $type: 'fontFamilies', $value: 'Bricolage Grotesque' }],
    ['um peso que não é número', { $type: 'fontWeights', $value: 'negrito' }],
    ['uma medida vazia', { $type: 'spacing', $value: ' ' }],
    ['uma curva com três números', { $type: 'cubicBezier', $value: [0.16, 1, 0.3] }],
    ['uma duração que não é em ms', { $type: 'duration', $value: '1.5s' }],
    ['um número escrito como texto', { $type: 'number', $value: '0.3' }],
    ['uma cor que não é texto', { $type: 'color', $value: 123 }],
    ['um tipo que só existe no protótipo do objeto', { $type: 'toString', $value: '1' }],
    ['um valor solto, sem $value', 5],
  ])('recusa %s, com o nome do token', (_caso, token) => {
    expect(() => tokensDoCodigo({ primitivos: { xis: token } })).toThrow('xis:');
  });

  it('recusa um nome que é token num conjunto e grupo no outro', () => {
    const desenho = {
      primitivos: { xis: { $type: 'number', $value: 1 } },
      movimento: { xis: { b: { $type: 'number', $value: 2 } } },
    };

    expect(() => tokensDoCodigo(desenho)).toThrow('xis');
  });

  it('recusa um nome que é grupo num conjunto e token no outro', () => {
    const desenho = {
      primitivos: { xis: { b: { $type: 'number', $value: 1 } } },
      movimento: { xis: { $type: 'number', $value: 2 } },
    };

    expect(() => tokensDoCodigo(desenho)).toThrow('xis');
  });

  // Nomes que todo objeto já tem no protótipo: sem olhar só o que é do grupo, o token sumia
  // da saída (constructor como grupo) ou era recusado com o motivo errado (toString no fim).
  it('aceita um token e um grupo com nomes que existem no protótipo do objeto', () => {
    const desenho = {
      primitivos: {
        constructor: { a: { $type: 'number', $value: 1 } },
        toString: { $type: 'number', $value: 2 },
      },
    };

    const codigo = tokensDoCodigo(desenho);

    expect(Object.entries(codigo)).toEqual([
      ['constructor', { a: { $type: 'number', $value: 1 } }],
      ['toString', { $type: 'number', $value: 2 }],
    ]);
  });

  it('recusa um registro que não é objeto', () => {
    expect(() => tokensDoCodigo(null)).toThrow('o registro do desenho precisa ser um objeto');
  });
});

it('o src/estilos/tokens.json está em dia com o registro do desenho', () => {
  expect(lerJson('src/estilos/tokens.json')).toEqual(
    tokensDoCodigo(lerJson('processo/telas/tokens.json')),
  );
});

it('controle: um token do desenho mudado é acusado', () => {
  const desenho = lerJson('processo/telas/tokens.json') as {
    primitivos: { cor: { papel: { 50: { $value: string } } } };
  };
  desenho.primitivos.cor.papel['50'].$value = '#000000';

  expect(lerJson('src/estilos/tokens.json')).not.toEqual(tokensDoCodigo(desenho));
});

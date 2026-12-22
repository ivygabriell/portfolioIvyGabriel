// Issues #132 e #120: o CPF passa a aceitar qualquer quantidade de espaços entre os dígitos e
// os blocos (e o par de linhas seguidas, com CRLF, espaço no fim ou recuo). Um trecho longo de
// espaços é o que separa o custo linear do que cresce: um separador ambíguo (\s*[.-]?\s* ou
// \s*\s*) relê o trecho a partir de cada espaço e fica quadrático nele.
// Cada teste compara o tempo com a mesma linha em que os espaços viram sublinhados, que não
// estão em nenhuma classe da regra: a carga da máquina se anula na comparação, como nos testes
// do PR #138. A forma linear leva o mesmo nos dois; a quadrática, segundos nos espaços.
// Roda dadosNaLinha e dadosNasLinhas, as funções que a verificação de dados pessoais chama.
// Apagar ou enfraquecer este teste é mudança de regra.
import { describe, expect, it } from 'vitest';
import { dadosNaLinha, dadosNasLinhas } from '../../scripts/regras-de-dados-pessoais.mjs';
import { idsComFormaDeCpf } from '../fixtures/pessoais';

const ARQUIVO = 'conteudo/curriculo.md';
// Os começos de um CPF que param antes de cada tipo de separador: dentro de um bloco, entre
// os blocos, depois de um ponto ou de um traço, antes dos dois últimos dígitos e depois da
// barra; também colado a uma letra e depois do rótulo. Os dez dígitos espaçados são um
// começo em cada dígito, e um deles chega ao trecho antes dos dois últimos dígitos e outro
// depois do último: com um só começo por trecho, a forma quadrática ali ficava abaixo do
// piso de 200 ms (test-engineer, PR #140).
const COMECOS = [
  '1',
  '12',
  '123',
  '123.',
  '123 -',
  '123456789',
  '123.456.789/',
  'x1 2',
  'CPF 1 2',
  '1 2 3 4 5 6 7 8 9 0',
];
const REPETICOES = 60;
const TRECHO = 4000;

function linhaCom(trecho: string): string {
  return COMECOS.map((comeco) => `${comeco}${trecho}x `)
    .join('')
    .repeat(REPETICOES);
}

function medir(conferir: () => unknown): number {
  const inicio = performance.now();
  conferir();
  return performance.now() - inicio;
}

describe('o custo do CPF com espaços repetidos (issues #132 e #120)', () => {
  it('confere trechos longos de espaços depois de cada começo no tempo de um trecho neutro', () => {
    const neutro = linhaCom('_'.repeat(TRECHO));
    const espacos = linhaCom(' '.repeat(TRECHO));
    const tempoDoNeutro = medir(() => expect(dadosNaLinha(ARQUIVO, neutro)).toEqual([]));
    const tempo = medir(() => expect(dadosNaLinha(ARQUIVO, espacos)).toEqual([]));
    expect(tempo).toBeLessThan(10 * tempoDoNeutro + 200);
  });

  it('confere trechos longos de tabs e de CR no tempo de um trecho neutro', () => {
    const neutro = linhaCom('_'.repeat(TRECHO));
    const brancos = linhaCom('\t\r'.repeat(TRECHO / 2));
    const tempoDoNeutro = medir(() => expect(dadosNaLinha(ARQUIVO, neutro)).toEqual([]));
    const tempo = medir(() => expect(dadosNaLinha(ARQUIVO, brancos)).toEqual([]));
    expect(tempo).toBeLessThan(10 * tempoDoNeutro + 200);
  });

  // As entidades de espaço viram espaços nas variantes decodificadas, a de ENTIDADES_DO_CPF
  // também. O trecho neutro aqui é de &commat;, do mesmo tamanho, decodificado nos dois mapas
  // e trocado por @, fora de toda classe da regra: os dois lados pagam a mesma decodificação,
  // que é uma troca linear por variante, e a comparação mede o que os espaços decodificados
  // custam a mais (code-reviewer, PR #140). A forma quadrática da regex nos separadores fica
  // com os testes de espaços, de tabs e do par de linhas, que a derrubam sozinhos; um quarto
  // do trecho basta e deixa o teste em cerca de um segundo (revisão adversária, PR #140).
  it('confere trechos longos de entidades de espaço no tempo de um trecho neutro', () => {
    const neutro = linhaCom('&commat;'.repeat(TRECHO / 4));
    const entidades = linhaCom('&thinsp;'.repeat(TRECHO / 4));
    const tempoDoNeutro = medir(() => expect(dadosNaLinha(ARQUIVO, neutro)).toEqual([]));
    const tempo = medir(() => expect(dadosNaLinha(ARQUIVO, entidades)).toEqual([]));
    expect(tempo).toBeLessThan(10 * tempoDoNeutro + 200);
  });

  // O par de linhas seguidas junta o espaço do fim de uma com o recuo da outra.
  it('confere o par de linhas com espaço no fim e recuo longos no tempo de um trecho neutro', () => {
    const linhas = (branco: string) =>
      Array.from({ length: 40 }, () =>
        COMECOS.flatMap((comeco) => [`${comeco}${branco}`, `${branco}x`]),
      ).flat();
    const tempoDoNeutro = medir(() =>
      expect(dadosNasLinhas(ARQUIVO, linhas('_'.repeat(TRECHO)))).toEqual([]),
    );
    const tempo = medir(() =>
      expect(dadosNasLinhas(ARQUIVO, linhas(' '.repeat(TRECHO)))).toEqual([]),
    );
    expect(tempo).toBeLessThan(10 * tempoDoNeutro + 200);
  });

  // O par lido colado, com um dígito dos dois lados da quebra: o espaço do fim e o recuo
  // longos entre um começo e o dígito da quebra (revisão adversária, PR #140).
  it('confere o par colado com espaço no fim e recuo longos no tempo de um trecho neutro', () => {
    const linhas = (branco: string) =>
      Array.from({ length: 40 }, () =>
        COMECOS.flatMap((comeco) => [`${comeco}${branco}0`, `0${branco}x`]),
      ).flat();
    const tempoDoNeutro = medir(() =>
      expect(dadosNasLinhas(ARQUIVO, linhas('_'.repeat(TRECHO)))).toEqual([]),
    );
    const tempo = medir(() =>
      expect(dadosNasLinhas(ARQUIVO, linhas(' '.repeat(TRECHO)))).toEqual([]),
    );
    expect(tempo).toBeLessThan(10 * tempoDoNeutro + 200);
  });

  // O controle positivo: a mesma linha longa de espaços, com um CPF espaçado no fim, acusa.
  // Os trechos foram lidos até o fim.
  it('acusa um CPF com espaços repetidos no fim da linha longa', () => {
    const [ID = ''] = idsComFormaDeCpf(1, 132);
    const linha = `${linhaCom(' '.repeat(TRECHO))}${ID.split('').join('   ')}`;
    expect(dadosNaLinha(ARQUIVO, linha)).toEqual(['cpf']);
  });

  // "Quantos espaços forem": quarenta entre cada dígito acusam (test-engineer, PR #140).
  it('acusa um CPF com quarenta espaços entre cada dígito', () => {
    const [ID = ''] = idsComFormaDeCpf(1, 132);
    expect(dadosNaLinha(ARQUIVO, ID.split('').join(' '.repeat(40)))).toEqual(['cpf']);
  });
});

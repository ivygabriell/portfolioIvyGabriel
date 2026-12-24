// Prova da linha "Segredos" do CONSTRAINTS.md: o gitleaks, com o .gitleaks.toml do
// projeto, acha telefone, link do WhatsApp com número, e-mail fora da lista
// permitida e token, e só aceita em tests/fixtures/ os valores reservados.
// Os valores vêm de tests/fixtures/contato.ts. O controle positivo é a regra
// esperada na saída. Apagar ou enfraquecer este teste é mudança de regra
// (CONSTRAINTS.md, piso). Os casos estão divididos nos tests/seguranca/segredos-*.test.ts
// para o Vitest rodá-los em paralelo (issue #109).
import { afterEach, describe, expect, it } from 'vitest';
import {
  CAMINHOS_COM_NUMERO,
  TELEFONE_FORMATADO,
  TELEFONE_SO_DIGITOS,
  TELEFONES_DEPOIS_DE_VIRGULA,
  TELEFONES_EM_FORMATOS_COMUNS,
  TELEFONES_EM_OUTROS_FORMATOS,
} from '../fixtures/contato';
import { limparPastas, pasta, varrer, varrerPorCaso } from './segredos-apoio';

afterEach(limparPastas);

describe('segredos: o que viola', () => {
  const comuns = varrerPorCaso(TELEFONES_EM_FORMATOS_COMUNS, (i) => `src/comum-${i}.ts`);
  const outros = varrerPorCaso(TELEFONES_EM_OUTROS_FORMATOS, (i) => `src/outro-${i}.ts`);

  it('acha um celular brasileiro formatado', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const fone = '${TELEFONE_FORMATADO}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
    expect(r.saida).not.toContain(TELEFONE_FORMATADO);
  });

  it('acha um celular brasileiro só com dígitos', () => {
    const r = varrer(
      pasta({ 'src/contato.ts': `export const fone = '${TELEFONE_SO_DIGITOS}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
  });

  it.each(TELEFONES_EM_FORMATOS_COMUNS.map((telefone, i) => [telefone, i] as const))(
    'acha o celular no formato comum %s',
    (_telefone, i) => {
      expect(comuns.codigo(), comuns.saida()).toBe(1);
      expect(comuns.achados(i), comuns.saida()).toEqual(['telefone-br:1']);
    },
  );

  it.each(TELEFONES_EM_OUTROS_FORMATOS.map((telefone, i) => [telefone, i] as const))(
    'acha o telefone no formato %s',
    (_telefone, i) => {
      expect(outros.codigo(), outros.saida()).toBe(1);
      expect(outros.achados(i), outros.saida()).toEqual(['telefone-br:1']);
    },
  );

  it('acha um telefone na mesma linha do número de um certificado', () => {
    const linha = `${CAMINHOS_COM_NUMERO[0]} e ${TELEFONE_SO_DIGITOS}`;
    const r = varrer(pasta({ 'src/contato.ts': `export const texto = '${linha}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    // "telefone-br em ", e não só "telefone-br", para não passar com telefone-br-certificado.
    expect(r.saida).toContain('telefone-br em ');
  });

  // A vírgula é separador (CSV, listas); um decimal com vírgula e os mesmos dígitos
  // também acusa, por decisão da Lead: vazar é pior que um falso positivo.
  it.each(TELEFONES_DEPOIS_DE_VIRGULA)('acha o telefone depois da vírgula em %s', (texto) => {
    const r = varrer(pasta({ 'src/dados.csv': `${texto}\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
  });
});

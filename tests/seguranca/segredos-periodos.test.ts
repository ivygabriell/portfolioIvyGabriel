// Prova da linha "Segredos" do CONSTRAINTS.md: o gitleaks, com o .gitleaks.toml do
// projeto, acha telefone, link do WhatsApp com número, e-mail fora da lista
// permitida e token, e só aceita em tests/fixtures/ os valores reservados.
// Os valores vêm de tests/fixtures/contato.ts. O controle positivo é a regra
// esperada na saída. Apagar ou enfraquecer este teste é mudança de regra
// (CONSTRAINTS.md, piso). Os casos estão divididos nos tests/seguranca/segredos-*.test.ts
// para o Vitest rodá-los em paralelo (issue #109).
import { describe, expect, it } from 'vitest';
import { CAMINHOS_COM_NUMERO, PERIODOS } from '../fixtures/contato';
import { SO_A_TESTEMUNHA, varrerPorCaso } from './segredos-apoio';

const TEXTOS = [...PERIODOS, ...CAMINHOS_COM_NUMERO];

// A lista "aceita %s, que não é telefone" está repartida em segredos-periodos e
// segredos-datas.
describe('segredos: o que passa', () => {
  const grupo = varrerPorCaso(TEXTOS, (i) => `conteudo/item-${i}.ts`);
  const lidos = varrerPorCaso(TEXTOS, (i) => `conteudo/item-${i}.ts`, { comTestemunha: true });

  it.each(TEXTOS.map((texto, i) => [texto, i] as const))(
    'aceita %s, que não é telefone',
    (_texto, i) => {
      expect(grupo.achados(i), grupo.saida()).toEqual([]);
      expect(grupo.codigo(), grupo.saida()).toBe(grupo.codigoPelosAchados());
      expect(lidos.achados(i), lidos.saida()).toEqual(SO_A_TESTEMUNHA);
    },
  );
});

// Prova da linha "Segredos" do CONSTRAINTS.md: o gitleaks, com o .gitleaks.toml do
// projeto, acha telefone, link do WhatsApp com número, e-mail fora da lista
// permitida e token, e só aceita em tests/fixtures/ os valores reservados.
// Os valores vêm de tests/fixtures/contato.ts. O controle positivo é a regra
// esperada na saída. Apagar ou enfraquecer este teste é mudança de regra
// (CONSTRAINTS.md, piso). Os casos estão divididos nos tests/seguranca/segredos-*.test.ts
// para o Vitest rodá-los em paralelo (issue #109).
import { afterEach, describe, expect, it } from 'vitest';
import { CAMINHOS_COM_NUMERO, PERIODOS } from '../fixtures/contato';
import { limparPastas, pasta, varrer } from './segredos-apoio';

afterEach(limparPastas);

// A lista "aceita %s, que não é telefone" está repartida em segredos-periodos e
// segredos-datas.
describe('segredos: o que passa', () => {
  it.each([...PERIODOS, ...CAMINHOS_COM_NUMERO])('aceita %s, que não é telefone', (texto) => {
    const r = varrer(pasta({ 'conteudo/item.ts': `export const texto = '${texto}';\n` }));
    expect(r.codigo, r.saida).toBe(0);
  });
});

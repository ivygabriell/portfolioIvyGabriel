// Prova da linha "Segredos" do CONSTRAINTS.md: o gitleaks, com o .gitleaks.toml do
// projeto, acha telefone, link do WhatsApp com número, e-mail fora da lista
// permitida e token, e só aceita em tests/fixtures/ os valores reservados.
// Os valores vêm de tests/fixtures/contato.ts. O controle positivo é a regra
// esperada na saída. Apagar ou enfraquecer este teste é mudança de regra
// (CONSTRAINTS.md, piso). Os casos estão divididos nos tests/seguranca/segredos-*.test.ts
// para o Vitest rodá-los em paralelo (issue #109).
import { afterEach, describe, expect, it } from 'vitest';
import { TELEFONES_DA_REVISAO, IDS_DE_CERTIFICADO_FORA_DO_ENDERECO } from '../fixtures/contato';
import { limparPastas, pasta, varrerPorCaso, varrer } from './segredos-apoio';

afterEach(limparPastas);

const TEXTOS = [...TELEFONES_DA_REVISAO];

// A lista "acha o telefone em %s" está repartida em segredos-telefone-tipografico, segredos-telefone-parecidos e segredos-telefone-revisao.
describe('segredos: o que viola', () => {
  const grupo = varrerPorCaso(TEXTOS, (i) => `src/contato-${i}.ts`);

  it.each(TEXTOS.map((texto, i) => [texto, i] as const))('acha o telefone em %s', (texto, i) => {
    expect(grupo.codigo(), grupo.saida()).toBe(1);
    expect(grupo.achados(i), grupo.saida()).toEqual(['telefone-br:1']);
    expect(grupo.saida()).not.toContain(texto);
  });

  // Com execução própria: um deles acusa só telefone-br-certificado, e o código 1 é dele.
  it.each(IDS_DE_CERTIFICADO_FORA_DO_ENDERECO)('acha o telefone em %s', (texto) => {
    const r = varrer(pasta({ 'src/contato.ts': `export const texto = '${texto}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
    expect(r.saida).not.toContain(texto);
  });
});

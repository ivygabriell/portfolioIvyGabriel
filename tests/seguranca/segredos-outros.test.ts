// Prova da linha "Segredos" do CONSTRAINTS.md: o gitleaks, com o .gitleaks.toml do
// projeto, acha telefone, link do WhatsApp com número, e-mail fora da lista
// permitida e token, e só aceita em tests/fixtures/ os valores reservados.
// Os valores vêm de tests/fixtures/contato.ts. O controle positivo é a regra
// esperada na saída. Apagar ou enfraquecer este teste é mudança de regra
// (CONSTRAINTS.md, piso). Os casos estão divididos nos tests/seguranca/segredos-*.test.ts
// para o Vitest rodá-los em paralelo (issue #109).
import { afterEach, describe, expect, it } from 'vitest';
import {
  EMAIL_FORA_DA_LISTA,
  LINK_WHATSAPP,
  NUMERO_RESERVADO,
  TELEFONE_E164,
  TOKEN_GITHUB_FALSO,
} from '../fixtures/contato';
import { PERMITIR, limparPastas, pasta, varrer } from './segredos-apoio';

afterEach(limparPastas);

describe('segredos: o que viola', () => {
  it('acha um telefone no formato E.164', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const fone = '${TELEFONE_E164}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
  });

  it('acha um link do WhatsApp com número', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const link = '${LINK_WHATSAPP}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('whatsapp-com-numero');
  });

  it('acha um e-mail fora da lista permitida', () => {
    const r = varrer(
      pasta({ 'src/contato.ts': `export const email = '${EMAIL_FORA_DA_LISTA}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('email-fora-da-lista');
  });

  it('acha um token pelas regras padrão do gitleaks', () => {
    const r = varrer(pasta({ 'src/config.ts': `export const chave = '${TOKEN_GITHUB_FALSO}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('github-pat');
  });

  it('não aceita o comentário que pede para ignorar a linha', () => {
    const r = varrer(
      pasta({ 'src/config.ts': `export const chave = '${TOKEN_GITHUB_FALSO}'; // ${PERMITIR}\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('github-pat');
  });

  it('acha o número reservado das fixtures fora de tests/fixtures/', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const fone = '+${NUMERO_RESERVADO}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
  });

  it('acha em tests/fixtures/ um número fora do prefixo reservado', () => {
    const r = varrer(
      pasta({ 'tests/fixtures/contato.ts': `export const fone = '${TELEFONE_E164}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
  });

  it('acha em tests/fixtures/ um link do WhatsApp fora do prefixo reservado', () => {
    const r = varrer(
      pasta({ 'tests/fixtures/contato.ts': `export const link = '${LINK_WHATSAPP}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('whatsapp-com-numero');
  });
});

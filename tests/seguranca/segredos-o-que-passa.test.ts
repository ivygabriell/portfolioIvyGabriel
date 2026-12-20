// Prova da linha "Segredos" do CONSTRAINTS.md: o gitleaks, com o .gitleaks.toml do
// projeto, acha telefone, link do WhatsApp com número, e-mail fora da lista
// permitida e token, e só aceita em tests/fixtures/ os valores reservados.
// Os valores vêm de tests/fixtures/contato.ts. O controle positivo é a regra
// esperada na saída. Apagar ou enfraquecer este teste é mudança de regra
// (CONSTRAINTS.md, piso). Os casos estão divididos nos tests/seguranca/segredos-*.test.ts
// para o Vitest rodá-los em paralelo (issue #109).
import { afterEach, describe, expect, it } from 'vitest';
import {
  DECIMAL_COM_OS_DIGITOS,
  EMAIL_EXEMPLO,
  EMAIL_FORA_DA_LISTA,
  EMAIL_RESERVADO,
  LIMITE_FIXO_IGUAL_A_PERIODO,
  NUMERO_RESERVADO,
  TELEFONE_E164,
  TELEFONE_FORMATADO,
} from '../fixtures/contato';
import { limparPastas, pasta, varrer } from './segredos-apoio';

afterEach(limparPastas);

// A lista "aceita %s, que não é telefone" está em segredos-periodos e segredos-datas.
describe('segredos: o que passa', () => {
  it('aceita código sem dados de contato', () => {
    const r = varrer(
      pasta({ 'src/soma.ts': 'export const soma = (a: number, b: number) => a + b;\n' }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });

  it('aceita em tests/fixtures/ o número e o link com o prefixo reservado', () => {
    const conteudo = `export const fone = '+${NUMERO_RESERVADO}';\nexport const link = 'https://wa.me/${NUMERO_RESERVADO}';\n`;
    const r = varrer(pasta({ 'tests/fixtures/contato.ts': conteudo }));
    expect(r.codigo, r.saida).toBe(0);
  });

  it('aceita e-mail no domínio reservado .test', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const email = '${EMAIL_RESERVADO}';\n` }));
    expect(r.codigo, r.saida).toBe(0);
  });

  it('aceita e-mail em example.com', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const email = '${EMAIL_EXEMPLO}';\n` }));
    expect(r.codigo, r.saida).toBe(0);
  });

  it('aceita um decimal com ponto e os mesmos dígitos de um celular', () => {
    const r = varrer(
      pasta({ 'src/conta.ts': `export const valor = ${DECIMAL_COM_OS_DIGITOS};\n` }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });

  it('limite conhecido: aceita um fixo com DDD 11 igual a um período de mês e anos', () => {
    const r = varrer(
      pasta({ 'conteudo/item.ts': `export const texto = '${LIMITE_FIXO_IGUAL_A_PERIODO}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });

  it('aceita o nome de uma imagem em alta densidade, como logo@2x.png', () => {
    const r = varrer(pasta({ 'src/imagem.ts': "export const imagem = 'logo@2x.png';\n" }));
    expect(r.codigo, r.saida).toBe(0);
  });

  it('não varre as pastas geradas pelo build e pelas dependências', () => {
    const r = varrer(
      pasta({
        'dist/index.html': `<p>${TELEFONE_FORMATADO}</p>\n`,
        'node_modules/pacote/index.js': `module.exports = '${EMAIL_FORA_DA_LISTA}';\n`,
        'coverage/lcov.info': `SF:${TELEFONE_E164}\n`,
      }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });
});

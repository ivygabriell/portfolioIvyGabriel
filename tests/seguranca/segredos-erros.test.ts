// Prova da linha "Segredos" do CONSTRAINTS.md: o scripts/segredos.mjs separa "achou" de
// erro da ferramenta e falha (código 2) em cada caminho de erro do gitleaks. Os binários
// falsos só valem dentro do Vitest. Apagar ou enfraquecer este teste é mudança de regra
// (CONSTRAINTS.md, piso). Os casos estão divididos nos tests/seguranca/segredos-*.test.ts
// para o Vitest rodá-los em paralelo (issue #109).
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MODO_DE_TESTE, binarioFalso, limparPastas, pasta, varrer } from './segredos-apoio';

afterEach(limparPastas);

describe('segredos: erros que falham', () => {
  it('falha quando o alvo não existe', () => {
    const r = varrer(join(tmpdir(), 'segredos-alvo-que-nao-existe'));
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não existe');
  });

  it('falha quando a pasta varrida tem um .gitleaksignore', () => {
    const r = varrer(pasta({ '.gitleaksignore': 'abc:src/a.ts:regra:1\n', 'src/a.ts': '1\n' }));
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('.gitleaksignore');
  });

  it('recusa um binário com a soma SHA-256 diferente da fixada', () => {
    const falso = binarioFalso(0, '[]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso]);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('SHA-256');
  });

  it('falha quando o gitleaks sai com erro (código 1)', () => {
    const falso = binarioFalso(1);
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o gitleaks falhou (código 1)');
  });

  it('falha quando o gitleaks sai com 1 e escreve um relatório vazio', () => {
    const falso = binarioFalso(1, '[]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o gitleaks falhou (código 1)');
  });

  it('falha quando o gitleaks sai com 0 mas escreve um erro', () => {
    const falso = binarioFalso(0, '[]', 'fatal: erro do git');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o gitleaks escreveu erros: fatal: erro do git');
  });

  it('falha quando o relatório traz o valor em vez de REDACTED', () => {
    const falso = binarioFalso(10, '[{"RuleID":"x","File":"a","StartLine":1,"Secret":"valor"}]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o --redact não foi aplicado');
    expect(r.saida).not.toContain('valor"');
  });

  it('falha quando o gitleaks diz que achou e não escreve o relatório', () => {
    const falso = binarioFalso(10);
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('saiu com 10 sem escrever o relatório');
  });

  it('falha quando o gitleaks diz que achou e o relatório vem vazio', () => {
    const falso = binarioFalso(10, '[]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o relatório veio vazio');
  });

  it('falha quando o gitleaks passa sem escrever o relatório', () => {
    const falso = binarioFalso(0);
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('saiu com 0 sem escrever o relatório');
  });

  it('falha quando o gitleaks passa e o relatório traz achados', () => {
    const falso = binarioFalso(0, '[{"RuleID":"x","File":"a","StartLine":1,"Secret":"REDACTED"}]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('saiu com 0, mas o relatório traz achados');
  });

  it('falha quando o relatório não é uma lista', () => {
    const falso = binarioFalso(10, '{"RuleID":"x"}');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não é uma lista');
  });

  it('controle: o binário falso que acha e escreve o relatório dá código 1', () => {
    const falso = binarioFalso(
      10,
      '[{"RuleID":"regra-falsa","File":"a","StartLine":1,"Secret":"REDACTED"}]',
    );
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('regra-falsa');
  });

  it('fora dos testes, ignora o pedido de aceitar um binário sem a soma fixada', () => {
    const falso = binarioFalso(0, '[]');
    const semVitest = { ...MODO_DE_TESTE, VITEST: '' };
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], semVitest);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('SHA-256');
  });
});

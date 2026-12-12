// Prova do piso do CONSTRAINTS.md no ESLint: cada caso roda o ESLint com a
// configuração do próprio projeto sobre um trecho que viola e um trecho limpo.
// O controle positivo é a regra esperada (ruleId) no achado: prova que o teste
// exercitou a regra que diz medir, e não um erro qualquer.
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

async function regrasAcionadas(codigo: string, arquivo: string): Promise<string[]> {
  const [resultado] = await eslint.lintText(codigo, { filePath: arquivo });
  return (resultado?.messages ?? []).map((m) => m.ruleId ?? `sem-regra: ${m.message}`);
}

describe('piso: comentários que silenciam verificações', () => {
  it('recusa @ts-ignore', async () => {
    const regras = await regrasAcionadas('// @ts-ignore\nexport const a = 1;\n', 'src/caso.ts');
    expect(regras).toContain('@typescript-eslint/ban-ts-comment');
  });

  it('recusa @ts-nocheck', async () => {
    const regras = await regrasAcionadas('// @ts-nocheck\nexport const a = 1;\n', 'src/caso.ts');
    expect(regras).toContain('@typescript-eslint/ban-ts-comment');
  });

  it('recusa @ts-expect-error sem o motivo e o número da issue', async () => {
    const codigo = '// @ts-expect-error tipos errados\nexport const a: number = "x";\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toContain('@typescript-eslint/ban-ts-comment');
  });

  it('aceita @ts-expect-error com o motivo e o número da issue', async () => {
    const codigo =
      '// @ts-expect-error: a biblioteca ainda não tipa este campo, issue #12\nexport const a: number = "x";\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toEqual([]);
  });

  it('recusa um comentário eslint-disable, que não tem efeito e falha', async () => {
    const codigo = '/* eslint-disable no-empty */\nexport const a = 1;\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toContainEqual(expect.stringContaining('noInlineConfig'));
  });

  it('recusa um eslint-disable-next-line, que não desliga a regra', async () => {
    const codigo =
      '// eslint-disable-next-line @typescript-eslint/no-explicit-any\nexport const a: any = 1;\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toContain('@typescript-eslint/no-explicit-any');
  });
});

describe('piso: any, catch vazio e esboços', () => {
  it('recusa any explícito', async () => {
    const regras = await regrasAcionadas('export const a: any = 1;\n', 'src/caso.ts');
    expect(regras).toContain('@typescript-eslint/no-explicit-any');
  });

  it('recusa catch vazio', async () => {
    const codigo = 'export function f(g: () => void): void {\n  try {\n    g();\n  } catch {}\n}\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa catch só com comentário', async () => {
    const codigo =
      'export function f(g: () => void): void {\n  try {\n    g();\n  } catch {\n    // ignora\n  }\n}\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa throw new Error("Not implemented")', async () => {
    const codigo = 'export function f(): number {\n  throw new Error("Not implemented");\n}\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it("recusa throw Error('Not implemented') sem new", async () => {
    const codigo = "export function f(): number {\n  throw Error('Not implemented');\n}\n";
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa o esboço com a mensagem em template literal', async () => {
    const codigo =
      'export function f(n: number): number {\n  throw new Error(`Not implemented: ${n}`);\n}\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa TODO no lugar do código', async () => {
    const codigo = 'export function f(): number {\n  // TODO: calcular\n  return 0;\n}\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toContain('no-warning-comments');
  });

  it('aceita um módulo limpo', async () => {
    const codigo =
      'export function dobro(n: number): number {\n  try {\n    return n * 2;\n  } catch (erro) {\n    throw new Error("falhou", { cause: erro });\n  }\n}\n';
    const regras = await regrasAcionadas(codigo, 'src/caso.ts');
    expect(regras).toEqual([]);
  });
});

describe('piso: testes pulados ou isolados', () => {
  it('recusa it.skip', async () => {
    const codigo = "import { it } from 'vitest';\nit.skip('x', () => {});\n";
    const regras = await regrasAcionadas(codigo, 'tests/unit/caso.test.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa describe.only', async () => {
    const codigo = "import { describe } from 'vitest';\ndescribe.only('x', () => {});\n";
    const regras = await regrasAcionadas(codigo, 'tests/unit/caso.test.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa test.todo', async () => {
    const codigo = "import { test } from 'vitest';\ntest.todo('x');\n";
    const regras = await regrasAcionadas(codigo, 'tests/unit/caso.test.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa test.skipIf', async () => {
    const codigo = "import { test } from 'vitest';\ntest.skipIf(true)('x', () => {});\n";
    const regras = await regrasAcionadas(codigo, 'tests/unit/caso.test.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa test.fails', async () => {
    const codigo = "import { test } from 'vitest';\ntest.fails('x', () => {});\n";
    const regras = await regrasAcionadas(codigo, 'tests/unit/caso.test.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa test.fail e test.fixme do Playwright', async () => {
    const codigo =
      "import { test } from '@playwright/test';\ntest.fail();\ntest.fixme('x', async () => {});\n";
    const regras = await regrasAcionadas(codigo, 'tests/e2e/caso.spec.ts');
    expect(regras.filter((r) => r === 'no-restricted-syntax')).toHaveLength(2);
  });

  it('recusa it.concurrent.skip', async () => {
    const codigo = "import { it } from 'vitest';\nit.concurrent.skip('x', () => {});\n";
    const regras = await regrasAcionadas(codigo, 'tests/unit/caso.test.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('recusa xit e fit', async () => {
    const codigo = "import { xit, fit } from 'vitest';\nxit('x', () => {});\nfit('y', () => {});\n";
    const regras = await regrasAcionadas(codigo, 'tests/unit/caso.test.ts');
    expect(regras.filter((r) => r === 'no-restricted-imports')).toHaveLength(2);
  });

  it('aceita um teste comum', async () => {
    const codigo =
      "import { expect, it } from 'vitest';\nit('soma', () => {\n  expect(1 + 1).toBe(2);\n});\n";
    const regras = await regrasAcionadas(codigo, 'tests/unit/caso.test.ts');
    expect(regras).toEqual([]);
  });
});

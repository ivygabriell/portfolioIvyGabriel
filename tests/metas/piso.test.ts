// Prova do piso do CONSTRAINTS.md no ESLint: cada caso roda o ESLint com a
// configuração do próprio projeto sobre um trecho que viola e um trecho limpo.
// O controle positivo é a regra esperada (ruleId) no achado: prova que o teste
// exercitou a regra que diz medir, e não um erro qualquer.
import { describe, expect, it } from 'vitest';
import { regrasAcionadas } from '../apoio/lint';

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

  it.each([
    ['p.catch com arrow', '(p: Promise<void>) => p.catch(() => {})'],
    ['p.catch com function', '(p: Promise<void>) => p.catch(function () {})'],
    ['p.catch só com comentário', '(p: Promise<void>) => p.catch(() => {\n  // ignora\n})'],
    ['p?.catch', '(p?: Promise<void>) => p?.catch(() => {})'],
    ['o segundo argumento do then', '(p: Promise<void>, g: () => void) => p.then(g, () => {})'],
  ])('recusa %s vazio', async (_forma, funcao) => {
    const regras = await regrasAcionadas(`export const f = ${funcao};\n`, 'src/caso.ts');
    expect(regras).toContain('no-restricted-syntax');
  });

  it('aceita um p.catch que trata o erro', async () => {
    const codigo =
      'export const f = (p: Promise<void>, avisar: (erro: unknown) => void) =>\n  p.then(() => {}).catch((erro: unknown) => avisar(erro));\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toEqual([]);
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

// Os testes das seções ficam em src/, ao lado do componente; os outros, em tests/.
describe.each(['tests/unit/caso.test.ts', 'src/caso.test.ts', 'src/Caso.test.tsx'])(
  'piso: testes pulados ou isolados em %s',
  (arquivo) => {
    it('recusa it.skip', async () => {
      const codigo = "import { it } from 'vitest';\nit.skip('x', () => {});\n";
      const regras = await regrasAcionadas(codigo, arquivo);
      expect(regras).toContain('no-restricted-syntax');
    });

    it('recusa describe.only', async () => {
      const codigo = "import { describe } from 'vitest';\ndescribe.only('x', () => {});\n";
      const regras = await regrasAcionadas(codigo, arquivo);
      expect(regras).toContain('no-restricted-syntax');
    });

    it('recusa test.todo', async () => {
      const codigo = "import { test } from 'vitest';\ntest.todo('x');\n";
      const regras = await regrasAcionadas(codigo, arquivo);
      expect(regras).toContain('no-restricted-syntax');
    });

    it('recusa test.skipIf', async () => {
      const codigo = "import { test } from 'vitest';\ntest.skipIf(true)('x', () => {});\n";
      const regras = await regrasAcionadas(codigo, arquivo);
      expect(regras).toContain('no-restricted-syntax');
    });

    it('recusa test.fails', async () => {
      const codigo = "import { test } from 'vitest';\ntest.fails('x', () => {});\n";
      const regras = await regrasAcionadas(codigo, arquivo);
      expect(regras).toContain('no-restricted-syntax');
    });

    it('recusa it.concurrent.skip', async () => {
      const codigo = "import { it } from 'vitest';\nit.concurrent.skip('x', () => {});\n";
      const regras = await regrasAcionadas(codigo, arquivo);
      expect(regras).toContain('no-restricted-syntax');
    });

    it('recusa xit e fit', async () => {
      const codigo =
        "import { xit, fit } from 'vitest';\nxit('x', () => {});\nfit('y', () => {});\n";
      const regras = await regrasAcionadas(codigo, arquivo);
      expect(regras.filter((r) => r === 'no-restricted-imports')).toHaveLength(2);
    });

    it('aceita um teste comum', async () => {
      const codigo =
        "import { expect, it } from 'vitest';\nit('soma', () => {\n  expect(1 + 1).toBe(2);\n});\n";
      const regras = await regrasAcionadas(codigo, arquivo);
      expect(regras).toEqual([]);
    });

    it('recusa um teste vazio', async () => {
      const codigo = "import { it } from 'vitest';\nit('x', () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toContain('vitest/expect-expect');
    });

    it('recusa um expect sem conferência', async () => {
      const codigo = "import { expect, it } from 'vitest';\nit('x', () => {\n  expect(1);\n});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toContain('vitest/valid-expect');
    });
  },
);

// Um teste marcado para falhar aparece como aprovado no relatório: só o lint o vê.
describe.each(['tests/unit/caso.test.ts', 'src/caso.test.ts'])(
  'piso: teste marcado para falhar em %s',
  (arquivo) => {
    it.each([
      [
        'a opção fails',
        "import { expect, it } from 'vitest';\nit('x', { fails: true }, () => {\n  expect(1).toBe(2);\n});\n",
      ],
      [
        'a opção fails entre aspas',
        "import { expect, it } from 'vitest';\nit('x', { 'fails': true }, () => {\n  expect(1).toBe(2);\n});\n",
      ],
      [
        'o apelido no import',
        "import { expect, it as caso } from 'vitest';\ncaso.fails('x', () => {\n  expect(1).toBe(2);\n});\n",
      ],
      [
        'o apelido numa constante',
        "import { expect, it } from 'vitest';\nconst t = it;\nt.fails('x', () => {\n  expect(1).toBe(2);\n});\n",
      ],
      [
        'o apelido com colchetes',
        "import { expect, it as caso } from 'vitest';\ncaso['fails']('x', () => {\n  expect(1).toBe(2);\n});\n",
      ],
      [
        'a desestruturação',
        "import { expect, it } from 'vitest';\nconst { fails } = it;\nfails('x', () => {\n  expect(1).toBe(2);\n});\n",
      ],
      [
        'o apelido do test.fail do Playwright',
        "import { expect, test as caso } from '@playwright/test';\ncaso.fail('x', () => {\n  expect(1).toBe(2);\n});\n",
      ],
    ])('recusa %s', async (_forma, codigo) => {
      expect(await regrasAcionadas(codigo, arquivo)).toContain('no-restricted-syntax');
    });

    it('aceita o expect.fail, que reprova o teste', async () => {
      const codigo =
        "import { expect, it } from 'vitest';\nit('x', () => {\n  expect.fail('não devia chegar aqui');\n});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });
  },
);

describe('piso: testes do Playwright', () => {
  it('recusa test.fail e test.fixme do Playwright', async () => {
    const codigo =
      "import { test } from '@playwright/test';\ntest.fail();\ntest.fixme('x', async () => {});\n";
    const regras = await regrasAcionadas(codigo, 'tests/e2e/caso.spec.ts');
    expect(regras.filter((r) => r === 'no-restricted-syntax')).toHaveLength(2);
  });

  it.each([
    ['no describe', "test.describe.configure({ mode: 'serial', retries: 2 });"],
    ['no test', 'test.configure({ retries: 1 });'],
  ])('recusa uma nova tentativa pedida %s', async (_onde, linha) => {
    const codigo = `import { test } from '../apoio/tela';\n${linha}\n`;
    const regras = await regrasAcionadas(codigo, 'tests/tela/caso.spec.ts');
    expect(regras).toEqual(['no-restricted-syntax']);
  });

  it('recusa uma nova tentativa com a chave entre aspas', async () => {
    const codigo =
      "import { test } from '../apoio/tela';\ntest.describe.configure({ 'retries': 1 });\n";
    expect(await regrasAcionadas(codigo, 'tests/tela/caso.spec.ts')).toEqual([
      'no-restricted-syntax',
    ]);
  });

  it('aceita o configure sem nova tentativa', async () => {
    const codigo =
      "import { test } from '../apoio/tela';\ntest.describe.configure({ mode: 'serial' });\n";
    expect(await regrasAcionadas(codigo, 'tests/tela/caso.spec.ts')).toEqual([]);
  });
});

// As exceções têm dono: o consumir só nos controles da guarda e o bypassCSP só nos
// controles do sem rastro.
describe('piso: as exceções da guarda da tela', () => {
  it('aceita o consumir em tests/tela/guarda.spec.ts', async () => {
    const codigo =
      "import { test } from '../apoio/tela';\ntest('x', async ({ guarda }) => {\n  guarda.consumir('violacoes', /x/);\n});\n";
    expect(await regrasAcionadas(codigo, 'tests/tela/guarda.spec.ts')).toEqual([]);
  });

  it('aceita o bypassCSP em tests/seguranca/sem-rastro.spec.ts', async () => {
    const codigo = "import { test } from '../apoio/tela';\ntest.use({ bypassCSP: true });\n";
    expect(await regrasAcionadas(codigo, 'tests/seguranca/sem-rastro.spec.ts')).toEqual([]);
  });

  it('recusa o bypassCSP em tests/tela/guarda.spec.ts', async () => {
    const codigo = "import { test } from '../apoio/tela';\ntest.use({ bypassCSP: true });\n";
    expect(await regrasAcionadas(codigo, 'tests/tela/guarda.spec.ts')).toEqual([
      'no-restricted-syntax',
    ]);
  });

  it('recusa o consumir em tests/seguranca/sem-rastro.spec.ts', async () => {
    const codigo =
      "import { test } from '../apoio/tela';\ntest('x', async ({ guarda }) => {\n  guarda.consumir('violacoes', /x/);\n});\n";
    expect(await regrasAcionadas(codigo, 'tests/seguranca/sem-rastro.spec.ts')).toEqual([
      'no-restricted-syntax',
    ]);
  });

  it('recusa o consumir com a chave entre colchetes em tests/seguranca/sem-rastro.spec.ts', async () => {
    const codigo =
      "import { test } from '../apoio/tela';\ntest('x', async ({ guarda }) => {\n  guarda['consumir']('violacoes', /x/);\n});\n";
    expect(await regrasAcionadas(codigo, 'tests/seguranca/sem-rastro.spec.ts')).toEqual([
      'no-restricted-syntax',
    ]);
  });
});

// Os blocos de exceção do eslint.config.mjs reescrevem o no-restricted-syntax inteiro: cada
// um precisa manter o piso e as regras dos testes de tela, menos a própria exceção.
describe.each(['tests/tela/guarda.spec.ts', 'tests/seguranca/sem-rastro.spec.ts'])(
  'piso: a exceção de %s mantém o resto',
  (arquivo) => {
    it('recusa uma nova tentativa no configure', async () => {
      const codigo =
        "import { test } from '../apoio/tela';\ntest.describe.configure({ retries: 2 });\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa test.skip', async () => {
      const codigo = "import { test } from '../apoio/tela';\ntest.skip('x', async () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa o import dinâmico', async () => {
      const codigo =
        "const { test } = await import('@playwright/test');\ntest('x', async () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa trocar a guarda num extend', async () => {
      const codigo =
        "import { test as base } from '../apoio/tela';\nexport const test = base.extend({ guarda: async ({ page }, usar) => usar(page) });\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa trocar a guarda num extend com o objeto numa variável', async () => {
      const codigo =
        "import { test as base } from '../apoio/tela';\nconst trocas = { guarda: async ({ page }, usar) => usar(page) };\nexport const test = base.extend(trocas);\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa o test de @playwright/test', async () => {
      const codigo = "import { test } from '@playwright/test';\ntest('x', async () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });
  },
);

// O test de @playwright/test não tem a guarda da tela (tests/apoio/tela.ts).
describe.each(['tests/tela/caso.spec.ts', 'tests/seguranca/caso.spec.ts'])(
  'piso: a guarda da tela em %s',
  (arquivo) => {
    it('recusa o test de @playwright/test', async () => {
      const codigo = "import { test } from '@playwright/test';\ntest('x', async () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    it('recusa o test com outro nome', async () => {
      const codigo =
        "import { test as caso } from '@playwright/test';\ncaso('x', async () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    it('recusa o import padrão de @playwright/test', async () => {
      const codigo = "import test from '@playwright/test';\ntest('x', async () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    it('recusa o test pelo caminho playwright/test', async () => {
      const codigo = "import { test } from 'playwright/test';\ntest('x', async () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    it('recusa o import dinâmico', async () => {
      const codigo =
        "const { test } = await import('@playwright/test');\ntest('x', async () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa o consumir fora dos controles da guarda', async () => {
      const codigo =
        "import { test } from '../apoio/tela';\ntest('x', async ({ guarda }) => {\n  guarda.consumir('violacoes', /x/);\n});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      ['pelo nome', 'guarda: async ({ page }, usar) => usar(page)'],
      ['entre aspas', "'guarda': async ({ page }, usar) => usar(page)"],
    ])('recusa trocar a guarda num extend, %s', async (_forma, propriedade) => {
      const codigo = `import { test as base } from '../apoio/tela';\nexport const test = base.extend({ ${propriedade} });\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      [
        'numa variável',
        'const trocas = { guarda: async ({ page }, usar) => usar(page) };',
        'trocas',
      ],
      ['importado', "import { trocas } from '../apoio/trocas';", 'trocas'],
      [
        'espalhado',
        'const trocas = { guarda: async ({ page }, usar) => usar(page) };',
        '{ ...trocas }',
      ],
      [
        'com a chave calculada',
        "const nome = 'guarda';",
        '{ [nome]: async ({ page }, usar) => usar(page) }',
      ],
    ])('recusa um extend com o objeto %s', async (_forma, antes, argumento) => {
      const codigo = `import { test as base } from '../apoio/tela';\n${antes}\nexport const test = base.extend(${argumento});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('aceita um extend com fixtures novos escritos ali', async () => {
      const codigo =
        "import { test as base } from '../apoio/tela';\nexport const test = base.extend<{ site: string }>({\n  site: async ({ page }, usar) => usar(page.url()),\n});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });

    it.each([
      ['entre colchetes', "guarda['consumir']('violacoes', /x/);"],
      ['num template literal', "guarda[`consumir`]('violacoes', /x/);"],
      ['pelo call', "guarda.consumir.call(guarda, 'violacoes', /x/);"],
      ['desestruturado', 'const { consumir } = guarda;\n  void consumir;'],
    ])('recusa o consumir %s', async (_forma, linha) => {
      const codigo = `import { test } from '../apoio/tela';\ntest('x', async ({ guarda }) => {\n  ${linha}\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa desligar a CSP fora do sem rastro', async () => {
      const codigo = "import { test } from '../apoio/tela';\ntest.use({ bypassCSP: true });\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('aceita os tipos de @playwright/test e o test da guarda', async () => {
      const codigo =
        "import type { Page } from '@playwright/test';\nimport { test } from '../apoio/tela';\nexport type P = Page;\ntest('x', async () => {});\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });
  },
);

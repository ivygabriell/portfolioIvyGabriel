// Prova do piso do CONSTRAINTS.md no ESLint: cada caso roda o ESLint com a
// configuração do próprio projeto sobre um trecho que viola e um trecho limpo.
// O controle positivo é a regra esperada (ruleId) no achado: prova que o teste
// exercitou a regra que diz medir, e não um erro qualquer.
import { beforeAll, describe, expect, it } from 'vitest';
import { regrasAcionadas } from '../apoio/lint';

// O primeiro lint do arquivo monta o programa do TypeScript. Com a máquina carregada, ele já
// passou dos 20 s de um teste (issue #82): roda aqui, com o tempo explícito.
const TEMPO_DO_PRIMEIRO_LINT = 60_000;
beforeAll(async () => {
  await regrasAcionadas('export {};\n', 'src/caso.ts');
}, TEMPO_DO_PRIMEIRO_LINT);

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
      "import { consumir } from '../apoio/consumir';\nimport { test } from '../apoio/tela';\ntest('x', async ({ guarda }) => {\n  consumir(guarda, 'violacoes', /x/);\n});\n";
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

  it('aceita outro contexto em tests/seguranca/redirecionamentos.spec.ts', async () => {
    const codigo =
      "import { test } from '../apoio/tela';\ntest('x', async ({ browser }) => {\n  const outro = await browser.newContext();\n  await outro.close();\n});\n";
    expect(await regrasAcionadas(codigo, 'tests/seguranca/redirecionamentos.spec.ts')).toEqual([]);
  });

  it('recusa outro contexto em tests/tela/guarda.spec.ts', async () => {
    const codigo =
      "import { test } from '../apoio/tela';\ntest('x', async ({ browser }) => {\n  const outro = await browser.newContext();\n  await outro.close();\n});\n";
    expect(await regrasAcionadas(codigo, 'tests/tela/guarda.spec.ts')).toEqual([
      'no-restricted-syntax',
    ]);
  });

  it('recusa o consumir em tests/seguranca/sem-rastro.spec.ts', async () => {
    const codigo =
      "import { consumir } from '../apoio/consumir';\nimport { test } from '../apoio/tela';\ntest('x', async ({ guarda }) => {\n  consumir(guarda, 'violacoes', /x/);\n});\n";
    expect(await regrasAcionadas(codigo, 'tests/seguranca/sem-rastro.spec.ts')).toEqual([
      '@typescript-eslint/no-restricted-imports',
    ]);
  });
});

// Os blocos de exceção do eslint.config.mjs reescrevem o no-restricted-syntax inteiro: cada
// um precisa manter o piso e as regras dos testes de tela, menos a própria exceção.
describe.each([
  'tests/tela/guarda.spec.ts',
  'tests/seguranca/sem-rastro.spec.ts',
  'tests/seguranca/redirecionamentos.spec.ts',
])('piso: a exceção de %s mantém o resto', (arquivo) => {
  it('recusa forjar a marca da guarda', async () => {
    const codigo =
      "import { test } from '../apoio/tela';\ntest('x', async ({ page }, info) => {\n  void [page, info.annotations];\n});\n";
    expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
  });

  it('recusa tirar os ouvintes da guarda', async () => {
    const codigo =
      "import { test } from '../apoio/tela';\ntest('x', async ({ context }) => {\n  context.removeAllListeners('console');\n});\n";
    expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
  });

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

  it('recusa importar o relator', async () => {
    const codigo =
      "import { MARCA_DA_GUARDA } from '../apoio/relator-da-tela';\nimport { test } from '../apoio/tela';\ntest('x', { annotation: MARCA_DA_GUARDA }, async () => {});\n";
    expect(await regrasAcionadas(codigo, arquivo)).toEqual([
      '@typescript-eslint/no-restricted-imports',
    ]);
  });

  it.each([
    ['o test.use entre colchetes', "test['use']({ locale: 'pt-BR' });"],
    [
      'o console.error',
      "test('x', async ({ page }) => {\n  await page.addInitScript(() => {\n    console.error = () => undefined;\n  });\n});",
    ],
    [
      'o aviso da guarda',
      "test('x', async ({ page }) => {\n  await page.evaluate(() => Reflect.deleteProperty(window, '__guardaDaTelaViolacao'));\n});",
    ],
    [
      'o cabeçalho da CSP',
      "test('x', async ({ page }) => {\n  void [page, 'content-security-policy'];\n});",
    ],
  ])('recusa %s', async (_forma, linhas) => {
    const codigo = `import { test } from '../apoio/tela';\n${linhas}\n`;
    expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
  });
});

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

    it.each([
      ['pelo nome', "import { consumir } from '../apoio/consumir';", 'consumir'],
      ['com a extensão', "import { consumir } from '../apoio/consumir.ts';", 'consumir'],
      ['com outro nome', "import { consumir as tirar } from '../apoio/consumir';", 'tirar'],
      ['inteiro', "import * as modulo from '../apoio/consumir';", 'modulo'],
      ['de outra pasta', "import { consumir } from '../../tests/apoio/consumir';", 'consumir'],
      ['na reexportação', "export { consumir } from '../apoio/consumir';", 'test'],
      ['com ./ no caminho', "import { consumir } from '../apoio/./consumir';", 'consumir'],
      ['com .js', "import { consumir } from '../apoio/consumir.js';", 'consumir'],
      ['com .mjs', "import { consumir } from '../apoio/consumir.mjs';", 'consumir'],
      ['com .cjs', "import { consumir } from '../apoio/consumir.cjs';", 'consumir'],
    ])('recusa importar o consumir %s', async (_forma, linha, nome) => {
      const codigo = `${linha}\nimport { test } from '../apoio/tela';\ntest('x', async () => {\n  void ${nome};\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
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

// Nos testes de tela, as saídas da guarda em execução (issue #82): forjar a marca que o
// relator confere, tirar os ouvintes dela, parar o evento da CSP, abrir outro contexto, trocar
// as peças de que ela depende e chamar o extend por outro caminho.
describe.each(['tests/tela/caso.spec.ts', 'tests/seguranca/caso.spec.ts'])(
  'piso: as saídas da guarda em %s',
  (arquivo) => {
    const TELA = "import { test } from '../apoio/tela';";

    it.each([
      ['as anotações do teste', 'void info.annotations;'],
      ['as anotações pelo test.info()', 'void test.info().annotations;'],
      ['as anotações entre colchetes', "void info['annotations'];"],
      ['as anotações num template', 'void info[`annotations`];'],
      ['o nome da marca num texto', "void ['guarda-da-tela', info];"],
      ['o nome da marca num template', 'void [`guarda-da-tela`, info];'],
    ])('recusa forjar a marca da guarda: %s', async (_forma, linha) => {
      const codigo = `${TELA}\ntest('x', async ({ page }, info) => {\n  void [page, info];\n  ${linha}\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      ['removeAllListeners', "context.removeAllListeners('console');"],
      ['removeListener', "context.removeListener('console', () => undefined);"],
      ['off', "context.off('console', () => undefined);"],
      ['off entre colchetes', "context['off']('console', () => undefined);"],
    ])('recusa tirar os ouvintes da guarda: %s', async (_forma, linha) => {
      const codigo = `${TELA}\ntest('x', async ({ context }) => {\n  ${linha}\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each(['stopImmediatePropagation', 'stopPropagation'])(
      'recusa parar o evento da CSP: %s',
      async (metodo) => {
        const codigo = `${TELA}\ntest('x', async ({ page }) => {\n  await page.evaluate(() =>\n    window.addEventListener('securitypolicyviolation', (evento) => evento.${metodo}(), true),\n  );\n});\n`;
        expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
      },
    );

    it.each([
      [
        'browser.newContext',
        'browser',
        'const outro = await browser.newContext();\n  await outro.close();',
      ],
      [
        'browser.newPage',
        'browser',
        'const outra = await browser.newPage();\n  await outra.close();',
      ],
      [
        'context.browser().newPage',
        'context',
        'const outra = await context.browser()?.newPage();\n  await outra?.close();',
      ],
      [
        'newContext desestruturado',
        'browser',
        'const { newContext } = browser;\n  void newContext;',
      ],
      // O fixture playwright, que a rodada final também recusa, ficaria com dois achados.
      [
        'browserType().launch',
        'browser',
        'const outro = await browser.browserType().launch();\n  await outro.close();',
      ],
      [
        'browserType().launchPersistentContext',
        'browser',
        "const outro = await browser.browserType().launchPersistentContext('');\n  await outro.close();",
      ],
    ])('recusa outro contexto, fora da guarda: %s', async (_forma, fixture, linha) => {
      const codigo = `${TELA}\ntest('x', async ({ ${fixture} }) => {\n  ${linha}\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('aceita outra página no contexto da guarda', async () => {
      const codigo = `${TELA}\ntest('x', async ({ context }) => {\n  const outra = await context.newPage();\n  await outra.close();\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });

    it.each([
      ['a guarda no test.use', 'test.use({ guarda: async ({ page }, usar) => usar(page) });'],
      [
        'a guarda entre aspas no test.use',
        "test.use({ 'guarda': async ({ page }, usar) => usar(page) });",
      ],
      ['a página no test.use', 'test.use({ page: async ({ page }, usar) => usar(page) });'],
      ['as opções do contexto no test.use', 'test.use({ contextOptions: { offline: true } });'],
      [
        'o contexto num extend',
        'export const t = test.extend({ context: async ({ context }, usar) => usar(context) });',
      ],
      [
        'o navegador num extend',
        'export const t = test.extend({ browser: async ({ browser }, usar) => usar(browser) });',
      ],
      [
        'as opções do test.use numa variável',
        'const opcoes = { guarda: async ({ page }, usar) => usar(page) };\ntest.use(opcoes);',
      ],
      [
        'as opções do test.use espalhadas',
        "const opcoes = { locale: 'pt-BR' };\ntest.use({ ...opcoes });",
      ],
    ])('recusa trocar as peças da guarda: %s', async (_forma, linha) => {
      const codigo = `${TELA}\n${linha}\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('aceita o test.use com opções escritas ali', async () => {
      const codigo = `${TELA}\ntest.use({ reducedMotion: 'reduce' });\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });

    const FIXTURE = '{ site: async ({ page }, usar) => usar(page.url()) }';
    it.each([
      ['entre colchetes', `base['extend'](${FIXTURE})`],
      ['num template', `base[\`extend\`](${FIXTURE})`],
      ['pelo call', `base.extend.call(base, ${FIXTURE})`],
      ['pelo apply', `base.extend.apply(base, [${FIXTURE}])`],
      ['pelo bind', `base.extend.bind(base)(${FIXTURE})`],
      ['pelo Reflect.apply', `Reflect.apply(base.extend, base, [${FIXTURE}])`],
    ])('recusa o extend chamado %s', async (_forma, chamada) => {
      const codigo = `import { test as base } from '../apoio/tela';\nexport const test = ${chamada};\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      ['desestruturado', `const { extend } = base;\nexport const test = extend(${FIXTURE});`],
      ['numa variável', `const estender = base.extend;\nexport const test = estender(${FIXTURE});`],
    ])('recusa o extend %s', async (_forma, linhas) => {
      const codigo = `import { test as base } from '../apoio/tela';\n${linhas}\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('aceita o expect.extend com as regras numa variável', async () => {
      const codigo = `import { expect } from '../apoio/tela';\nconst regras = {\n  serPar(n: number) {\n    return { pass: n % 2 === 0, message: () => 'par' };\n  },\n};\nexpect.extend(regras);\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });
  },
);

// Nos testes de tela, o ciclo 2 das revisões do PR #91: o import do relator (que traz a
// marca), o test.use por outro caminho, o console.error, o aviso e o cabeçalho da CSP.
describe.each(['tests/tela/caso.spec.ts', 'tests/seguranca/caso.spec.ts'])(
  'piso: o ciclo 2 da guarda em %s',
  (arquivo) => {
    const TELA = "import { test } from '../apoio/tela';";

    it.each([
      ['pelo nome', "import { MARCA_DA_GUARDA } from '../apoio/relator-da-tela';"],
      ['com .js', "import { MARCA_DA_GUARDA } from '../apoio/relator-da-tela.js';"],
      ['com ./ no caminho', "import { MARCA_DA_GUARDA } from '../apoio/./relator-da-tela';"],
    ])('recusa importar o relator %s', async (_forma, linha) => {
      const codigo = `${linha}\n${TELA}\ntest('x', { annotation: MARCA_DA_GUARDA }, async () => {});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    const OPCOES = "{ locale: 'pt-BR' }";
    it.each([
      ['entre colchetes', `test['use'](${OPCOES});`],
      ['num template', `test[\`use\`](${OPCOES});`],
      ['pelo call', `test.use.call(test, ${OPCOES});`],
      ['pelo apply', `test.use.apply(test, [${OPCOES}]);`],
      ['pelo bind', `test.use.bind(test)(${OPCOES});`],
      ['desestruturado', `const { use: usar } = test;\nusar(${OPCOES});`],
      ['numa variável', `const usar = test.use;\nusar(${OPCOES});`],
    ])('recusa o test.use chamado %s', async (_forma, linhas) => {
      const codigo = `${TELA}\n${linhas}\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      ['pelo nome', 'console.error = () => undefined;'],
      ['entre colchetes', "console['error'] = () => undefined;"],
      ['pelo window', 'window.console.error = () => undefined;'],
    ])('recusa trocar o console.error %s', async (_forma, linha) => {
      const codigo = `${TELA}\ntest('x', async ({ page }) => {\n  await page.addInitScript(() => {\n    ${linha}\n  });\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('aceita chamar o console.error na página', async () => {
      const codigo = `${TELA}\ntest('x', async ({ page }) => {\n  await page.evaluate(() => console.error('erro'));\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });

    it.each([
      ['num texto', "Reflect.deleteProperty(window, '__guardaDaTelaViolacao');"],
      ['num template', 'Reflect.set(window, `__guardaDaTelaViolacao`, () => undefined);'],
      [
        'pelo nome',
        'Reflect.set(window as unknown as { __guardaDaTelaViolacao: unknown }, "x", 1);',
      ],
    ])('recusa mexer no aviso da guarda %s', async (_forma, linha) => {
      const codigo = `${TELA}\ntest('x', async ({ page }) => {\n  await page.evaluate(() => {\n    ${linha}\n  });\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      ['num texto', "const cabecalho = 'content-security-policy';"],
      ['com maiúsculas', "const cabecalho = 'Content-Security-Policy';"],
      ['num template', 'const cabecalho = `content-security-policy`;'],
    ])('recusa o cabeçalho da CSP %s', async (_forma, linha) => {
      const codigo = `${TELA}\ntest('x', async ({ page }) => {\n  ${linha}\n  await page.route('**', async (rota) => {\n    const resposta = await rota.fetch();\n    const headers = { ...resposta.headers() };\n    Reflect.deleteProperty(headers, cabecalho);\n    await rota.fulfill({ response: resposta, headers });\n  });\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });
  },
);

// Rodada final das revisões do PR #91 (issue #82): um apoio fora de tests/apoio/ não passa
// pelo lint da guarda. Cada caso que viola dava [] no 60021ae.
describe.each(['tests/tela/caso.spec.ts', 'tests/seguranca/caso.spec.ts'])(
  'piso: a rodada final da guarda em %s',
  (arquivo) => {
    const TELA = "import { test } from '../apoio/tela';";

    it.each([
      ['de tests/fixtures/', "import { semCsp } from '../fixtures/sem-csp';"],
      ['de tests/metas/', "import { semCsp } from '../metas/sem-csp';"],
      ['de fora de tests/', "import { semCsp } from '../../src/sem-csp';"],
      ['da mesma pasta', "import { semCsp } from './sem-csp';"],
      ['passando por tests/apoio/', "import { semCsp } from '../apoio/../fixtures/sem-csp';"],
      ['por um caminho absoluto', "import { semCsp } from '/tmp/sem-csp';"],
      ['por um file://', "import { semCsp } from 'file:///tmp/sem-csp.ts';"],
    ])('recusa um import relativo %s', async (_forma, linha) => {
      const codigo = `${linha}\n${TELA}\nsemCsp(test);\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    it('recusa reexportar de tests/fixtures/', async () => {
      const codigo = "export { semCsp } from '../fixtures/sem-csp';\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    it('aceita o import de tests/apoio/', async () => {
      const codigo = `import { enderecoDe } from '../apoio/servidores-da-tela';\n${TELA}\ntest('x', async ({ page }) => {\n  await page.goto(enderecoDe('previa'));\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });

    it.each([
      ['desestruturado', "test('x', async ({ playwright }) => {\n  void playwright;\n});"],
      [
        'pelo objeto dos fixtures',
        "test('x', async (fixtures) => {\n  void fixtures.playwright;\n});",
      ],
    ])('recusa o fixture playwright %s', async (_forma, linhas) => {
      const codigo = `${TELA}\n${linhas}\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      ['pelo connect', "await browser.browserType().connect('ws://x');"],
      ['pelo connectOverCDP', "await browser.browserType().connectOverCDP('http://x');"],
    ])('recusa outro navegador %s', async (_forma, linha) => {
      const codigo = `${TELA}\ntest('x', async ({ browser }) => {\n  ${linha}\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa o newCDPSession', async () => {
      const codigo = `${TELA}\ntest('x', async ({ context, page }) => {\n  await context.newCDPSession(page);\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      [
        'o console.error pelo defineProperty',
        "Object.defineProperty(console, 'error', { value: () => undefined });",
      ],
      [
        'o console.error pelo Reflect',
        "Reflect.defineProperty(console, 'error', { value: () => undefined });",
      ],
      [
        'o console pelo defineProperties',
        'Object.defineProperties(console, { error: { value: () => undefined } });',
      ],
      [
        'o console.error pelo window',
        "Object.defineProperty(window.console, 'error', { value: () => undefined });",
      ],
      [
        'o window.console pelo defineProperty',
        "Object.defineProperty(window, 'console', { value: {} });",
      ],
      ['o window.console', 'window.console = { ...console, error: () => undefined };'],
      ['o window.console entre colchetes', "window['console'] = { ...console };"],
      ['o console.assert', 'console.assert = () => undefined;'],
    ])('recusa trocar %s', async (_forma, linha) => {
      const codigo = `${TELA}\ntest('x', async ({ page }) => {\n  await page.addInitScript(() => {\n    ${linha}\n  });\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('aceita ler o console na página', async () => {
      const codigo = `${TELA}\ntest('x', async ({ page }) => {\n  await page.evaluate(() => console.assert(Object.isFrozen(window.console)));\n});\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });
  },
);

describe('piso: a rodada final da guarda em tests/apoio/', () => {
  const arquivo = 'tests/apoio/caso.ts';

  it.each([
    ['de tests/fixtures/', "export { semCsp } from '../fixtures/sem-csp';"],
    ['de tests/metas/', "export { semCsp } from '../metas/sem-csp';"],
    ['de fora de tests/', "export { semCsp } from '../../src/sem-csp';"],
    ['de uma subpasta que sai', "export { semCsp } from './pasta/../../fixtures/sem-csp';"],
  ])('recusa um import relativo %s', async (_forma, linha) => {
    expect(await regrasAcionadas(`${linha}\n`, arquivo)).toEqual([
      '@typescript-eslint/no-restricted-imports',
    ]);
  });

  it.each([
    ['./', "export { enderecoDe } from './servidores-da-tela';"],
    ['../apoio/', "export { enderecoDe } from '../apoio/servidores-da-tela';"],
  ])('aceita o import da própria pasta por %s', async (_forma, linha) => {
    expect(await regrasAcionadas(`${linha}\n`, arquivo)).toEqual([]);
  });
});

describe.each(['tests/apoio/caso.ts', 'tests/seguranca/caso.ts'])(
  'piso: a rodada final da guarda nos apoios, em %s',
  (arquivo) => {
    it.each([
      [
        'o fixture playwright',
        'export async function abrir({ playwright }: { playwright: unknown }) {\n  return playwright;\n}',
      ],
      [
        'o newCDPSession',
        "import type { BrowserContext, Page } from '@playwright/test';\nexport const sessao = (contexto: BrowserContext, pagina: Page) => contexto.newCDPSession(pagina);",
      ],
      [
        'trocar o console.error',
        "export const calar = () => Object.defineProperty(console, 'error', { value: () => undefined });",
      ],
    ])('recusa %s', async (_forma, codigo) => {
      expect(await regrasAcionadas(`${codigo}\n`, arquivo)).toEqual(['no-restricted-syntax']);
    });
  },
);

// Os apoios dos testes (tests/apoio/) e os arquivos de tests/seguranca/ que não são spec: um
// spec que os importa poderia receber deles o test do Playwright sem a guarda (issue #82).
describe.each(['tests/apoio/caso.ts', 'tests/seguranca/caso.ts'])(
  'piso: o test da guarda nos apoios, em %s',
  (arquivo) => {
    it.each([
      ['de node:module', "import { createRequire } from 'node:module';"],
      ['de module', "import { createRequire } from 'module';"],
    ])('recusa o createRequire %s', async (_forma, linha) => {
      const codigo = `${linha}\nexport const exigir = createRequire(import.meta.url);\n`;
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    it.each([
      ['module.require', "export const pw: unknown = module.require('@playwright/test');"],
      ['process.getBuiltinModule', "export const m = process.getBuiltinModule('node:module');"],
    ])('recusa %s', async (_forma, codigo) => {
      expect(await regrasAcionadas(`${codigo}\n`, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      ['pelo nome', "export { test } from '@playwright/test';"],
      ['com outro nome', "export { test as caso } from '@playwright/test';"],
      ['inteira', "export * from '@playwright/test';"],
      ['depois do import', "import { test } from '@playwright/test';\nexport { test };"],
      [
        'pelo módulo inteiro',
        "import * as pw from '@playwright/test';\nexport const test = pw.test;",
      ],
      [
        'com um extend',
        "import { test as base } from '@playwright/test';\nexport const test = base.extend({ site: async ({ page }, usar) => usar(page.url()) });",
      ],
    ])('recusa reexportar o test do Playwright %s', async (_forma, codigo) => {
      expect(await regrasAcionadas(`${codigo}\n`, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    it('recusa o import dinâmico', async () => {
      const codigo = "export const pw = await import('@playwright/test');\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa trocar a guarda num extend do test dela', async () => {
      const codigo =
        "import { test as base } from '../apoio/tela';\nexport const test = base.extend({ guarda: async ({ page }, usar) => usar(page) });\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('recusa o extend do test dela chamado entre colchetes', async () => {
      const codigo =
        "import { test as base } from '../apoio/tela';\nexport const test = base['extend']({ site: async ({ page }, usar) => usar(page.url()) });\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it.each([
      ['de outra pasta', "export { consumir } from '../apoio/consumir';"],
      ['da mesma pasta', "export { consumir } from './consumir';"],
      ['com .js', "export { consumir } from '../apoio/consumir.js';"],
      ['inteiro', "export * from '../apoio/consumir';"],
    ])('recusa reexportar o consumir %s', async (_forma, codigo) => {
      expect(await regrasAcionadas(`${codigo}\n`, arquivo)).toEqual([
        '@typescript-eslint/no-restricted-imports',
      ]);
    });

    // O apoio roda dentro do teste que o chama: o que tira o teste da guarda vale ali também.
    it.each([
      [
        'abrir outro contexto',
        "import type { Browser } from '@playwright/test';\nexport const abrir = (navegador: Browser) => navegador.newContext();",
      ],
      ['desligar a CSP', 'export const opcoes = { bypassCSP: true };'],
      [
        'tirar os ouvintes da guarda',
        "import type { BrowserContext } from '@playwright/test';\nexport const calar = (contexto: BrowserContext) => contexto.removeAllListeners('console');",
      ],
      [
        'parar o evento da CSP',
        'export const parar = (evento: Event) => evento.stopImmediatePropagation();',
      ],
    ])('recusa %s', async (_forma, codigo) => {
      expect(await regrasAcionadas(`${codigo}\n`, arquivo)).toEqual(['no-restricted-syntax']);
    });

    it('aceita o expect e os tipos de @playwright/test', async () => {
      const codigo =
        "import { expect, type Page } from '@playwright/test';\nexport async function semTitulo(pagina: Page): Promise<void> {\n  await expect(pagina).toHaveTitle('');\n}\n";
      expect(await regrasAcionadas(codigo, arquivo)).toEqual([]);
    });
  },
);

// tests/apoio/tela.ts é o único lugar do test do Playwright e da guarda no extend.
describe('piso: a exceção de tests/apoio/tela.ts', () => {
  it('aceita o test do Playwright e a guarda no extend', async () => {
    const codigo =
      "import { test as base } from '@playwright/test';\nimport { consumir } from './consumir';\nexport const test = base.extend<{ guarda: string }>({\n  guarda: [async ({ page }, usar) => usar(page.url()), { auto: true }],\n});\nexport { consumir };\n";
    expect(await regrasAcionadas(codigo, 'tests/apoio/tela.ts')).toEqual([]);
  });

  it('recusa o createRequire', async () => {
    const codigo =
      "import { createRequire } from 'node:module';\nexport const exigir = createRequire(import.meta.url);\n";
    expect(await regrasAcionadas(codigo, 'tests/apoio/tela.ts')).toEqual([
      '@typescript-eslint/no-restricted-imports',
    ]);
  });

  it('recusa o import dinâmico', async () => {
    const codigo = "export const pw = await import('@playwright/test');\n";
    expect(await regrasAcionadas(codigo, 'tests/apoio/tela.ts')).toEqual(['no-restricted-syntax']);
  });
});

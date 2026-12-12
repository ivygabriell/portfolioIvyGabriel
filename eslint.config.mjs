// ESLint do código do site, com o piso e a linha "Texto como texto" do CONSTRAINTS.md.
// Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
// Referências: https://eslint.org/docs/latest/use/configure/configuration-files
// https://typescript-eslint.io/getting-started/ e https://ota-meshi.github.io/eslint-plugin-astro/
import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import astro from 'eslint-plugin-astro';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// APIs que interpretam texto como HTML (R-06: o texto do cliente aparece sempre literal).
const NOMES_QUE_INTERPRETAM_HTML = [
  'innerHTML',
  'outerHTML',
  'insertAdjacentHTML',
  'parseFromString',
  'parseHTMLUnsafe',
  'createContextualFragment',
  'setHTMLUnsafe',
  'srcdoc',
];
const PADRAO_NOMES = `/^(${NOMES_QUE_INTERPRETAM_HTML.join('|')})$/`;
const MOTIVO_HTML = 'Texto como texto (CONSTRAINTS.md): use textContent e elementos criados.';

// Formas de pular ou isolar um teste (Vitest e Playwright).
const PADRAO_PULAR = '/^(skip|only|todo|skipIf|runIf|fails|fail|fixme)$/';
const PADRAO_FUNCOES_DE_TESTE = '/^(test|it|describe|suite|bench)$/';
const MOTIVO_PULAR = 'Piso do CONSTRAINTS.md: nenhum teste pulado ou isolado.';

const proibidosDoSite = [
  ...NOMES_QUE_INTERPRETAM_HTML.map((property) => ({ property, message: MOTIVO_HTML })),
  { object: 'document', property: 'write', message: MOTIVO_HTML },
  { object: 'document', property: 'writeln', message: MOTIVO_HTML },
];

const sintaxeProibida = [
  {
    selector: `MemberExpression[computed=true] > Literal.property[value=${PADRAO_NOMES}]`,
    message: MOTIVO_HTML,
  },
  { selector: `Property > Identifier.key[name=${PADRAO_NOMES}]`, message: MOTIVO_HTML },
  { selector: `Property > Literal.key[value=${PADRAO_NOMES}]`, message: MOTIVO_HTML },
  {
    selector:
      "MemberExpression[property.name=/^(write|writeln)$/][object.property.name='document']",
    message: MOTIVO_HTML,
  },
  {
    selector: "CallExpression[callee.property.name='setAttribute'][arguments.0.value=/^srcdoc$/i]",
    message: MOTIVO_HTML,
  },
  {
    selector: 'CatchClause[body.body.length=0]',
    message: 'Piso do CONSTRAINTS.md: nenhum catch vazio; trate ou propague o erro.',
  },
  // Com ou sem new, com a mensagem em string ou em template literal.
  {
    selector: 'ThrowStatement Literal[value=/not implemented/i]',
    message: 'Piso do CONSTRAINTS.md: nenhum esboço no lugar da implementação.',
  },
  {
    selector: 'ThrowStatement TemplateElement[value.raw=/not implemented/i]',
    message: 'Piso do CONSTRAINTS.md: nenhum esboço no lugar da implementação.',
  },
  {
    selector: `MemberExpression[object.name=${PADRAO_FUNCOES_DE_TESTE}][property.name=${PADRAO_PULAR}]`,
    message: MOTIVO_PULAR,
  },
  {
    selector: `MemberExpression[object.object.name=${PADRAO_FUNCOES_DE_TESTE}][property.name=${PADRAO_PULAR}]`,
    message: MOTIVO_PULAR,
  },
];

export default defineConfig(
  // O lint fica restrito ao código do site: processo/ fica de fora (CONSTRAINTS.md, piso).
  globalIgnores(['dist/', '.astro/', 'coverage/', '.ferramentas/', 'processo/']),
  {
    linterOptions: {
      // Nenhum comentário desliga uma regra; o comentário vira aviso, e o lint roda com --max-warnings 0.
      noInlineConfig: true,
      reportUnusedDisableDirectives: 'error',
      reportUnusedInlineConfigs: 'error',
    },
  },
  js.configs.recommended,
  tseslint.configs.strict,
  astro.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-check': false,
          // A diretiva expect-error só passa com dois-pontos, o motivo e o número da issue (ex.: ": motivo, issue #12").
          'ts-expect-error': { descriptionFormat: '^: .+#\\d+' },
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-empty': ['error', { allowEmptyCatch: false }],
      'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'xxx'], location: 'start' }],
      'no-restricted-properties': ['error', ...proibidosDoSite],
      'no-restricted-syntax': ['error', ...sintaxeProibida],
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'astro/no-set-html-directive': 'error',
    },
  },
  {
    files: ['scripts/**/*.mjs', '*.config.*', 'tests/**'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['tests/**'],
    plugins: { vitest },
    rules: {
      ...vitest.configs.recommended.rules,
      'vitest/no-disabled-tests': 'error',
      'vitest/no-focused-tests': 'error',
      // O Vitest aceita a mensagem de falha como segundo argumento do expect.
      'vitest/valid-expect': ['error', { maxArgs: 2 }],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'vitest',
              importNames: ['xit', 'xtest', 'xdescribe', 'fit', 'fdescribe'],
              message: MOTIVO_PULAR,
            },
          ],
        },
      ],
    },
  },
);

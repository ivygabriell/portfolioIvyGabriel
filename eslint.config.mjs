// ESLint do código do site, com o piso e a linha "Texto como texto" do CONSTRAINTS.md.
// Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
// Referências: https://eslint.org/docs/latest/use/configure/configuration-files
// https://typescript-eslint.io/getting-started/
// https://typescript-eslint.io/getting-started/typed-linting
// https://react.dev/reference/eslint-plugin-react-hooks
// https://github.com/jsx-eslint/eslint-plugin-jsx-a11y#usage---flat-config-eslintconfigjs
import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// APIs que interpretam texto como HTML: o conteúdo aparece sempre literal.
const NOMES_QUE_INTERPRETAM_HTML = [
  'innerHTML',
  'outerHTML',
  'insertAdjacentHTML',
  'parseFromString',
  'parseHTMLUnsafe',
  'createContextualFragment',
  'setHTMLUnsafe',
  'srcdoc',
  'srcDoc',
  'dangerouslySetInnerHTML',
];
const PADRAO_NOMES = `/^(${NOMES_QUE_INTERPRETAM_HTML.join('|')})$/`;
const MOTIVO_HTML =
  'Texto como texto (CONSTRAINTS.md): mostre o conteúdo como texto, com JSX ou textContent.';

// Formas de pular ou isolar um teste (Vitest e Playwright).
const PADRAO_PULAR = '/^(skip|only|todo|skipIf|runIf)$/';
const PADRAO_MARCAR_FALHA = '/^(fails|fail|fixme)$/';
const PADRAO_FUNCOES_DE_TESTE = '/^(test|it|describe|suite|bench)$/';
const MOTIVO_PULAR = 'Piso do CONSTRAINTS.md: nenhum teste pulado ou isolado.';
const MOTIVO_CATCH = 'Piso do CONSTRAINTS.md: nenhum catch vazio; trate ou propague o erro.';

// Segurança: propriedades espalhadas ou montadas fora do JSX podem trazer
// dangerouslySetInnerHTML ou srcDoc sem o nome aparecer no código, e aí as regras
// acima não veem. No código do site, cada propriedade é escrita pelo nome.
const PADRAO_CRIAR_ELEMENTO = '/^(createElement|cloneElement)$/';
const MOTIVO_PROPRIEDADES =
  'Texto como texto (CONSTRAINTS.md): use JSX e escreva cada propriedade pelo nome; um objeto de propriedades pode trazer HTML sem o lint ver.';

const sintaxeProibidaNoSite = [
  { selector: 'JSXSpreadAttribute', message: MOTIVO_PROPRIEDADES },
  {
    selector: `ImportDeclaration[source.value='react'] > ImportSpecifier[imported.name=${PADRAO_CRIAR_ELEMENTO}]`,
    message: MOTIVO_PROPRIEDADES,
  },
  {
    selector: 'ImportDeclaration[source.value=/jsx-(dev-)?runtime$/]',
    message: MOTIVO_PROPRIEDADES,
  },
  // O document.createElement não recebe propriedades nem HTML.
  {
    selector: `MemberExpression[property.name=${PADRAO_CRIAR_ELEMENTO}]:not([object.name='document'], [object.property.name=/^(document|ownerDocument)$/])`,
    message: MOTIVO_PROPRIEDADES,
  },
  {
    selector: `ObjectPattern > Property > Identifier.key[name=${PADRAO_CRIAR_ELEMENTO}]`,
    message: MOTIVO_PROPRIEDADES,
  },
];

// Os testes das seções ficam em src/, ao lado do componente; os outros, em tests/.
const TESTES_EM_SRC = 'src/**/*.test.{ts,tsx}';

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
  {
    selector: `MemberExpression[computed=true] > TemplateLiteral.property > TemplateElement[value.raw=${PADRAO_NOMES}]`,
    message: MOTIVO_HTML,
  },
  { selector: `JSXAttribute > JSXIdentifier.name[name=${PADRAO_NOMES}]`, message: MOTIVO_HTML },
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
    message: MOTIVO_CATCH,
  },
  // O mesmo numa promessa: p.catch(() => {}) e p.then(f, () => {}).
  {
    selector:
      "CallExpression[callee.property.name='catch'][arguments.0.body.type='BlockStatement'][arguments.0.body.body.length=0]",
    message: MOTIVO_CATCH,
  },
  {
    selector:
      "CallExpression[callee.property.name='then'][arguments.1.body.type='BlockStatement'][arguments.1.body.body.length=0]",
    message: MOTIVO_CATCH,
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
  // Um teste marcado para falhar passa quando o código está errado, e o relatório o
  // mostra como aprovado: o scripts/testes-pulados.mjs não o vê. Por isso o nome é
  // proibido em qualquer objeto, o que cobre os apelidos de it e test.
  {
    selector: `MemberExpression[property.name=${PADRAO_MARCAR_FALHA}]:not([object.name=/^(expect|assert)$/])`,
    message: MOTIVO_PULAR,
  },
  { selector: "MemberExpression > Literal.property[value='fails']", message: MOTIVO_PULAR },
  { selector: "Property > Identifier.key[name='fails']", message: MOTIVO_PULAR },
  { selector: "Property > Literal.key[value='fails']", message: MOTIVO_PULAR },
  // Uma nova tentativa pedida no arquivo (test.describe.configure) faz o teste instável
  // passar; o playwright.config.ts fica com retries: 0 e failOnFlakyTests.
  {
    selector:
      "CallExpression[callee.property.name='configure'] Property:matches([key.name='retries'], [key.value='retries'])",
    message: 'Piso do CONSTRAINTS.md: nenhum teste ganha outra chance (retries: 0).',
  },
];

// Os testes de tela usam o test da guarda (tests/apoio/tela.ts), que falha com violação da
// CSP e erro no console; o de @playwright/test não tem a guarda.
const TESTES_DE_TELA = ['tests/tela/**', 'tests/seguranca/**/*.spec.ts'];
const CONTROLES_DA_GUARDA = 'tests/tela/guarda.spec.ts';
const CONTROLES_DO_SEM_RASTRO = 'tests/seguranca/sem-rastro.spec.ts';
const MOTIVO_GUARDA =
  'Use o test de tests/apoio/tela.ts, que tem a guarda da tela (CONSTRAINTS.md).';
const SEM_O_TEST_DO_PLAYWRIGHT = ['@playwright/test', 'playwright/test'].map((name) => ({
  name,
  importNames: ['test', 'default'],
  allowTypeImports: true,
  message: MOTIVO_GUARDA,
}));
// Nos testes de tela, a guarda não se troca nem se contorna; cada exceção tem um arquivo.
const SEM_IMPORT_DINAMICO = { selector: 'ImportExpression', message: MOTIVO_GUARDA };
const SEM_TROCAR_A_GUARDA = {
  selector:
    "CallExpression[callee.property.name='extend'] Property:matches([key.name='guarda'], [key.value='guarda'])",
  message: 'A guarda da tela não se troca num extend (CONSTRAINTS.md).',
};
// O objeto do extend é escrito ali, chave por chave, para a regra acima ver cada uma: numa
// variável, importado, espalhado ou com a chave calculada, ele poderia trazer a guarda.
const EXTEND = "CallExpression[callee.property.name='extend']";
const SO_EXTEND_ESCRITO_ALI = {
  selector: `${EXTEND}:not([arguments.0.type='ObjectExpression']), ${EXTEND} > ObjectExpression.arguments > :matches(SpreadElement, Property[computed=true])`,
  message:
    'Escreva o objeto do extend ali mesmo, chave por chave: assim a guarda da tela não se troca (CONSTRAINTS.md).',
};
// O consumir por qualquer caminho: chamado, entre colchetes, com call ou bind, ou desestruturado.
const SEM_CONSUMIR = {
  selector:
    "MemberExpression:matches([property.name='consumir'], [property.value='consumir']), MemberExpression > TemplateLiteral.property > TemplateElement[value.raw='consumir'], ObjectPattern > Property:matches([key.name='consumir'], [key.value='consumir'])",
  message: `O consumir() da guarda é só dos controles dela, em ${CONTROLES_DA_GUARDA}.`,
};
const SEM_DESLIGAR_A_CSP = {
  selector: "Identifier[name='bypassCSP'], Literal[value='bypassCSP']",
  message: `A CSP só se desliga nos controles de ${CONTROLES_DO_SEM_RASTRO}.`,
};
const sintaxeDosTestesDeTela = [SEM_IMPORT_DINAMICO, SEM_TROCAR_A_GUARDA, SO_EXTEND_ESCRITO_ALI];

export default defineConfig(
  // O lint fica restrito ao código do site: processo/ fica de fora (CONSTRAINTS.md, piso).
  globalIgnores([
    'dist/',
    'dist-ssr/',
    'coverage/',
    'test-results/',
    'playwright-report/',
    '.lighthouseci/',
    '.wrangler/',
    '.ferramentas/',
    'processo/',
  ]),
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
  reactHooks.configs.flat.recommended,
  { files: ['**/*.{jsx,tsx}'], ...jsxA11y.flatConfigs.recommended },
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
    },
  },
  {
    files: ['scripts/**/*.mjs', '*.config.*', 'tests/**'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // O eval implícito com o texto numa variável só aparece com os tipos. A regra do
    // ESLint, sem tipos, continua ligada: cobre também o que o tsconfig não inclui.
    files: ['{src,conteudo,scripts,tests}/**', 'vite.config.ts'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: { '@typescript-eslint/no-implied-eval': 'error' },
  },
  {
    files: ['src/**'],
    ignores: [TESTES_EM_SRC],
    rules: { 'no-restricted-syntax': ['error', ...sintaxeProibida, ...sintaxeProibidaNoSite] },
  },
  {
    files: ['tests/**', TESTES_EM_SRC],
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
  {
    files: TESTES_DE_TELA,
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { paths: SEM_O_TEST_DO_PLAYWRIGHT }],
      'no-restricted-syntax': [
        'error',
        ...sintaxeProibida,
        ...sintaxeDosTestesDeTela,
        SEM_CONSUMIR,
        SEM_DESLIGAR_A_CSP,
      ],
    },
  },
  {
    files: [CONTROLES_DA_GUARDA],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...sintaxeProibida,
        ...sintaxeDosTestesDeTela,
        SEM_DESLIGAR_A_CSP,
      ],
    },
  },
  {
    files: [CONTROLES_DO_SEM_RASTRO],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...sintaxeProibida,
        ...sintaxeDosTestesDeTela,
        SEM_CONSUMIR,
      ],
    },
  },
);

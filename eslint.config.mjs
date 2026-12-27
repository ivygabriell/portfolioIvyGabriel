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
// CSP e erro no console; o de @playwright/test não tem a guarda. A guarda é trava contra
// engano: estas regras fecham o que um teste escrito com pressa, ou para ficar verde, faria.
const TESTES_DE_TELA = ['tests/tela/**', 'tests/seguranca/**/*.spec.ts'];
// Os arquivos que um teste de tela importa: um deles poderia entregar o test sem a guarda.
const PASTA_DOS_APOIOS = 'tests/apoio/**';
const APOIOS_DOS_TESTES = [PASTA_DOS_APOIOS, 'tests/seguranca/**/*.{ts,tsx}'];
const GUARDA = 'tests/apoio/tela.ts';
const CONTROLES_DA_GUARDA = 'tests/tela/guarda.spec.ts';
const CONTROLES_DO_SEM_RASTRO = 'tests/seguranca/sem-rastro.spec.ts';
const CONTROLES_DOS_REDIRECIONAMENTOS = 'tests/seguranca/redirecionamentos.spec.ts';
const MOTIVO_GUARDA = `Use o test de ${GUARDA}, que tem a guarda da tela (CONSTRAINTS.md).`;

// Um nome de propriedade pelo nome, entre aspas ou num template sem expressões.
const propriedade = (padrao) =>
  `MemberExpression:matches([property.name=${padrao}], [property.value=${padrao}], [property.quasis.0.value.raw=${padrao}])`;

// Imports.
const SEM_O_TEST_DO_PLAYWRIGHT = ['@playwright/test', 'playwright/test'].map((name) => ({
  name,
  importNames: ['test', 'default'],
  allowTypeImports: true,
  message: MOTIVO_GUARDA,
}));
// O createRequire carrega um módulo sem o import que as regras acima veem.
const SEM_O_MODULE = ['node:module', 'module'].map((name) => ({ name, message: MOTIVO_GUARDA }));
// O consumir da guarda é uma função de tests/apoio/consumir.ts, e só os controles dela a
// importam. O import de tipos não alcança as listas da guarda. Vale por qualquer caminho e
// extensão, e na reexportação (export from) de um apoio.
const SEM_IMPORTAR_O_CONSUMIR = {
  regex: '(^|/)consumir(\\.[cm]?[jt]sx?)?$',
  allowTypeImports: true,
  message: `O consumir da guarda é só dos controles dela, em ${CONTROLES_DA_GUARDA}.`,
};
// A marca da guarda vem do relator; um teste de tela que a importe pode escrevê-la.
const SEM_IMPORTAR_O_RELATOR = {
  regex: '(^|/)relator-da-tela(\\.[cm]?[jt]sx?)?$',
  allowTypeImports: true,
  message:
    'A marca da guarda é só dela: o relator da tela confere que o fim do fixture a anotou (CONSTRAINTS.md).',
};

// Um teste de tela importa só de tests/apoio/, e um apoio, só da própria pasta: um apoio em
// outra pasta (tests/fixtures/, tests/metas/, src/) não passa por estas regras. Vale para todo
// caminho relativo, absoluto ou file://, menos o nome de um arquivo da pasta, com ou sem a
// extensão. Um ./ no meio continua na pasta; um ../ no meio sai dela. Os testes de tela ficam
// um nível abaixo de tests/: ../apoio/ e ../../tests/apoio/ são a mesma pasta.
const ARQUIVO_DA_PASTA = '(\\./)*[\\w-]+(\\.[cm]?[jt]sx?)?$';
const PASTA_DOS_APOIOS_DE_UM_NIVEL = '(\\.\\./|\\.\\./\\.\\./tests/)apoio/';
const SO_IMPORTAR_DE_TESTS_APOIO = {
  regex: `^(?!${PASTA_DOS_APOIOS_DE_UM_NIVEL}${ARQUIVO_DA_PASTA})(\\.|/|file:)`,
  message: 'Um teste de tela importa só de tests/apoio/, onde o lint da guarda da tela vale.',
};
const SO_IMPORTAR_DA_PROPRIA_PASTA = {
  regex: `^(?!(\\./|${PASTA_DOS_APOIOS_DE_UM_NIVEL})${ARQUIVO_DA_PASTA})(\\.|/|file:)`,
  message: 'Um apoio importa só de tests/apoio/, onde o lint da guarda da tela vale.',
};

// Sintaxe dos testes de tela e dos apoios.
const SEM_IMPORT_DINAMICO = { selector: 'ImportExpression', message: MOTIVO_GUARDA };
const SEM_CARREGAR_POR_FORA = {
  selector: `MemberExpression[object.name='module'], ${propriedade('/^(createRequire|getBuiltinModule)$/')}`,
  message: MOTIVO_GUARDA,
};
// O extend e o test.use, menos o expect.extend, que só acrescenta afirmações.
const TROCA =
  "CallExpression:matches([callee.property.name='extend'], [callee.property.name='use']):not([callee.object.name='expect'])";
const SEM_TROCAR_A_GUARDA = {
  selector: `${TROCA} > ObjectExpression.arguments > Property:matches([key.name=/^(guarda|page|context|browser|contextOptions)$/], [key.value=/^(guarda|page|context|browser|contextOptions)$/])`,
  message:
    'A guarda da tela, a página, o contexto e o navegador de que ela depende não se trocam num extend ou num test.use (CONSTRAINTS.md).',
};
// O objeto é escrito ali, chave por chave, para a regra acima ver cada uma: numa variável,
// importado, espalhado ou com a chave calculada, ele poderia trazer a guarda.
const SO_TROCA_ESCRITA_ALI = {
  selector: `${TROCA}:not([arguments.0.type='ObjectExpression']), ${TROCA} > ObjectExpression.arguments > :matches(SpreadElement, Property[computed=true])`,
  message:
    'Escreva o objeto do extend ou do test.use ali mesmo, chave por chave: assim a guarda da tela não se troca (CONSTRAINTS.md).',
};
// O extend e o test.use só se chamam direto, pelo nome: as regras acima leem os argumentos da
// chamada. Entre colchetes, com call, apply ou bind, numa variável ou desestruturados, eles
// escapariam.
const SO_EXTEND_PELO_NOME = {
  selector: [
    `${propriedade('/^(extend|use)$/')}[computed=true]:not([object.name='expect'])`,
    "MemberExpression[property.name=/^(extend|use)$/]:not([object.name='expect']):not(CallExpression > MemberExpression.callee)",
    'ObjectPattern > Property:matches([key.name=/^(extend|use)$/], [key.value=/^(extend|use)$/])',
  ].join(', '),
  message:
    'Chame o extend e o test.use direto, pelo nome: assim a guarda da tela não se troca (CONSTRAINTS.md).',
};
// O que tira da guarda o teste que usa o apoio: vale nos testes de tela e nos apoios deles.
const SEM_TIRAR_OS_OUVINTES = {
  selector: propriedade('/^(removeAllListeners|removeListener|off)$/'),
  message: 'Os ouvintes da guarda da tela ficam no contexto até o fim do teste (CONSTRAINTS.md).',
};
const SEM_PARAR_O_EVENTO = {
  selector: propriedade('/^(stopImmediatePropagation|stopPropagation)$/'),
  message: 'A violação da CSP chega à guarda da tela; não pare o evento (CONSTRAINTS.md).',
};
const SEM_OUTRO_CONTEXTO = {
  selector: [
    propriedade('/^(newContext|launch.*)$/'),
    `${propriedade("'newPage'")}:matches([object.name='browser'], [object.callee.property.name='browser'])`,
    'ObjectPattern > Property:matches([key.name=/^(newContext|launch.*)$/], [key.value=/^(newContext|launch.*)$/])',
  ].join(', '),
  message: `Outro contexto fica fora da guarda da tela; os controles que precisam dele estão em ${CONTROLES_DOS_REDIRECIONAMENTOS}.`,
};
// O fixture playwright e o connect abrem outro navegador, e o newCDPSession fala com ele por
// fora do Playwright: os três ficam fora da guarda.
const SEM_OUTRO_NAVEGADOR = {
  selector: [
    propriedade("'playwright'"),
    propriedade('/^connect(OverCDP)?$/'),
    "ObjectPattern > Property:matches([key.name='playwright'], [key.value='playwright'])",
    propriedade("'newCDPSession'"),
    "ObjectPattern > Property:matches([key.name='newCDPSession'], [key.value='newCDPSession'])",
  ].join(', '),
  message: 'Outro navegador e a sessão do CDP ficam fora da guarda da tela (CONSTRAINTS.md).',
};
const SEM_DESLIGAR_A_CSP = {
  selector: "Identifier[name='bypassCSP'], Literal[value='bypassCSP']",
  message: `A CSP só se desliga nos controles de ${CONTROLES_DO_SEM_RASTRO}.`,
};
// O console.error e o console.assert da página levam os erros dela à guarda: nem eles nem o
// window.console se trocam, por atribuição ou por defineProperty.
const SEM_TROCAR_O_CONSOLE = {
  selector: [
    "AssignmentExpression > MemberExpression.left:matches([object.name='console'], [object.property.name='console']):matches([property.name=/^(error|assert)$/], [property.value=/^(error|assert)$/])",
    "AssignmentExpression > MemberExpression.left:matches([property.name='console'], [property.value='console'])",
    "AssignmentExpression > Identifier.left[name='console']",
    "CallExpression[callee.property.name=/^define(Property|Properties)$/]:matches([arguments.0.name='console'], [arguments.0.property.name='console'], [arguments.1.value='console'])",
  ].join(', '),
  message: 'O console da página leva os erros à guarda da tela (CONSTRAINTS.md).',
};
const sintaxeDosApoios = [
  SEM_IMPORT_DINAMICO,
  SEM_CARREGAR_POR_FORA,
  SEM_TROCAR_A_GUARDA,
  SO_TROCA_ESCRITA_ALI,
  SO_EXTEND_PELO_NOME,
  SEM_TIRAR_OS_OUVINTES,
  SEM_PARAR_O_EVENTO,
  SEM_OUTRO_CONTEXTO,
  SEM_OUTRO_NAVEGADOR,
  SEM_DESLIGAR_A_CSP,
  SEM_TROCAR_O_CONSOLE,
];

// Só dos testes de tela: o que tira um teste da guarda enquanto ele roda.
const SEM_FORJAR_A_MARCA = {
  selector:
    "Identifier[name='annotations'], Literal[value='annotations'], TemplateElement[value.raw='annotations'], Literal[value=/guarda-da-tela/], TemplateElement[value.raw=/guarda-da-tela/]",
  message:
    'A marca da guarda é só dela: o relator da tela confere que o fim do fixture a anotou (CONSTRAINTS.md).',
};
// O aviso que a página chama para mandar à guarda as violações da CSP.
const SEM_TOCAR_O_AVISO = {
  selector:
    'Identifier[name=/__guardaDaTela/], Literal[value=/__guardaDaTela/], TemplateElement[value.raw=/__guardaDaTela/]',
  message: 'O aviso da guarda da tela é só dela (CONSTRAINTS.md).',
};
// A CSP vem do cabeçalho do site; um route que o tire esconde as violações.
const SEM_MEXER_NO_CABECALHO_DA_CSP = {
  selector:
    'Literal[value=/content-security-policy/i], TemplateElement[value.raw=/content-security-policy/i]',
  message: 'A CSP da página vem do cabeçalho do site, sem troca no teste (CONSTRAINTS.md).',
};
const sintaxeDosTestesDeTela = [
  ...sintaxeDosApoios,
  SEM_FORJAR_A_MARCA,
  SEM_TOCAR_O_AVISO,
  SEM_MEXER_NO_CABECALHO_DA_CSP,
];

// As regras de um grupo de arquivos, menos as exceções de um arquivo. Um bloco do ESLint
// troca a lista inteira de uma regra: as exceções saem da lista, e o resto fica.
const DOS_APOIOS = { sintaxe: sintaxeDosApoios, padroes: [SEM_IMPORTAR_O_CONSUMIR] };
const DA_PASTA_DOS_APOIOS = {
  sintaxe: sintaxeDosApoios,
  padroes: [SEM_IMPORTAR_O_CONSUMIR, SO_IMPORTAR_DA_PROPRIA_PASTA],
};
const DOS_TESTES_DE_TELA = {
  sintaxe: sintaxeDosTestesDeTela,
  padroes: [SEM_IMPORTAR_O_CONSUMIR, SEM_IMPORTAR_O_RELATOR, SO_IMPORTAR_DE_TESTS_APOIO],
};
function regrasDaGuarda({ sintaxe, padroes }, ...excecoes) {
  const semAsExcecoes = (regras) => regras.filter((regra) => !excecoes.includes(regra));
  return {
    '@typescript-eslint/no-restricted-imports': [
      'error',
      {
        paths: [...SEM_O_TEST_DO_PLAYWRIGHT, ...SEM_O_MODULE],
        patterns: semAsExcecoes(padroes),
      },
    ],
    'no-restricted-syntax': ['error', ...sintaxeProibida, ...semAsExcecoes(sintaxe)],
  };
}

export default defineConfig(
  // O lint fica restrito ao código do site: processo/ e .github/scripts/ ficam de fora (CONSTRAINTS.md, piso).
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
    '.github/scripts/',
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
  { files: APOIOS_DOS_TESTES, rules: regrasDaGuarda(DOS_APOIOS) },
  { files: [PASTA_DOS_APOIOS], rules: regrasDaGuarda(DA_PASTA_DOS_APOIOS) },
  { files: TESTES_DE_TELA, rules: regrasDaGuarda(DOS_TESTES_DE_TELA) },
  // Cada exceção tem um arquivo, e cada arquivo tira só a própria.
  {
    files: [GUARDA],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { paths: SEM_O_MODULE, patterns: [SO_IMPORTAR_DA_PROPRIA_PASTA] },
      ],
      'no-restricted-syntax': [
        'error',
        ...sintaxeProibida,
        SEM_IMPORT_DINAMICO,
        SEM_CARREGAR_POR_FORA,
      ],
    },
  },
  {
    files: [CONTROLES_DA_GUARDA],
    rules: regrasDaGuarda(DOS_TESTES_DE_TELA, SEM_IMPORTAR_O_CONSUMIR),
  },
  {
    files: [CONTROLES_DO_SEM_RASTRO],
    rules: regrasDaGuarda(DOS_TESTES_DE_TELA, SEM_DESLIGAR_A_CSP),
  },
  {
    files: [CONTROLES_DOS_REDIRECIONAMENTOS],
    rules: regrasDaGuarda(DOS_TESTES_DE_TELA, SEM_OUTRO_CONTEXTO),
  },
);

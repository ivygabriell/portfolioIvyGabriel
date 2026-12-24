// Roda o ESLint com a configuração do projeto sobre um trecho de código.
//
// O ESLint roda numa pasta temporária só com as configurações da raiz e um arquivo vazio para
// cada caso. Na raiz, o primeiro lint abria os tipos do projeto inteiro para procurar nele um
// arquivo que não existe: 4,5 s de CPU, que com a máquina carregada passavam dos 20 s de um
// teste (issue #154). Nenhuma regra muda: o lint-de-react.test.ts compara a configuração do
// ESLint e as opções do TypeScript da pasta com as da raiz.
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { ESLint } from 'eslint';
import { afterAll } from 'vitest';

export const CASOS = [
  'src/caso.ts',
  'src/Caso.tsx',
  'src/caso.test.ts',
  'src/Caso.test.tsx',
  'tests/unit/caso.test.ts',
  'tests/e2e/caso.spec.ts',
  'tests/tela/caso.spec.ts',
  'tests/seguranca/caso.spec.ts',
  'tests/seguranca/caso.ts',
  'tests/apoio/caso.ts',
  // Os arquivos que têm uma exceção própria no eslint.config.mjs.
  'tests/apoio/tela.ts',
  'tests/tela/guarda.spec.ts',
  'tests/seguranca/sem-rastro.spec.ts',
  'tests/seguranca/redirecionamentos.spec.ts',
];

/** A pasta temporária em que o ESLint dos casos roda. */
export const raiz = realpathSync(mkdtempSync(join(tmpdir(), 'lint-')));
afterAll(() => rmSync(raiz, { recursive: true, force: true }));
copyFileSync(resolve('eslint.config.mjs'), join(raiz, 'eslint.config.mjs'));
copyFileSync(resolve('tsconfig.json'), join(raiz, 'tsconfig.projeto.json'));
// Os casos vão em "files": no "include", o TypeScript fica só com um entre src/caso.ts e
// src/Caso.tsx quando o disco não distingue maiúsculas (macOS). O rootDirs faz um import
// relativo achar os arquivos do projeto, com os tipos: só abre o que o caso importa. Um
// arquivo de CASOS que existe no projeto (tests/apoio/tela.ts) aparece aqui vazio.
writeFileSync(
  join(raiz, 'tsconfig.json'),
  JSON.stringify({
    extends: './tsconfig.projeto.json',
    compilerOptions: { rootDirs: ['.', resolve('.')] },
    files: CASOS,
  }),
);
symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
for (const caso of CASOS) {
  mkdirSync(dirname(join(raiz, caso)), { recursive: true });
  writeFileSync(join(raiz, caso), '');
}

const eslint = new ESLint({ cwd: raiz });

export async function regrasAcionadas(codigo: string, arquivo: string): Promise<string[]> {
  const [resultado] = await eslint.lintText(codigo, { filePath: arquivo });
  return (resultado?.messages ?? []).map((m) => m.ruleId ?? `sem-regra: ${m.message}`);
}

/** A configuração que o ESLint dos casos calcula para um arquivo. */
export async function configuracaoDoCaso(arquivo: string): Promise<unknown> {
  return eslint.calculateConfigForFile(arquivo);
}

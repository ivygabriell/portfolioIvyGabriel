// Roda o ESLint com a configuração do projeto sobre um trecho de código. Os arquivos
// dos casos não existem no disco: o allowDefaultProject dá a eles as informações de
// tipos do tsconfig da raiz, sem mudar nenhuma regra. O typescript-eslint aceita 8 arquivos
// ali por padrão; o limite acompanha a lista.
// https://typescript-eslint.io/packages/parser/#projectservice
import { ESLint } from 'eslint';

const CASOS = [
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
];

const eslint = new ESLint({
  cwd: process.cwd(),
  overrideConfig: {
    files: CASOS,
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: CASOS,
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: CASOS.length,
        },
      },
    },
  },
});

export async function regrasAcionadas(codigo: string, arquivo: string): Promise<string[]> {
  const [resultado] = await eslint.lintText(codigo, { filePath: arquivo });
  return (resultado?.messages ?? []).map((m) => m.ruleId ?? `sem-regra: ${m.message}`);
}

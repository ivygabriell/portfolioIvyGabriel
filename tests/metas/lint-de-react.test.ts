// Prova da linha "Lint e formato" do CONSTRAINTS.md nas regras de hooks e de
// acessibilidade do React. Cada caso roda o ESLint com a configuração do projeto; o
// controle positivo é a regra esperada no achado. O começo prova que o ESLint dos casos, que
// roda numa pasta temporária (tests/apoio/lint.ts), tem a configuração e os tipos do projeto.
import { join } from 'node:path';
import { ESLint } from 'eslint';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import { CASOS, configuracaoDoCaso, raiz, regrasAcionadas } from '../apoio/lint';

// O primeiro lint do arquivo abre o TypeScript, com os tipos do navegador e do Node: de 2 a 3 s
// de CPU, que com a máquina carregada já passaram dos 20 s de um teste (issue #154). Roda aqui,
// com o tempo explícito, como no piso.test.ts.
const TEMPO_DO_PRIMEIRO_LINT = 60_000;
beforeAll(async () => {
  await regrasAcionadas('export {};\n', 'src/caso.ts');
}, TEMPO_DO_PRIMEIRO_LINT);

/** Uma configuração em texto, com a pasta trocada por "<raiz>". */
function emTexto(configuracao: unknown, pasta: string): string {
  return JSON.stringify(configuracao, null, 1).replaceAll(pasta, '<raiz>');
}

/** As opções e os erros do tsconfig.json de uma pasta, como o TypeScript os lê. */
function tsconfigEm(pasta: string) {
  const lido = ts.getParsedCommandLineOfConfigFile(join(pasta, 'tsconfig.json'), undefined, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (erro) => {
      throw new Error(ts.flattenDiagnosticMessageText(erro.messageText, '\n'));
    },
  });
  // O nome do arquivo e o rootDirs são da pasta temporária.
  const opcoes = { ...lido?.options, configFilePath: undefined, rootDirs: undefined };
  return { opcoes, erros: lido?.errors.map((erro) => erro.code) };
}

describe('o ESLint dos casos', () => {
  it.each([
    ...CASOS,
    'src/ilhas/Caso.tsx',
    'src/secoes/Caso.test.tsx',
    'conteudo/caso.ts',
    'scripts/caso.mjs',
    'tests/metas/caso.test.ts',
    'vite.config.ts',
    'eslint.config.mjs',
  ])('tem em %s a mesma configuração da raiz do projeto', async (arquivo) => {
    const projeto = process.cwd();
    const daRaiz = emTexto(await new ESLint().calculateConfigForFile(arquivo), projeto);
    expect(emTexto(await configuracaoDoCaso(arquivo), raiz)).toBe(daRaiz);
    // Controle: a comparação não é entre duas configurações vazias.
    expect(daRaiz).toContain('"no-restricted-syntax"');
  });

  it('tem as mesmas opções do TypeScript da raiz do projeto', () => {
    const daRaiz = tsconfigEm(process.cwd());
    expect(tsconfigEm(raiz)).toEqual(daRaiz);
    // Controle: as opções foram lidas.
    expect(daRaiz.opcoes).toMatchObject({ strict: true });
  });

  // A regra acusa também o que não tem tipo. Por isso são dois casos: sem os tipos do projeto,
  // o segundo, que passa uma função, também seria acusado.
  it('acusa o texto que uma função do projeto devolve, passado ao setTimeout', async () => {
    const codigo =
      "import { comASecao } from './idiomas/escolher';\n\nsetTimeout(comASecao('/en/', '#topo'), 1);\n";
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toEqual([
      '@typescript-eslint/no-implied-eval',
    ]);
  });

  it('aceita uma função do projeto passada ao setTimeout, porque vê o tipo dela', async () => {
    const codigo =
      "import { comASecao } from './idiomas/escolher';\n\nsetTimeout(comASecao, 1, '/en/', '#topo');\n";
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toEqual([]);
  });
});

describe('regras de hooks', () => {
  it('recusa um hook dentro de uma condição', async () => {
    const codigo =
      "import { useState } from 'react';\n\nexport function A({ ligado }: { ligado: boolean }) {\n  if (ligado) useState(0);\n  return null;\n}\n";
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toContain('react-hooks/rules-of-hooks');
  });

  it('recusa um efeito sem a dependência que usa', async () => {
    const codigo =
      "import { useEffect } from 'react';\n\nexport function A({ titulo }: { titulo: string }) {\n  useEffect(() => {\n    document.title = titulo;\n  }, []);\n  return null;\n}\n";
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toContain('react-hooks/exhaustive-deps');
  });
});

describe('regras de acessibilidade', () => {
  it('recusa uma imagem sem texto alternativo', async () => {
    const codigo = 'export const A = () => <img src="/a.png" />;\n';
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toContain('jsx-a11y/alt-text');
  });

  it('recusa um clique num elemento sem papel nem teclado', async () => {
    const codigo =
      'export const A = ({ abrir }: { abrir: () => void }) => <div onClick={abrir}>Abrir</div>;\n';
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toContain(
      'jsx-a11y/click-events-have-key-events',
    );
  });

  it('aceita um componente com hook, imagem descrita e botão', async () => {
    const codigo =
      'import { useState } from \'react\';\n\nexport function A() {\n  const [aberto, setAberto] = useState(false);\n  return (\n    <>\n      <button type="button" onClick={() => setAberto(!aberto)}>\n        Abrir\n      </button>\n      {aberto && <img src="/a.png" alt="Tela inicial" />}\n    </>\n  );\n}\n';
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toEqual([]);
  });
});

// Prova da linha "Lint e formato" do CONSTRAINTS.md nas regras de hooks e de
// acessibilidade do React. Cada caso roda o ESLint com a configuração do projeto; o
// controle positivo é a regra esperada no achado. O começo prova que o ESLint dos casos, que
// roda numa pasta temporária (tests/apoio/lint.ts), tem a configuração e os tipos do projeto.
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';
import { raiz, regrasAcionadas } from '../apoio/lint';

/** A configuração que o ESLint calcula para um arquivo, com a pasta trocada por "<raiz>". */
async function configuracaoEm(pasta: string, arquivo: string): Promise<string> {
  const calculada: unknown = await new ESLint({ cwd: pasta }).calculateConfigForFile(arquivo);
  return JSON.stringify(calculada, null, 1).replaceAll(pasta, '<raiz>');
}

describe('o ESLint dos casos', () => {
  it.each([
    'src/caso.ts',
    'src/ilhas/Caso.tsx',
    'src/secoes/Caso.test.tsx',
    'conteudo/caso.ts',
    'scripts/caso.mjs',
    'tests/metas/caso.test.ts',
    'tests/apoio/caso.ts',
    'tests/apoio/tela.ts',
    'tests/tela/caso.spec.ts',
    'tests/tela/guarda.spec.ts',
    'tests/seguranca/caso.ts',
    'tests/seguranca/sem-rastro.spec.ts',
    'tests/seguranca/redirecionamentos.spec.ts',
    'vite.config.ts',
    'eslint.config.mjs',
  ])('tem em %s a mesma configuração da raiz do projeto', async (arquivo) => {
    const daRaiz = await configuracaoEm(process.cwd(), arquivo);
    expect(await configuracaoEm(raiz, arquivo)).toBe(daRaiz);
    // Controle: a comparação não é entre duas configurações vazias.
    expect(daRaiz).toContain('"no-restricted-syntax"');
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

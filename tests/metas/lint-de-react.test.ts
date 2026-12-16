// Prova da linha "Lint e formato" do CONSTRAINTS.md nas regras de hooks e de
// acessibilidade do React. Cada caso roda o ESLint com a configuração do projeto; o
// controle positivo é a regra esperada no achado.
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

async function regrasAcionadas(codigo: string): Promise<string[]> {
  const [resultado] = await eslint.lintText(codigo, { filePath: 'src/Caso.tsx' });
  return (resultado?.messages ?? []).map((m) => m.ruleId ?? `sem-regra: ${m.message}`);
}

describe('regras de hooks', () => {
  it('recusa um hook dentro de uma condição', async () => {
    const codigo =
      "import { useState } from 'react';\n\nexport function A({ ligado }: { ligado: boolean }) {\n  if (ligado) useState(0);\n  return null;\n}\n";
    expect(await regrasAcionadas(codigo)).toContain('react-hooks/rules-of-hooks');
  });

  it('recusa um efeito sem a dependência que usa', async () => {
    const codigo =
      "import { useEffect } from 'react';\n\nexport function A({ titulo }: { titulo: string }) {\n  useEffect(() => {\n    document.title = titulo;\n  }, []);\n  return null;\n}\n";
    expect(await regrasAcionadas(codigo)).toContain('react-hooks/exhaustive-deps');
  });
});

describe('regras de acessibilidade', () => {
  it('recusa uma imagem sem texto alternativo', async () => {
    const codigo = 'export const A = () => <img src="/a.png" />;\n';
    expect(await regrasAcionadas(codigo)).toContain('jsx-a11y/alt-text');
  });

  it('recusa um clique num elemento sem papel nem teclado', async () => {
    const codigo =
      'export const A = ({ abrir }: { abrir: () => void }) => <div onClick={abrir}>Abrir</div>;\n';
    expect(await regrasAcionadas(codigo)).toContain('jsx-a11y/click-events-have-key-events');
  });

  it('aceita um componente com hook, imagem descrita e botão', async () => {
    const codigo =
      'import { useState } from \'react\';\n\nexport function A() {\n  const [aberto, setAberto] = useState(false);\n  return (\n    <>\n      <button type="button" onClick={() => setAberto(!aberto)}>\n        Abrir\n      </button>\n      {aberto && <img src="/a.png" alt="Tela inicial" />}\n    </>\n  );\n}\n';
    expect(await regrasAcionadas(codigo)).toEqual([]);
  });
});

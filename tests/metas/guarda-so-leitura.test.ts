// Prova de que um teste de tela não mexe na guarda por dentro, nos tipos: as listas de avisos
// são só leitura, e os campos da guarda são privados de verdade (#avisos). O tsc do projeto
// recusa push, splice, length = e o acesso às listas pela chave, entre aspas ou em template.
// Na execução, as leituras são cópias, e o fim do fixture não passa pela instância: a prova
// está em tests/tela/guarda.spec.ts e em tests/metas/guarda-da-tela.test.ts.
// Os casos rodam dois tsc em sequência, com o tsconfig do projeto, numa pasta temporária: um
// só sobre o controle, que sai com 0, e um sobre os casos que violam, que sai com 2.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const TSC = resolve('node_modules/typescript/bin/tsc');

const CONTROLE =
  '  void [guarda.violacoes.length, guarda.console.at(0)?.texto, guarda.errosDaPagina.includes("x")];';
const VIOLAM = {
  push: "  guarda.violacoes.push('x');",
  splice: '  guarda.console.splice(0);',
  length: '  guarda.errosDaPagina.length = 0;',
  aspas: "  guarda['avisos'].console.splice(0);",
  template: '  guarda[`avisos`].console.splice(0);',
};

/** As linhas de erro do tsc, com ou sem o local (como o TS6053 de um arquivo que não existe). */
export function errosDoTsc(saida: string): string[] {
  return saida.split('\n').filter((linha) => /\berror TS\d+:/.test(linha));
}

describe('o filtro dos erros do tsc', () => {
  it('pega o erro com o local e o erro sem local', () => {
    const saida = [
      "tests/push.ts(3,20): error TS2339: Property 'push' does not exist.",
      "error TS6053: File '/tmp/nao-existe.ts' not found.",
      '/tmp/tests/controle.ts',
    ].join('\n');

    expect(errosDoTsc(saida)).toEqual([
      "tests/push.ts(3,20): error TS2339: Property 'push' does not exist.",
      "error TS6053: File '/tmp/nao-existe.ts' not found.",
    ]);
  });
});

describe('tsc sobre os casos', () => {
  let raiz: string;
  const tsc: Record<'controle' | 'violam', { status: number | null; saida: string }> = {
    controle: { status: null, saida: '' },
    violam: { status: null, saida: '' },
  };

  function escreverCaso(nome: string, corpo: string): string {
    const arquivo = `tests/${nome}.ts`;
    writeFileSync(
      join(raiz, arquivo),
      `import type { Guarda } from '${resolve('tests/apoio/tela.ts')}';\nexport function caso(guarda: Guarda): void {\n${corpo}\n}\n`,
    );
    return arquivo;
  }

  function rodarTsc(projeto: 'controle' | 'violam', arquivos: string[]) {
    const tsconfig = join(raiz, `tsconfig.${projeto}.json`);
    writeFileSync(tsconfig, JSON.stringify({ extends: './tsconfig.json', include: arquivos }));
    const r = spawnSync(process.execPath, [TSC, '--noEmit', '--listFiles', '-p', tsconfig], {
      encoding: 'utf8',
    });
    tsc[projeto] = { status: r.status, saida: `${r.stdout}${r.stderr}` };
  }

  // Dois tsc em sequência: com um por caso, os tsc em paralelo estouravam o tempo dos ganchos
  // de outros arquivos (issue #82). O tempo do gancho fica explícito.
  beforeAll(() => {
    raiz = mkdtempSync(join(tmpdir(), 'guarda-'));
    copyFileSync(resolve('tsconfig.json'), join(raiz, 'tsconfig.json'));
    symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
    mkdirSync(join(raiz, 'tests'));
    rodarTsc('controle', [escreverCaso('controle', CONTROLE)]);
    rodarTsc(
      'violam',
      Object.entries(VIOLAM).map(([nome, corpo]) => escreverCaso(nome, corpo)),
    );
  }, 60_000);

  afterAll(() => {
    rmSync(raiz, { recursive: true, force: true });
  });

  it('controle: ler as listas da guarda compila, e o tsc conferiu o arquivo', () => {
    expect(tsc.controle.saida).toContain(join(raiz, 'tests/controle.ts'));
    expect(errosDoTsc(tsc.controle.saida)).toEqual([]);
    expect(tsc.controle.status, tsc.controle.saida).toBe(0);
  });

  it('o tsc sai com erro nos casos que violam', () => {
    expect(tsc.violam.status, tsc.violam.saida).toBe(2);
  });

  it.each([
    ['push nas violações', 'push', 'TS2339'],
    ['splice no console', 'splice', 'TS2551'],
    ['length = nos erros da página', 'length', 'TS2540'],
    ['as listas pela chave entre aspas', 'aspas', 'TS2551'],
    ['as listas pela chave em template', 'template', 'TS2551'],
  ])('o tsc recusa %s', (_caso, arquivo, erro) => {
    expect(
      errosDoTsc(tsc.violam.saida).filter((linha) => linha.includes(`tests/${arquivo}.ts`)),
    ).toEqual([
      expect.stringMatching(new RegExp(`tests/${arquivo}\\.ts\\(\\d+,\\d+\\): error ${erro}`)),
    ]);
  });

  it('não há erro fora dos casos que violam', () => {
    expect(errosDoTsc(tsc.violam.saida)).toHaveLength(Object.keys(VIOLAM).length);
  });
});

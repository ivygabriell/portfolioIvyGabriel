// Prova de que um teste de tela não mexe na guarda por dentro. Nos tipos, as listas de
// avisos são só leitura, e o tsc do projeto recusa push, splice e length =. Na execução,
// cada leitura devolve uma cópia: um teste que força o tipo e esvazia a lista não esvazia a
// guarda. Os casos de tipos rodam um tsc só, com o tsconfig do projeto, numa pasta
// temporária, sobre um arquivo por caso que importa a guarda.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { BrowserContext } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Guarda } from '../apoio/tela';

const TSC = resolve('node_modules/typescript/bin/tsc');

const CASOS = {
  controle:
    '  void [guarda.violacoes.length, guarda.console.at(0)?.texto, guarda.errosDaPagina.includes("x")];',
  push: "  guarda.violacoes.push('x');",
  splice: '  guarda.console.splice(0);',
  length: '  guarda.errosDaPagina.length = 0;',
};

describe('tsc sobre os casos', () => {
  let raiz: string;
  let saida: string;
  let erros: string[];

  // Um tsc só para os quatro casos: com um por caso, os tsc em paralelo estouravam o tempo
  // dos ganchos de outros arquivos (issue #82). O tempo do gancho fica explícito.
  beforeAll(() => {
    raiz = mkdtempSync(join(tmpdir(), 'guarda-'));
    copyFileSync(resolve('tsconfig.json'), join(raiz, 'tsconfig.json'));
    symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
    mkdirSync(join(raiz, 'tests'));
    for (const [nome, corpo] of Object.entries(CASOS))
      writeFileSync(
        join(raiz, `tests/${nome}.ts`),
        `import type { Guarda } from '${resolve('tests/apoio/tela.ts')}';\nexport function caso(guarda: Guarda): void {\n${corpo}\n}\n`,
      );
    const r = spawnSync(process.execPath, [TSC, '--noEmit', '--listFiles', '-p', raiz], {
      encoding: 'utf8',
    });
    saida = `${r.stdout}${r.stderr}`;
    erros = saida.split('\n').filter((linha) => linha.includes(': error TS'));
  }, 60_000);

  afterAll(() => {
    rmSync(raiz, { recursive: true, force: true });
  });

  it('controle: ler as listas da guarda compila, e o tsc conferiu o arquivo', () => {
    expect(saida).toContain(join(raiz, 'tests/controle.ts'));
    expect(erros.filter((linha) => linha.includes('tests/controle.ts'))).toEqual([]);
  });

  it.each([
    ['push nas violações', 'push', 'TS2339'],
    ['splice no console', 'splice', 'TS2551'],
    ['length = nos erros da página', 'length', 'TS2540'],
  ])('o tsc recusa %s', (_caso, arquivo, erro) => {
    expect(erros.filter((linha) => linha.includes(`tests/${arquivo}.ts`))).toEqual([
      expect.stringMatching(new RegExp(`tests/${arquivo}\\.ts\\(\\d+,\\d+\\): error ${erro}`)),
    ]);
  });

  it('não há erro fora dos três casos', () => {
    expect(erros).toHaveLength(3);
  });
});

describe('cada leitura da guarda é uma cópia', () => {
  // Só o construtor usa o contexto; as leituras não.
  function guardaComUmAvisoDeCada(): Guarda {
    return new Guarda(
      {} as BrowserContext,
      {
        violacoes: ['img-src bloqueou https://rastro.test/'],
        console: [{ texto: 'erro de prova', endereco: 'http://site.test/' }],
        errosDaPagina: ['erro de prova da página'],
      },
      new Set(),
    );
  }

  it('esvaziar as violações lidas não esvazia a guarda', () => {
    const guarda = guardaComUmAvisoDeCada();

    (guarda.violacoes as string[]).length = 0;

    expect(guarda.violacoes).toEqual(['img-src bloqueou https://rastro.test/']);
  });

  it('esvaziar o console lido não esvazia a guarda', () => {
    const guarda = guardaComUmAvisoDeCada();

    (guarda.console as unknown[]).splice(0);

    expect(guarda.errosNoConsole()).toEqual(['erro de prova (http://site.test/)']);
  });

  it('esvaziar os erros da página lidos não esvazia a guarda', () => {
    const guarda = guardaComUmAvisoDeCada();

    (guarda.errosDaPagina as string[]).pop();

    expect(guarda.errosDaPagina).toEqual(['erro de prova da página']);
  });
});

// Prova de que um teste de tela não mexe na guarda por dentro: as listas de avisos são só
// leitura, e o tsc do projeto recusa push, splice e length =. O caso roda o tsc com o
// tsconfig do projeto numa pasta temporária, sobre um arquivo que importa a guarda.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';

const TSC = resolve('node_modules/typescript/bin/tsc');
const pastas: string[] = [];

afterEach(() => {
  for (const pasta of pastas.splice(0)) rmSync(pasta, { recursive: true, force: true });
});

// O tsc sobre um arquivo de teste que usa a guarda do projeto.
function compilar(corpo: string): { codigo: number | null; saida: string } {
  const raiz = mkdtempSync(join(tmpdir(), 'guarda-'));
  pastas.push(raiz);
  copyFileSync(resolve('tsconfig.json'), join(raiz, 'tsconfig.json'));
  symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
  mkdirSync(join(raiz, 'tests'));
  writeFileSync(
    join(raiz, 'tests/caso.ts'),
    `import type { Guarda } from '${resolve('tests/apoio/tela.ts')}';\nexport function caso(guarda: Guarda): void {\n${corpo}\n}\n`,
  );
  const r = spawnSync(process.execPath, [TSC, '--noEmit', '-p', raiz], { encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

it('controle: ler as listas da guarda compila', () => {
  const r = compilar(
    '  void [guarda.violacoes.length, guarda.console.at(0)?.texto, guarda.errosDaPagina.includes("x")];',
  );

  expect(r.saida).not.toContain('tests/caso.ts');
  expect(r.codigo, r.saida).toBe(0);
});

it.each([
  ['push nas violações', "  guarda.violacoes.push('x');", 'TS2339'],
  ['splice no console', '  guarda.console.splice(0);', 'TS2551'],
  ['length = nos erros da página', '  guarda.errosDaPagina.length = 0;', 'TS2540'],
])('o tsc recusa %s', (_caso, corpo, erro) => {
  const r = compilar(corpo);

  expect(r.codigo, r.saida).toBe(2);
  expect(r.saida).toMatch(new RegExp(`tests/caso\\.ts\\(\\d+,\\d+\\): error ${erro}`));
});

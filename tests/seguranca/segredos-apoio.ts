// Apoio dos testes da linha "Segredos" do CONSTRAINTS.md (tests/seguranca/segredos-*.test.ts).
// Os casos ficam divididos em arquivos para o Vitest rodá-los em paralelo (issue #109); cada
// caso roda o scripts/segredos.mjs de verdade, com o gitleaks fixado e o .gitleaks.toml do
// projeto. Mudar este arquivo para um teste passar vale como mudar o CONSTRAINTS.md.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SCRIPT = resolve('scripts/segredos.mjs');
export const PERMITIR = ['gitleaks', 'allow'].join(':');
const pastas: string[] = [];

/** Cria uma pasta temporária com os arquivos dados; limparPastas a apaga. */
export function pasta(arquivos: Record<string, string>): string {
  const raiz = mkdtempSync(join(tmpdir(), 'segredos-'));
  pastas.push(raiz);
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
  return raiz;
}

/** Apaga as pastas criadas por pasta(); cada arquivo de teste a chama no afterEach. */
export function limparPastas(): void {
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
}

export function varrer(
  alvo: string,
  extras: string[] = [],
  env: NodeJS.ProcessEnv = process.env,
): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT, 'dir', '--alvo', alvo, ...extras], {
    encoding: 'utf8',
    env,
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

// Um gitleaks falso: sai com o código pedido e, se houver, escreve o relatório e
// uma mensagem no stderr.
export function binarioFalso(codigo: number, relatorio?: string, erro?: string): string {
  const raiz = pasta({});
  const caminho = join(raiz, 'gitleaks-falso');
  const escrita =
    relatorio === undefined
      ? ''
      : `const i = process.argv.indexOf('--report-path');\nrequire('node:fs').writeFileSync(process.argv[i + 1], ${JSON.stringify(relatorio)});\n`;
  const stderr = erro === undefined ? '' : `process.stderr.write(${JSON.stringify(erro)});\n`;
  writeFileSync(caminho, `#!${process.execPath}\n${escrita}${stderr}process.exit(${codigo});\n`);
  chmodSync(caminho, 0o755);
  return caminho;
}

export const MODO_DE_TESTE = { ...process.env, SEGREDOS_ACEITAR_BINARIO_DE_TESTE: '1' };

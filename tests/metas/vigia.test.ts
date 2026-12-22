// Prova do vigia (tests/apoio/processos.ts) que dá prazo ao Playwright filho da guarda da tela
// (issue #135), fora do prazo: ele encerra a árvore do comando também quando recebe SIGTERM
// (o Ctrl+C chega como SIGINT ao grupo do Vitest), quando quem o abriu sai sem avisar e
// quando o comando sai deixando um processo no grupo. O prazo vencido está em
// rodar-a-guarda.test.ts, com o Playwright de verdade. O comando abre dois processos que
// nunca saem: um no grupo dele e um num grupo próprio, como um servidor.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { estaVivo, type Vigia } from '../apoio/processos';

const VIGIA = `import { vigiar } from ${JSON.stringify(pathToFileURL(resolve('tests/apoio/processos.ts')).href)};
vigiar(JSON.parse(process.argv[1]));`;

let pasta: string;
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'meta-vigia-'));
});
afterEach(() => {
  rmSync(pasta, { recursive: true, force: true });
});

// O comando: abre os dois processos, anota os pids (o dele primeiro) e, se "fica", espera
// para sempre.
function comando(pids: string, fica: boolean): Vigia {
  const codigo = `const { spawn } = require('node:child_process');
const nunca = ['-e', 'setInterval(() => {}, 1000)'];
const noGrupo = spawn(process.execPath, nunca, { stdio: 'ignore' });
const proprio = spawn(process.execPath, nunca, { stdio: 'ignore', detached: true });
require('node:fs').writeFileSync(${JSON.stringify(pids)}, JSON.stringify([process.pid, noGrupo.pid, proprio.pid]));
${fica ? 'setInterval(() => {}, 1000);' : 'process.exit(0);'}`;
  return {
    comando: process.execPath,
    argumentos: ['-e', codigo],
    prazo: null,
    marca: join(pasta, 'marca.json'),
    anotacao: join(pasta, 'comando.pid'),
  };
}

function esperarArquivo(caminho: string): void {
  const limite = Date.now() + 10_000;
  while (!existsSync(caminho) && Date.now() < limite)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
}

function saida(processo: ChildProcess): Promise<number | null> {
  return new Promise((pronto) => processo.once('exit', (codigo) => pronto(codigo)));
}

// Espera cada pid sair, até 3 s; o que sobrar é encerrado para não ficar na máquina.
function sobraram(pids: number[]): number[] {
  const limite = Date.now() + 3_000;
  while (pids.some((pid) => estaVivo(pid)) && Date.now() < limite)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  const vivos = pids.filter((pid) => estaVivo(pid));
  for (const pid of vivos) process.kill(pid, 'SIGKILL');
  return vivos;
}

it('com SIGTERM, encerra a árvore do comando e sai com 1', async () => {
  const pids = join(pasta, 'pids.json');
  const vigia = spawn(
    process.execPath,
    ['--input-type=module', '-e', VIGIA, JSON.stringify(comando(pids, true))],
    {
      stdio: 'ignore',
    },
  );
  const fim = saida(vigia);
  esperarArquivo(pids);

  vigia.kill('SIGTERM');

  expect(await fim).toBe(1);
  expect(sobraram(JSON.parse(readFileSync(pids, 'utf8')) as number[])).toEqual([]);
});

it('quando quem o abriu sai, encerra a árvore do comando e sai', () => {
  const pids = join(pasta, 'pids.json');
  const vigiaPid = join(pasta, 'vigia.pid');
  // Quem abre o vigia anota o pid dele, espera os pids do comando e sai sem avisar.
  const abre = `const { spawn } = require('node:child_process');
const fs = require('node:fs');
const vigia = spawn(process.execPath, ['--input-type=module', '-e', ${JSON.stringify(VIGIA)}, ${JSON.stringify(JSON.stringify(comando(pids, true)))}], { stdio: 'ignore' });
fs.writeFileSync(${JSON.stringify(vigiaPid)}, String(vigia.pid));
const espera = setInterval(() => { if (fs.existsSync(${JSON.stringify(pids)})) process.exit(0); }, 50);`;
  spawn(process.execPath, ['-e', abre], { stdio: 'ignore' });
  esperarArquivo(pids);
  esperarArquivo(vigiaPid);
  const vigia = Number(readFileSync(vigiaPid, 'utf8'));

  expect(sobraram([vigia, ...(JSON.parse(readFileSync(pids, 'utf8')) as number[])])).toEqual([]);
});

it('quando o comando sai, encerra o que ele deixou no grupo e sai com o código dele', async () => {
  const pids = join(pasta, 'pids.json');
  const vigia = spawn(
    process.execPath,
    ['--input-type=module', '-e', VIGIA, JSON.stringify(comando(pids, false))],
    {
      stdio: 'ignore',
    },
  );

  expect(await saida(vigia)).toBe(0);
  const [, noGrupo, proprio] = JSON.parse(readFileSync(pids, 'utf8')) as number[];
  expect(sobraram([noGrupo as number])).toEqual([]);
  // O que abriu um grupo próprio e ficou sem pai sai da árvore: o vigia não o acha mais.
  process.kill(proprio as number, 'SIGKILL');
});

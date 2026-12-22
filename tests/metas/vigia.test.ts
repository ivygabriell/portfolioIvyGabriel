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
import { beforeEach, expect, it, onTestFinished } from 'vitest';
import { encerrarSeVivo, estaVivo, type Registro, type Vigia } from '../apoio/processos';

const VIGIA = `import { vigiar } from ${JSON.stringify(pathToFileURL(resolve('tests/apoio/processos.ts')).href)};
vigiar(JSON.parse(process.argv[1]));`;

let pasta: string;
let pids: string;
let vigiaPid: string;
// O que o caso abriu não fica na máquina, mesmo quando uma asserção falha.
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'meta-vigia-'));
  pids = join(pasta, 'pids.json');
  vigiaPid = join(pasta, 'vigia.pid');
  onTestFinished(() => {
    if (existsSync(vigiaPid)) encerrarSeVivo(Number(readFileSync(vigiaPid, 'utf8')));
    if (existsSync(pids))
      for (const pid of JSON.parse(readFileSync(pids, 'utf8')) as number[]) encerrarSeVivo(pid);
    rmSync(pasta, { recursive: true, force: true });
  });
});

// O comando: abre os dois processos, anota os pids (o dele primeiro) e, se "fica", espera
// para sempre; se não, sai com 3.
function comando(fica: boolean): Vigia {
  const codigo = `const { spawn } = require('node:child_process');
const fs = require('node:fs');
const nunca = ['-e', 'setInterval(() => {}, 1000)'];
const noGrupo = spawn(process.execPath, nunca, { stdio: 'ignore' });
const proprio = spawn(process.execPath, nunca, { stdio: 'ignore', detached: true });
fs.writeFileSync(${JSON.stringify(`${pids}.novo`)}, JSON.stringify([process.pid, noGrupo.pid, proprio.pid]));
fs.renameSync(${JSON.stringify(`${pids}.novo`)}, ${JSON.stringify(pids)});
${fica ? 'setInterval(() => {}, 1000);' : 'process.exit(3);'}`;
  return {
    comando: process.execPath,
    argumentos: ['-e', codigo],
    limite: null,
    registro: join(pasta, 'vigia.json'),
  };
}

function abrirVigia(fica: boolean): ChildProcess {
  return spawn(
    process.execPath,
    ['--input-type=module', '-e', VIGIA, JSON.stringify(comando(fica))],
    {
      stdio: 'ignore',
    },
  );
}

function esperarArquivo(caminho: string): void {
  const limite = Date.now() + 10_000;
  while (!existsSync(caminho) && Date.now() < limite)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
}

function saida(processo: ChildProcess): Promise<number | null> {
  return new Promise((pronto) => processo.once('exit', (codigo) => pronto(codigo)));
}

// Espera cada pid sair, até 3 s, e devolve os que ainda vivem.
function sobraram(lista: number[]): number[] {
  const limite = Date.now() + 3_000;
  while (lista.some((pid) => estaVivo(pid)) && Date.now() < limite)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  return lista.filter((pid) => estaVivo(pid));
}

it('com SIGTERM, encerra a árvore do comando e sai com 128 + 15', async () => {
  const vigia = abrirVigia(true);
  const fim = saida(vigia);
  esperarArquivo(pids);

  vigia.kill('SIGTERM');

  expect(await fim).toBe(143);
  expect(sobraram(JSON.parse(readFileSync(pids, 'utf8')) as number[])).toEqual([]);
});

it('quando quem o abriu sai, encerra a árvore do comando e sai', () => {
  // Quem abre o vigia anota o pid dele, espera os pids do comando e sai sem avisar.
  const abre = `const { spawn } = require('node:child_process');
const fs = require('node:fs');
const vigia = spawn(process.execPath, ['--input-type=module', '-e', ${JSON.stringify(VIGIA)}, ${JSON.stringify(JSON.stringify(comando(true)))}], { stdio: 'ignore' });
fs.writeFileSync(${JSON.stringify(`${vigiaPid}.novo`)}, String(vigia.pid));
fs.renameSync(${JSON.stringify(`${vigiaPid}.novo`)}, ${JSON.stringify(vigiaPid)});
setInterval(() => { if (fs.existsSync(${JSON.stringify(pids)})) process.exit(0); }, 50);`;
  spawn(process.execPath, ['-e', abre], { stdio: 'ignore' });
  esperarArquivo(pids);
  esperarArquivo(vigiaPid);
  const vigia = Number(readFileSync(vigiaPid, 'utf8'));

  expect(sobraram([vigia, ...(JSON.parse(readFileSync(pids, 'utf8')) as number[])])).toEqual([]);
});

it('quando o comando sai, registra o código dele e encerra o que ele deixou no grupo', async () => {
  const vigia = abrirVigia(false);

  expect(await saida(vigia)).toBe(0);
  const { codigo } = JSON.parse(readFileSync(join(pasta, 'vigia.json'), 'utf8')) as Registro;
  expect(codigo).toBe(3);
  const [, noGrupo] = JSON.parse(readFileSync(pids, 'utf8')) as number[];
  expect(sobraram([Number(noGrupo)])).toEqual([]);
  // O que abriu um grupo próprio e ficou sem pai sai da árvore: o vigia não o acha mais, e a
  // limpeza do caso o encerra.
});

// Prova do vigia (tests/apoio/processos.ts) que dá prazo ao Playwright filho da guarda da tela
// (issue #135), fora do prazo: ele encerra a árvore do comando também quando recebe SIGINT (o
// Ctrl+C no grupo do Vitest), SIGTERM ou SIGHUP, quando quem o abriu sai sem avisar e quando
// o comando sai deixando um processo no grupo. O prazo vencido está em
// rodar-a-guarda.test.ts, com o Playwright de verdade. O comando abre dois processos que
// nunca saem: um no grupo dele e um num grupo próprio, como um servidor.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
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
let erros: string;
let abertos: ChildProcess[];
// O que o caso abriu não fica na máquina, mesmo quando uma asserção falha. Os processos que o
// caso abriu direto o Node encerra pelo ChildProcess, que sabe se já saíram; os outros, por pid,
// só quando o caso falha: se passou, a conferência já os viu encerrados.
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'meta-vigia-'));
  pids = join(pasta, 'pids.json');
  vigiaPid = join(pasta, 'vigia.pid');
  erros = join(pasta, 'vigia.err');
  abertos = [];
  onTestFinished(({ task }) => {
    for (const processo of abertos) processo.kill('SIGKILL');
    if (task.result?.state === 'fail') {
      if (existsSync(vigiaPid)) encerrarSeVivo(Number(readFileSync(vigiaPid, 'utf8')));
      if (existsSync(pids))
        for (const pid of JSON.parse(readFileSync(pids, 'utf8')) as number[]) encerrarSeVivo(pid);
    }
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

// O vigia, com o stderr num arquivo: se o ps falhar, o aviso dele aparece na falha do caso.
function abrirVigia(fica: boolean): ChildProcess {
  const vigia = spawn(
    process.execPath,
    ['--input-type=module', '-e', VIGIA, JSON.stringify(comando(fica))],
    { stdio: ['ignore', 'ignore', openSync(erros, 'w')] },
  );
  abertos.push(vigia);
  return vigia;
}

function esperarArquivo(caminho: string): void {
  const limite = Date.now() + 10_000;
  while (!existsSync(caminho) && Date.now() < limite)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
}

function saida(processo: ChildProcess): Promise<number | null> {
  return new Promise((pronto) => processo.once('exit', (codigo) => pronto(codigo)));
}

// Espera cada processo sair, até 5 s, e devolve os que ainda vivem, pelo nome.
function sobraram(processos: Record<string, number>): string[] {
  const limite = Date.now() + 5_000;
  const vivos = () =>
    Object.entries(processos)
      .filter(([, pid]) => estaVivo(pid))
      .map(([nome, pid]) => `${nome} (${pid})`);
  while (vivos().length > 0 && Date.now() < limite)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  return vivos();
}

function arvoreDoComando(): Record<string, number> {
  const [comandoPid, noGrupo, proprio] = JSON.parse(readFileSync(pids, 'utf8')) as number[];
  return { comando: Number(comandoPid), 'no grupo': Number(noGrupo), proprio: Number(proprio) };
}

function stderrDoVigia(): string {
  return existsSync(erros) ? `stderr do vigia: ${readFileSync(erros, 'utf8')}` : '';
}

it.each([
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
] as const)('com %s, encerra a árvore do comando e sai com %i', async (sinal, codigo) => {
  const vigia = abrirVigia(true);
  const fim = saida(vigia);
  esperarArquivo(pids);

  vigia.kill(sinal);

  expect(await fim, stderrDoVigia()).toBe(codigo);
  expect(sobraram(arvoreDoComando()), stderrDoVigia()).toEqual([]);
});

it('quando quem o abriu sai, encerra a árvore do comando e sai', () => {
  // Quem abre o vigia anota o pid dele, espera os pids do comando e sai sem avisar; se eles
  // não vierem em 10 s, sai mesmo assim.
  const abre = `const { spawn } = require('node:child_process');
const fs = require('node:fs');
const vigia = spawn(process.execPath, ['--input-type=module', '-e', ${JSON.stringify(VIGIA)}, ${JSON.stringify(JSON.stringify(comando(true)))}], { stdio: ['ignore', 'ignore', 'inherit'] });
fs.writeFileSync(${JSON.stringify(`${vigiaPid}.novo`)}, String(vigia.pid));
fs.renameSync(${JSON.stringify(`${vigiaPid}.novo`)}, ${JSON.stringify(vigiaPid)});
setInterval(() => { if (fs.existsSync(${JSON.stringify(pids)})) process.exit(0); }, 50);
setTimeout(() => process.exit(1), 10_000);`;
  abertos.push(
    spawn(process.execPath, ['-e', abre], { stdio: ['ignore', 'ignore', openSync(erros, 'w')] }),
  );
  esperarArquivo(pids);
  esperarArquivo(vigiaPid);

  expect(
    sobraram({ vigia: Number(readFileSync(vigiaPid, 'utf8')), ...arvoreDoComando() }),
    stderrDoVigia(),
  ).toEqual([]);
});

it('quando o comando sai, registra o código dele e encerra o que ele deixou no grupo', async () => {
  const vigia = abrirVigia(false);

  expect(await saida(vigia), stderrDoVigia()).toBe(0);
  const { codigo } = JSON.parse(readFileSync(join(pasta, 'vigia.json'), 'utf8')) as Registro;
  expect(codigo).toBe(3);
  const { proprio, ...noGrupoDoComando } = arvoreDoComando();
  expect(sobraram(noGrupoDoComando), stderrDoVigia()).toEqual([]);
  // O que abriu um grupo próprio e ficou sem pai sai da árvore: o vigia não o acha mais. Ele
  // ainda vive, e o caso o encerra.
  encerrarSeVivo(Number(proprio));
});

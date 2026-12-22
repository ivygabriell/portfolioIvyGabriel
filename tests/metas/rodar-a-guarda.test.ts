// Prova do prazo do rodar() (tests/metas/rodar-a-guarda.ts, issue #135): um Playwright filho
// que trava é encerrado antes do tempo do caso, junto com o que abriu (o trabalhador, o
// navegador e dois processos do teste, um deles num grupo próprio), sem encerrar nada de fora,
// e o caso falha dizendo qual caso travou e por quanto tempo. Sem o prazo, o spawnSync
// esperava o filho para sempre, e o Vitest ficava parado.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, expect, it, onTestFinished } from 'vitest';
import { estaVivo } from '../apoio/processos';
import { apagarPastas, PLAYWRIGHT, rodar } from './rodar-a-guarda';

afterEach(() => {
  apagarPastas();
});

// O teste do Playwright que trava: abre o navegador e dois processos que nunca saem, anota os
// pids do trabalhador e de tudo o que ele abriu e espera para sempre (o --timeout=0 tira o
// tempo de cada teste do Playwright). O --global-timeout é a rede desta prova: sem o prazo do
// rodar(), o Playwright para sozinho em 30 s e o caso falha, em vez de travar o Vitest.
const TRAVA = `${PLAYWRIGHT}
import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

test('trava', async ({ page }) => {
  await page.setContent('<main>trava</main>');
  spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'inherit' });
  // Um servidor num grupo próprio, como o wrangler de tests/apoio/hospedagem.ts: não sai
  // quando o trabalhador sai.
  spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { detached: true, stdio: 'ignore' });
  const processos = execFileSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' })
    .trim()
    .split('\\n')
    .map((linha) => linha.trim().split(/\\s+/).map(Number));
  const abertos: number[] = [];
  const fila = [process.pid];
  while (fila.length > 0) {
    const pai = fila.shift();
    for (const [pid, ppid] of processos)
      if (ppid === pai) {
        abertos.push(pid);
        fila.push(pid);
      }
  }
  writeFileSync(process.env.PIDS_DA_PROVA!, JSON.stringify({ trabalhador: process.pid, abertos }));
  await new Promise(() => {});
});
`;

// Espera o processo sair, até o limite; o que sobrar é encerrado para não ficar na máquina.
function sobrou(pid: number): boolean {
  const limite = Date.now() + 2_000;
  while (estaVivo(pid) && Date.now() < limite)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  if (!estaVivo(pid)) return false;
  process.kill(pid, 'SIGKILL');
  return true;
}

const TEMPO_DO_CASO = 15_000;

it(
  'encerra o Playwright filho que trava, e o que ele abriu, antes do tempo do caso',
  () => {
    // Fora das pastas do apagarPastas(), que o afterEach apaga antes do onTestFinished.
    const pids = join(mkdtempSync(join(tmpdir(), 'meta-pids-')), 'pids.json');
    // Dois processos fora da árvore do Playwright, que o prazo não pode encerrar: um no grupo do
    // Vitest e um num grupo próprio.
    const nunca = ['-e', 'setInterval(() => {}, 1000)'];
    const noGrupoDoVitest = spawn(process.execPath, nunca, { stdio: 'ignore' });
    const deFora = spawn(process.execPath, nunca, { stdio: 'ignore', detached: true });
    onTestFinished(() => {
      noGrupoDoVitest.kill('SIGKILL');
      deFora.kill('SIGKILL');
    });
    // Se uma asserção falhar antes da conferência, o que o Playwright abriu não fica na máquina.
    onTestFinished(() => {
      if (!existsSync(pids)) return;
      const anotados = JSON.parse(readFileSync(pids, 'utf8')) as {
        trabalhador: number;
        abertos: number[];
      };
      for (const pid of [anotados.trabalhador, ...anotados.abertos])
        if (estaVivo(pid)) process.kill(pid, 'SIGKILL');
    });
    onTestFinished(() => rmSync(dirname(pids), { recursive: true, force: true }));
    const inicio = Date.now();

    expect(() =>
      rodar({
        teste: TRAVA,
        argumentos: ['--timeout=0', '--global-timeout=30000'],
        variaveis: { PIDS_DA_PROVA: pids },
      }),
    ).toThrow(
      /o caso ".*encerra o Playwright filho que trava, e o que ele abriu, antes do tempo do caso" travou: rodou \d+,\d s, e o Playwright filho passou do prazo de \d+,\d s e foi encerrado, com o que ele abriu\.\n/,
    );
    expect(Date.now() - inicio).toBeLessThan(TEMPO_DO_CASO);

    const { trabalhador, abertos } = JSON.parse(readFileSync(pids, 'utf8')) as {
      trabalhador: number;
      abertos: number[];
    };
    // O navegador, os processos dele e os dois processos do teste.
    expect(abertos.length).toBeGreaterThan(2);
    expect([trabalhador, ...abertos].filter(sobrou)).toEqual([]);
    expect([estaVivo(Number(noGrupoDoVitest.pid)), estaVivo(Number(deFora.pid))]).toEqual([
      true,
      true,
    ]);
  },
  TEMPO_DO_CASO,
);

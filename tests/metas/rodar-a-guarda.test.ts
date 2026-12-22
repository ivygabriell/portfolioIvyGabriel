// Prova do prazo do rodar() (tests/metas/rodar-a-guarda.ts, issue #135): um Playwright filho
// que trava é encerrado antes do tempo do caso, junto com o que abriu (o trabalhador, o
// navegador e dois processos do teste, um deles num grupo próprio), sem encerrar nada de fora,
// e o caso falha dizendo qual caso travou e por quanto tempo. Sem o prazo, o spawnSync
// esperava o filho para sempre, e o Vitest ficava parado.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, expect, it, onTestFinished } from 'vitest';
import { encerrarSeVivo, estaVivo } from '../apoio/processos';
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
import { tmpdir } from 'node:os';

test('trava', async ({ page }) => {
  await page.setContent('<main>trava</main>');
  spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'inherit' });
  // Um servidor num grupo próprio, como o wrangler de tests/apoio/hospedagem.ts: não sai
  // quando o trabalhador sai.
  spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { detached: true, stdio: 'ignore' });
  // pid, pid do pai e o nome do programa, que pode ter espaços.
  const processos = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,comm='], { encoding: 'utf8' })
    .trim()
    .split('\\n')
    .map((linha) => linha.trim().match(/^(\\d+)\\s+(\\d+)\\s+(.*)$/)!.slice(1));
  const abertos: number[] = [];
  const programas: string[] = [];
  const fila = [process.pid];
  while (fila.length > 0) {
    const pai = fila.shift();
    for (const [pid, ppid, programa] of processos)
      if (Number(ppid) === pai) {
        abertos.push(Number(pid));
        programas.push(programa);
        fila.push(Number(pid));
      }
  }
  // O próprio ps já saiu: o pid dele fica livre e não entra na lista.
  const vivos = abertos.filter((pid) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  });
  writeFileSync(
    process.env.PIDS_DA_PROVA!,
    JSON.stringify({ trabalhador: process.pid, abertos: vivos, programas, temporaria: tmpdir() }),
  );
  await new Promise(() => {});
});
`;

// Espera o processo sair, até o limite; o que sobrar a limpeza do caso encerra.
function sobrou(pid: number): boolean {
  const limite = Date.now() + 2_000;
  while (estaVivo(pid) && Date.now() < limite)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  return estaVivo(pid);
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
    // Se o caso falhar antes da conferência, o que o Playwright abriu não fica na máquina. Se
    // passar, a conferência já viu tudo encerrado, e um pid velho não recebe sinal.
    onTestFinished(({ task }) => {
      if (task.result?.state === 'fail' && existsSync(pids)) {
        const anotados = JSON.parse(readFileSync(pids, 'utf8')) as {
          trabalhador: number;
          abertos: number[];
        };
        for (const pid of [anotados.trabalhador, ...anotados.abertos]) encerrarSeVivo(pid);
      }
      rmSync(dirname(pids), { recursive: true, force: true });
    });
    const inicio = Date.now();

    expect(() =>
      rodar({
        teste: TRAVA,
        argumentos: ['--timeout=0', '--global-timeout=30000'],
        variaveis: { PIDS_DA_PROVA: pids },
      }),
    ).toThrow(
      // O prazo sai do tempo do caso: 15 s menos os 3 s da margem, menos o que já passou.
      /o caso ".*encerra o Playwright filho que trava, e o que ele abriu, antes do tempo do caso" travou: rodou \d+,\d s, e o Playwright filho passou do prazo de 1[12],\d s e foi encerrado, com o que ele abriu\.\n/,
    );
    expect(Date.now() - inicio).toBeLessThan(TEMPO_DO_CASO);

    expect(existsSync(pids), 'o Playwright não chegou a travar antes do prazo').toBe(true);
    const { trabalhador, abertos, programas, temporaria } = JSON.parse(
      readFileSync(pids, 'utf8'),
    ) as { trabalhador: number; abertos: number[]; programas: string[]; temporaria: string };
    // O perfil do navegador, que o SIGKILL não deixa apagar, fica na pasta do caso.
    expect(temporaria).toContain(resolve('test-results/meta-tela-'));
    // O navegador (com os processos dele) e os dois processos do teste.
    expect(
      programas.some((programa) => /chrom|headless/i.test(programa)),
      programas.join(', '),
    ).toBe(true);
    expect(abertos.length).toBeGreaterThan(2);
    expect([trabalhador, ...abertos].filter(sobrou)).toEqual([]);
    expect([estaVivo(Number(noGrupoDoVitest.pid)), estaVivo(Number(deFora.pid))]).toEqual([
      true,
      true,
    ]);
  },
  TEMPO_DO_CASO,
);

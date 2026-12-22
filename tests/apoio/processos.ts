// Se um processo ainda está vivo e como encerrar um grupo inteiro, para os testes que
// conferem o que sobrou de um processo encerrado (tests/metas/lighthouse.test.ts) e para o
// prazo do Playwright filho (tests/metas/rodar-a-guarda.ts).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Como ler o estado do processo no /proc; o teste troca para forçar a corrida. */
export interface LeituraDoProc {
  existe: (caminho: string) => boolean;
  ler: (caminho: string) => string;
}

const DO_SISTEMA: LeituraDoProc = {
  existe: existsSync,
  ler: (caminho) => readFileSync(caminho, 'utf8'),
};

// O sinal leva um instante; um processo encerrado e ainda não recolhido (zumbi, "Z" no /proc
// do Linux) conta como encerrado. No macOS não há /proc: vale só o sinal 0.
export function estaVivo(pid: number, leitura: LeituraDoProc = DO_SISTEMA): boolean {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  const estado = join('/proc', String(pid), 'stat');
  if (!leitura.existe(estado)) return true;
  try {
    return !/ Z /.test(leitura.ler(estado));
  } catch (erro) {
    // O processo sumiu depois do existsSync (issue #134): ENOENT ao abrir o arquivo, ESRCH ao
    // ler. Sumido, está encerrado. Qualquer outro erro sobe.
    const { code } = erro as NodeJS.ErrnoException;
    if (code === 'ENOENT' || code === 'ESRCH') return false;
    throw erro;
  }
}

/** Os processos da máquina, como o ps os lista: pid, pid do pai e grupo. */
function listarProcessos(): [number, number, number][] {
  return execFileSync('ps', ['-A', '-o', 'pid=,ppid=,pgid='], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .map((linha) => linha.trim().split(/\s+/).map(Number) as [number, number, number]);
}

// ESRCH: já saiu. EPERM: no macOS, um zumbi, que não recebe sinal.
function sinalizar(alvo: number): void {
  try {
    process.kill(alvo, 'SIGKILL');
  } catch (erro) {
    const { code } = erro as NodeJS.ErrnoException;
    if (code !== 'ESRCH' && code !== 'EPERM') throw erro;
  }
}

/**
 * Encerra o grupo de um processo aberto com detached e tudo o que os processos dele abriram,
 * inclusive o que abriu um grupo próprio (o Playwright abre assim cada navegador, com os
 * processos dele). Chame enquanto algum processo do grupo ainda vive: o pai de um órfão
 * vira outro, e o elo se perde. Devolve os pids encontrados que ainda vivem depois de
 * limiteMs.
 */
export function encerrarArvore(grupo: number, limiteMs = 2_000): number[] {
  const processos = listarProcessos();
  const arvore = new Set(processos.filter(([, , pgid]) => pgid === grupo).map(([pid]) => pid));
  for (let cresceu = true; cresceu;) {
    cresceu = false;
    for (const [pid, ppid] of processos)
      if (arvore.has(ppid) && !arvore.has(pid)) {
        arvore.add(pid);
        cresceu = true;
      }
  }
  // Só os grupos que nasceram na árvore (o líder está nela), nunca um grupo de fora.
  const lideres = processos.filter(([pid, , pgid]) => pid === pgid && arvore.has(pid));
  sinalizar(-grupo);
  for (const [pid] of lideres) sinalizar(-pid);
  const limite = Date.now() + limiteMs;
  const vivos = () => [...arvore].filter((pid) => estaVivo(pid));
  while (vivos().length > 0 && Date.now() < limite) esperar(50);
  return vivos();
}

function esperar(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

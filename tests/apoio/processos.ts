// Se um processo ainda está vivo, como encerrar uma árvore de processos inteira e o vigia que
// dá prazo a um comando, para os testes que conferem o que sobrou de um processo encerrado
// (tests/metas/lighthouse.test.ts) e para o Playwright filho da guarda da tela
// (tests/metas/rodar-a-guarda.ts). O vigia roda num processo próprio, que o Node abre direto
// deste arquivo (sem os tipos): aqui só cabe TypeScript que o Node sabe apagar.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { constants } from 'node:os';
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
// do Linux) conta como encerrado. Sem /proc (macOS), vale só o sinal 0.
export function estaVivo(pid: number, leitura: LeituraDoProc = DO_SISTEMA): boolean {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  if (!leitura.existe('/proc/self/stat')) return true;
  let estado: string;
  try {
    estado = leitura.ler(join('/proc', String(pid), 'stat'));
  } catch (erro) {
    // O processo saiu depois do sinal 0 (issue #134): ENOENT ao abrir o arquivo, ESRCH ao
    // ler. Saiu, está encerrado. Qualquer outro erro sobe.
    const { code } = erro as NodeJS.ErrnoException;
    if (code === 'ENOENT' || code === 'ESRCH') return false;
    throw erro;
  }
  // O estado vem depois do nome, que fica entre parênteses e pode ter espaço e parêntese.
  return estado.slice(estado.lastIndexOf(')') + 2)[0] !== 'Z';
}

/** Os processos da máquina, como o ps os lista: pid, pid do pai e grupo. */
function listarProcessos(): [number, number, number][] {
  return execFileSync('ps', ['-A', '-o', 'pid=,ppid=,pgid='], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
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

function esperar(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Encerra o grupo de um processo aberto com detached e tudo o que os processos dele abriram,
 * inclusive o que abriu um grupo próprio (o Playwright abre assim cada navegador; um teste
 * pode abrir assim um servidor). Chame com o líder do grupo ainda vivo: o pai de um órfão
 * vira outro, e o elo se perde. Devolve os pids da árvore que ainda vivem depois de limiteMs.
 */
export function encerrarArvore(grupo: number, limiteMs = 2_000): number[] {
  // O grupo 0 é o de quem chama, e o 1 é o do sistema.
  if (!Number.isInteger(grupo) || grupo <= 1)
    throw new Error(`encerrarArvore: grupo inválido (${grupo}).`);
  let processos: [number, number, number][] = [];
  try {
    processos = listarProcessos();
  } catch (erro) {
    // Sem a lista, encerra ao menos o grupo, e o erro aparece na saída.
    console.error(
      `encerrarArvore: o ps falhou (${String(erro)}); só o grupo ${grupo} recebe o sinal.`,
    );
  }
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
  const lideres = processos.filter(
    ([pid, , pgid]) => pid === pgid && pid !== grupo && arvore.has(pid),
  );
  sinalizar(-grupo);
  for (const [pid] of lideres) sinalizar(-pid);
  // Um filho de quem chama, encerrado, fica como zumbi até quem chama o recolher, o que não
  // acontece durante esta espera síncrona: com o SIGKILL, que não se ignora, ele conta como
  // encerrado.
  const filhos = new Set(processos.filter(([, ppid]) => ppid === process.pid).map(([pid]) => pid));
  const limite = Date.now() + limiteMs;
  const vivos = () => [...arvore].filter((pid) => !filhos.has(pid) && estaVivo(pid));
  while (vivos().length > 0 && Date.now() < limite) esperar(50);
  return vivos();
}

export interface Vigia {
  comando: string;
  argumentos: string[];
  /** Em ms; null quando não há prazo. */
  prazo: number | null;
  /** O arquivo que o vigia escreve quando o prazo vence, com os pids que sobraram. */
  marca: string;
  /** O arquivo onde o vigia anota o pid do comando, para quem o abriu encerrar a árvore se o
   * próprio vigia falhar. */
  anotacao: string;
}

// O código de saída do vigia quando o prazo vence, o mesmo do timeout do coreutils.
export const PRAZO_VENCIDO = 124;

/**
 * Roda o comando num grupo próprio, com a saída do vigia, e sai com o código dele. Se o prazo
 * vencer, encerra a árvore do comando enquanto ele ainda vive e escreve a marca. Encerra a
 * árvore também quando o comando sai (o que ele deixou para trás), quando o vigia recebe
 * SIGINT, SIGTERM ou SIGHUP e quando quem abriu o vigia sai (o Vitest interrompido).
 */
export function vigiar({ comando, argumentos, prazo, marca, anotacao }: Vigia): void {
  const filho = spawn(comando, argumentos, { stdio: 'inherit', detached: true });
  const { pid } = filho;
  if (pid === undefined) throw new Error(`vigia: o comando não abriu (${comando}).`);
  writeFileSync(anotacao, String(pid));
  const pai = process.ppid;
  const sair = (codigo: number) => {
    encerrarArvore(pid);
    process.exit(codigo);
  };
  if (prazo !== null)
    setTimeout(() => {
      writeFileSync(marca, JSON.stringify({ vivos: encerrarArvore(pid) }));
      process.exit(PRAZO_VENCIDO);
    }, prazo);
  setInterval(() => {
    if (process.ppid !== pai) sair(1);
  }, 200);
  for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(sinal, () => sair(1));
  // Encerrado por um sinal, o comando dá 128 mais o número do sinal, como nos shells.
  filho.on('exit', (codigo, sinal) => {
    encerrarArvore(pid);
    process.exit(sinal === null ? (codigo ?? 1) : 128 + constants.signals[sinal]);
  });
}

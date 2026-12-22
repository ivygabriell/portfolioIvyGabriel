// Se um processo ainda está vivo, como encerrar uma árvore de processos inteira e o vigia que
// dá prazo a um comando, para os testes que conferem o que sobrou de um processo encerrado
// (tests/metas/lighthouse.test.ts) e para o Playwright filho da guarda da tela
// (tests/metas/rodar-a-guarda.ts). O vigia roda num processo próprio, que o Node abre direto
// deste arquivo (sem os tipos): aqui só cabe TypeScript que o Node sabe apagar.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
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
// do Linux) conta como encerrado. Sem /proc (macOS), vale só o sinal 0, e um zumbi que o pai
// ainda não recolheu conta como vivo.
export function estaVivo(pid: number, leitura: LeituraDoProc = DO_SISTEMA): boolean {
  // O sinal 0 ao pid 0 vai ao grupo de quem chama, e o 1 é o do sistema: nunca são o processo
  // procurado (um pid lido de um arquivo vazio dá 0).
  if (!Number.isInteger(pid) || pid <= 1) return false;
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
  // O estado vem depois do nome, que fica entre parênteses e pode ter espaço e parêntese. Z é
  // zumbi; X, morto.
  const letra = estado.slice(estado.lastIndexOf(')') + 2)[0];
  return letra !== 'Z' && letra !== 'X';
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

/** Encerra um processo que um teste abriu, se ainda vive; o pid 0 e o 1 nunca. */
export function encerrarSeVivo(pid: number): void {
  if (estaVivo(pid)) sinalizar(pid);
}

// ESRCH: já saiu. EPERM: o grupo só tem o que não recebe sinal (no macOS, zumbis).
function sinalizar(alvo: number): void {
  try {
    process.kill(alvo, 'SIGKILL');
  } catch (erro) {
    const { code } = erro as NodeJS.ErrnoException;
    if (code !== 'ESRCH' && code !== 'EPERM') throw erro;
  }
}

// ESRCH: o grupo está vazio. EPERM: ainda existe, só com o que não recebe sinal (no macOS,
// zumbis), e a árvore é listada.
function grupoTemProcessos(grupo: number): boolean {
  try {
    process.kill(-grupo, 0);
    return true;
  } catch (erro) {
    const { code } = erro as NodeJS.ErrnoException;
    if (code === 'ESRCH') return false;
    if (code === 'EPERM') return true;
    throw erro;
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
  // Sem ninguém no grupo, nada da árvore ficou ligado a ele: não há o que listar (o caminho
  // normal, depois que o comando saiu, poupa o ps).
  if (!grupoTemProcessos(grupo)) return [];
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
  /** O instante (Date.now()) em que o prazo vence; null quando não há prazo. */
  limite: number | null;
  /** O arquivo do registro, que o vigia reescreve inteiro a cada passo (ver Registro). */
  registro: string;
}

/**
 * O que o vigia registra: o pid do comando assim que ele abre; depois, o código com que o
 * comando saiu (null quando saiu por um sinal) ou, se o prazo venceu, os pids que sobraram.
 * Sem código nem prazo vencido, o vigia falhou no meio, e quem o abriu encerra a árvore.
 */
export interface Registro {
  pid: number;
  codigo?: number | null;
  vivos?: number[];
}

// Escreve num arquivo ao lado e renomeia: quem lê nunca vê o registro pela metade.
function registrar(caminho: string, registro: Registro): void {
  writeFileSync(`${caminho}.novo`, JSON.stringify(registro));
  renameSync(`${caminho}.novo`, caminho);
}

/**
 * Roda o comando num grupo próprio, com a saída do vigia. Se o prazo vencer, encerra a árvore
 * do comando enquanto ele ainda vive e registra o que sobrou. Encerra a árvore também quando o
 * comando sai (o que ele deixou no grupo), quando o vigia recebe SIGINT, SIGTERM ou SIGHUP e
 * quando quem abriu o vigia sai (o Vitest interrompido).
 */
export function vigiar({ comando, argumentos, limite, registro }: Vigia): void {
  const filho = spawn(comando, argumentos, { stdio: 'inherit', detached: true });
  const { pid } = filho;
  if (pid === undefined) throw new Error(`vigia: o comando não abriu (${comando}).`);
  registrar(registro, { pid });
  const pai = process.ppid;
  const sair = (codigo: number) => {
    encerrarArvore(pid);
    process.exit(codigo);
  };
  if (limite !== null)
    setTimeout(() => {
      // O comando saiu no mesmo instante: o "exit" dele, na fila, registra o código.
      if (filho.exitCode !== null || filho.signalCode !== null) return;
      registrar(registro, { pid, vivos: encerrarArvore(pid, 1_500) });
      process.exit(0);
    }, limite - Date.now());
  setInterval(() => {
    if (process.ppid !== pai) sair(1);
  }, 200);
  for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const)
    process.on(sinal, () => sair(128 + constants.signals[sinal]));
  filho.on('exit', (codigo, sinal) => {
    encerrarArvore(pid);
    registrar(registro, { pid, codigo: sinal === null ? codigo : null });
    process.exit(0);
  });
}

// Se um processo ainda está vivo, para os testes que conferem o que sobrou de um processo
// encerrado (tests/metas/lighthouse.test.ts).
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
  return !(leitura.existe(estado) && / Z /.test(leitura.ler(estado)));
}

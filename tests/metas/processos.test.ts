// Prova do estaVivo (tests/apoio/processos.ts), que os testes de metas usam para conferir que
// nada sobrou de um processo encerrado. No Linux, o processo pode sumir entre o existsSync e a
// leitura do /proc/<pid>/stat (issue #134): sumido, ele está encerrado. Não há /proc no
// macOS, então a leitura entra como parâmetro e cada caso força a corrida. O processo é o do
// próprio teste, que está vivo para o sinal 0.
import { describe, expect, it } from 'vitest';
import { estaVivo } from '../apoio/processos';

function erroDoSistema(code: string): NodeJS.ErrnoException {
  return Object.assign(new Error(`${code}: /proc/<pid>/stat`), { code });
}

describe('estaVivo', () => {
  it('controle: vivo quando o /proc mostra o processo rodando', () => {
    const leitura = { existe: () => true, ler: () => '1 (node) S 1 1 1' };

    expect(estaVivo(process.pid, leitura)).toBe(true);
  });

  it('encerrado quando o /proc mostra um zumbi', () => {
    const leitura = { existe: () => true, ler: () => '1 (node) Z 1 1 1' };

    expect(estaVivo(process.pid, leitura)).toBe(false);
  });

  it('encerrado quando o /proc mostra um morto (X)', () => {
    const leitura = { existe: () => true, ler: () => '1 (node) X 1 1 1' };

    expect(estaVivo(process.pid, leitura)).toBe(false);
  });

  it('o pid 0 nunca conta como vivo (o sinal 0 a ele vai ao grupo de quem chama)', () => {
    expect(estaVivo(0)).toBe(false);
  });

  it('o pid 1 nunca conta como vivo (é o do sistema)', () => {
    expect(estaVivo(1)).toBe(false);
  });

  it('vivo quando o nome do processo tem parênteses e " Z "', () => {
    const leitura = { existe: () => true, ler: () => '1 (a) Z (b) S 1 1 1' };

    expect(estaVivo(process.pid, leitura)).toBe(true);
  });

  it('vivo quando o nome do processo tem " Z "', () => {
    const leitura = { existe: () => true, ler: () => '1 (a Z b) S 1 1 1' };

    expect(estaVivo(process.pid, leitura)).toBe(true);
  });

  it('vivo sem /proc (macOS), só pelo sinal 0', () => {
    const leitura = {
      existe: () => false,
      ler: (): string => {
        throw new Error('sem /proc, a leitura não acontece');
      },
    };

    expect(estaVivo(process.pid, leitura)).toBe(true);
  });

  it('encerrado quando o processo some entre o sinal 0 e a abertura (ENOENT)', () => {
    const leitura = {
      // Há /proc, mas o arquivo do processo já sumiu.
      existe: (caminho: string) => caminho === '/proc/self/stat',
      ler: (): string => {
        throw erroDoSistema('ENOENT');
      },
    };

    expect(estaVivo(process.pid, leitura)).toBe(false);
  });

  it('encerrado quando o processo some entre a abertura e a leitura (ESRCH)', () => {
    const leitura = {
      existe: () => true,
      ler: (): string => {
        throw erroDoSistema('ESRCH');
      },
    };

    expect(estaVivo(process.pid, leitura)).toBe(false);
  });

  it('deixa subir qualquer outro erro da leitura', () => {
    const leitura = {
      existe: () => true,
      ler: (): string => {
        throw erroDoSistema('EACCES');
      },
    };

    expect(() => estaVivo(process.pid, leitura)).toThrow('EACCES: /proc/<pid>/stat');
  });

  it('encerrado quando o sinal 0 não acha o processo', () => {
    // Um pid que não existe: o maior que o Linux e o macOS dão fica bem abaixo deste.
    expect(estaVivo(2 ** 30)).toBe(false);
  });
});

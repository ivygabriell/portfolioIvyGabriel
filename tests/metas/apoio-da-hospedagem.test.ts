// Prova de que o servidor dos testes não fica preso: quando o wrangler dev não abre, ou
// demora demais, o teste falha com o motivo e nenhum processo sobra.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { servir } from '../apoio/hospedagem';
import { copiarProjeto, type Projeto } from '../apoio/projeto';

let projeto: Projeto;
let grupo: number;

const guardarGrupo = (pid: number) => {
  grupo = pid;
};

// Os processos do grupo do wrangler, que incluem o workerd.
function processosVivos(): string {
  return spawnSync('pgrep', ['-g', String(grupo)], { encoding: 'utf8' }).stdout.trim();
}

beforeEach(() => {
  projeto = copiarProjeto();
  mkdirSync(join(projeto.raiz, 'dist'));
  projeto.escrever('dist/index.html', '<main>a</main>');
});

afterEach(() => projeto.remover());

it('controle: aberto tem processos, e fechado não tem nenhum', async () => {
  const hospedagem = await servir(projeto.raiz, { aoIniciar: guardarGrupo });
  expect((await hospedagem.pedir('/')).codigo).toBe(200);
  expect(processosVivos()).not.toBe('');

  await hospedagem.fechar();

  expect(processosVivos()).toBe('');
});

it('falha com o motivo e encerra quando o wrangler sai antes de abrir', async () => {
  projeto.escrever('wrangler.jsonc', '{ "assets": ');

  await expect(servir(projeto.raiz, { aoIniciar: guardarGrupo })).rejects.toThrow(
    'encerrou antes de ficar pronto',
  );
  expect(processosVivos()).toBe('');
});

it('falha com o motivo e encerra quando o tempo acaba', async () => {
  await expect(servir(projeto.raiz, { aoIniciar: guardarGrupo, limiteMs: 300 })).rejects.toThrow(
    'não ficou pronto a tempo',
  );
  expect(processosVivos()).toBe('');
});

it('fecha o que sobrou quando o wrangler morre sozinho', async () => {
  const hospedagem = await servir(projeto.raiz, { aoIniciar: guardarGrupo });
  process.kill(grupo, 'SIGKILL');
  await vi.waitFor(() => expect(() => process.kill(grupo, 0)).toThrow('ESRCH'));

  await hospedagem.fechar();

  expect(processosVivos()).toBe('');
});

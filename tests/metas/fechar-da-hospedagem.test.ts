// Prova de que o fechar() da hospedagem espera o grupo inteiro do wrangler sair (issue #96).
// No CI, o "close" do wrangler chegou com o workerd ainda como zumbi no grupo, e o teste de
// controle o achou. O falso wrangler abaixo deixa um zumbi no grupo por `demoraMs`: o filho B
// entra no grupo, e o pai A, fora dele, só o recolhe depois que o wrangler morre e a demora
// passa. O zumbi aparece de um jeito em cada sistema: no Linux, o pgrep o lista e o kill o
// conta; no macOS, o pgrep não o lista, e o kill(-grupo, 0) devolve EPERM. Por isso os testes
// afirmam o grupo vazio pelos dois. O A é perl porque o node não tem setpgid.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { servir } from '../apoio/hospedagem';

let raiz: string;
let grupo: number;

const guardarGrupo = (pid: number) => {
  grupo = pid;
};

// Os processos do grupo do wrangler que o pgrep lista.
function processosVivos(): string {
  return spawnSync('pgrep', ['-g', String(grupo)], { encoding: 'utf8' }).stdout.trim();
}

// O pai A, com os argumentos grupo, demora em ms e abre (1 ou 0). Sem abrir, o B já é zumbi
// quando o wrangler sai sozinho.
const PAI_QUE_DEMORA = String.raw`
my ($grupo, $demora, $abre) = @ARGV;
pipe(my $leitura, my $escrita) or die "pipe: $!";
my $filho = fork() // die "fork: $!";
if ($filho == 0) {
  close $leitura;
  setpgrp(0, $grupo) or die "setpgrp: $!";
  close $escrita;
  sleep 60;
  exit 0;
}
close $escrita;
<$leitura>;
setpgrp(0, 0) or die "setpgrp: $!";
kill 'KILL', $filho unless $abre;
$| = 1;
print "pronto\n";
<STDIN>;
select(undef, undef, undef, $demora / 1000);
kill 'KILL', $filho;
waitpid($filho, 0);
`;

function criarWrangler({ demoraMs, abre }: { demoraMs: number; abre: boolean }): void {
  raiz = realpathSync(mkdtempSync(join(tmpdir(), 'wrangler-com-zumbi-')));
  const pasta = join(raiz, 'node_modules/wrangler/bin');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(
    join(pasta, 'wrangler.js'),
    `const { spawn } = require('node:child_process');
const argumentos = [String(process.pid), '${demoraMs}', '${abre ? 1 : 0}'];
const pai = spawn('perl', ['-e', ${JSON.stringify(PAI_QUE_DEMORA)}, ...argumentos], {
  stdio: ['pipe', 'pipe', 'ignore'],
});
pai.stdout.on('data', () => {
  if (${abre}) console.log('Ready on http://127.0.0.1:1');
  else process.exit(1);
});
// Fica vivo até o SIGKILL do fechar(), ou 60 s se o teste for interrompido antes.
setTimeout(() => process.exit(), 60_000);
`,
  );
}

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

it('fechar espera o zumbi do grupo ser recolhido', async () => {
  criarWrangler({ demoraMs: 1000, abre: true });
  const hospedagem = await servir(raiz, { aoIniciar: guardarGrupo });
  const inicio = Date.now();

  await hospedagem.fechar();

  // Controle: o zumbi existiu, e o fechar() esperou o pai recolhê-lo.
  expect(Date.now() - inicio).toBeGreaterThanOrEqual(900);
  expect(processosVivos()).toBe('');
  expect(() => process.kill(-grupo, 0)).toThrow('ESRCH');
});

it('falha com o motivo e espera o zumbi quando o wrangler sai antes de abrir', async () => {
  criarWrangler({ demoraMs: 1000, abre: false });
  const inicio = Date.now();

  await expect(servir(raiz, { aoIniciar: guardarGrupo })).rejects.toThrow(
    'encerrou antes de ficar pronto',
  );
  // Controle: o zumbi existiu, e o fechar() esperou o pai recolhê-lo.
  expect(Date.now() - inicio).toBeGreaterThanOrEqual(900);
  expect(processosVivos()).toBe('');
  expect(() => process.kill(-grupo, 0)).toThrow('ESRCH');
});

it('fechar falha com o motivo quando o grupo não esvazia a tempo', async () => {
  criarWrangler({ demoraMs: 2000, abre: true });
  const hospedagem = await servir(raiz, { aoIniciar: guardarGrupo, limiteParaFecharMs: 300 });

  await expect(hospedagem.fechar()).rejects.toThrow(
    `wrangler dev: o grupo ${grupo} ainda tinha processos 300 ms depois do SIGKILL.`,
  );
  await vi.waitFor(() => expect(() => process.kill(-grupo, 0)).toThrow('ESRCH'), {
    timeout: 10_000,
    interval: 100,
  });
});

it('mantém o motivo da falha ao abrir quando o grupo também não esvazia', async () => {
  criarWrangler({ demoraMs: 2000, abre: false });

  const falha = servir(raiz, { aoIniciar: guardarGrupo, limiteParaFecharMs: 300 });

  await expect(falha).rejects.toThrow('encerrou antes de ficar pronto');
  await expect(falha).rejects.toThrow('ainda tinha processos 300 ms depois do SIGKILL');
  await vi.waitFor(() => expect(() => process.kill(-grupo, 0)).toThrow('ESRCH'), {
    timeout: 10_000,
    interval: 100,
  });
});

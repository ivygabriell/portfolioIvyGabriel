// Prova de que o fechar() da hospedagem espera o grupo inteiro do wrangler sair (issue #96).
// O "close" do wrangler chega quando a saída dele fecha, e um processo do grupo pode sair só
// depois: no CI (Linux), o workerd fica como zumbi no grupo até o sistema recolhê-lo. Este
// falso wrangler cria o mesmo atraso no Linux e no macOS, onde um zumbi não aparece no grupo:
// um processo de fora do grupo entra nele depois do SIGKILL, só então solta a saída do
// wrangler e sai sozinho `demoraMs` depois. Usa o perl, porque o node não tem setpgid.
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

// Os processos do grupo do wrangler.
function processosVivos(): string {
  return spawnSync('pgrep', ['-g', String(grupo)], { encoding: 'utf8' }).stdout.trim();
}

function criarWranglerQueDemora(demoraMs: number): void {
  raiz = realpathSync(mkdtempSync(join(tmpdir(), 'wrangler-que-demora-')));
  const pasta = join(raiz, 'node_modules/wrangler/bin');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(
    join(pasta, 'wrangler.js'),
    `const { spawn } = require('node:child_process');
const grupo = process.pid;
// A: um grupo próprio. B: filho de A, no grupo do wrangler; o zumbi dele mantém o grupo
// existindo depois do SIGKILL, para A poder entrar nele.
const atrasado = \`
  setpgrp(0, 0) or die "setpgrp: $!";
  pipe(my $leitura, my $escrita) or die "pipe: $!";
  my $filho = fork() // die "fork: $!";
  if ($filho == 0) {
    close $leitura;
    setpgrp(0, \${grupo}) or die "setpgrp: $!";
    close $escrita;
    sleep 60;
    exit 0;
  }
  close $escrita;
  <$leitura>;
  $| = 1;
  print "Ready on http://127.0.0.1:1\\\\n";
  <STDIN>;
  setpgrp(0, \${grupo}) or die "setpgrp: $!";
  close STDOUT;
  close STDERR;
  select(undef, undef, undef, ${demoraMs / 1000});
  kill 'KILL', $filho;
  waitpid($filho, 0);
\`;
spawn('perl', ['-e', atrasado], { stdio: ['pipe', 'inherit', 'inherit'] });
setInterval(() => {}, 1000);
`,
  );
}

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

it('fechar espera o processo do grupo que sai depois da saída do wrangler fechar', async () => {
  criarWranglerQueDemora(1000);
  const hospedagem = await servir(raiz, { aoIniciar: guardarGrupo });

  await hospedagem.fechar();

  expect(processosVivos()).toBe('');
});

it('fechar falha com o motivo quando o grupo não sai a tempo', async () => {
  criarWranglerQueDemora(3000);
  const hospedagem = await servir(raiz, { aoIniciar: guardarGrupo, limiteParaFecharMs: 300 });

  await expect(hospedagem.fechar()).rejects.toThrow(
    `wrangler dev: o grupo ${grupo} ainda tinha processos 300 ms depois do SIGKILL.`,
  );
  await vi.waitFor(() => expect(processosVivos()).toBe(''), { timeout: 10_000, interval: 100 });
});

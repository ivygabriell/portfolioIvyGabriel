// O servidor do Lighthouse CI: roda o "npm run servir" na porta pedida e só deixa a coleta
// medir depois da linha "Ready on" dele. O lhci mede mesmo quando o servidor não fica pronto
// a tempo (só avisa) e aceita um servidor que sai com zero antes da linha; por isso, aqui:
// - o servidor que sai antes do "Ready on", com qualquer código, faz este script sair com 2,
//   e a coleta falha sem medir;
// - o servidor que não fica pronto em 25 s (o lhci espera 30 s) é encerrado, e este script
//   sai com 2.
// O servidor roda num grupo de processos próprio, e encerrar é encerrar o grupo inteiro: no
// Linux, o sh do "npm run" não repassa o sinal, e o wrangler sobraria vivo. O lhci encerra
// este script no fim; o script encerra o grupo junto.
// Uso: node scripts/servidor-do-lighthouse.mjs <porta>
import { spawn } from 'node:child_process';
import process from 'node:process';

const PRONTO = /Ready on/i;
// Menor que o startServerReadyTimeout do lighthouserc.mjs (30 s).
const ESPERA_MAXIMA = 25_000;

/**
 * Sai com o código, depois de escrever o motivo (no macOS, a escrita num pipe é assíncrona).
 * @param {number} codigo
 * @param {string} [motivo]
 */
function sair(codigo, motivo) {
  if (motivo)
    process.stderr.write(`Servidor do Lighthouse: ${motivo}.\n`, () => process.exit(codigo));
  else process.exit(codigo);
}

const porta = process.argv[2] ?? '';
if (!/^[1-9][0-9]{3,4}$/.test(porta) || Number(porta) > 65_535)
  sair(2, `"${porta}" não é uma porta`);
else servir(porta);

/** @param {string} porta */
function servir(porta) {
  // Para os testes, uma espera menor; nunca maior que a do lhci.
  const pedida = Number(process.env.ESPERA_DO_SERVIDOR);
  const espera = pedida > 0 ? Math.min(pedida, ESPERA_MAXIMA) : ESPERA_MAXIMA;
  // Sem as palavras do padrão do lhci, que leria esta linha como o servidor pronto.
  process.stderr.write(`Servidor do Lighthouse: espera até ${espera / 1000} s.\n`);
  const servidor = spawn(
    'npm',
    ['run', 'servir', '--', '--ip', '127.0.0.1', '--port', porta, '--inspector-port', '0'],
    { stdio: ['ignore', 'pipe', 'pipe'], detached: true },
  );
  let pronto = false;

  /** Encerra o grupo de processos do servidor: o npm e tudo o que ele abriu. */
  const encerrar = () => {
    try {
      if (servidor.pid) process.kill(-servidor.pid, 'SIGTERM');
    } catch (erro) {
      // ESRCH: o grupo já acabou, nada a encerrar.
      if (/** @type {NodeJS.ErrnoException} */ (erro).code !== 'ESRCH') throw erro;
    }
  };

  const prazo = setTimeout(() => {
    encerrar();
    sair(2, `o servidor não ficou pronto em ${espera / 1000} s`);
  }, espera);

  /** @param {NodeJS.WriteStream} saida */
  const repassar = (saida) => (/** @type {Buffer} */ pedaco) => {
    // A linha "Ready on" chega ao lhci só depois de o prazo ser desligado aqui.
    if (!pronto && PRONTO.test(pedaco.toString())) {
      pronto = true;
      clearTimeout(prazo);
    }
    saida.write(pedaco);
  };
  servidor.stdout.on('data', repassar(process.stdout));
  servidor.stderr.on('data', repassar(process.stderr));

  servidor.on('error', (erro) => {
    clearTimeout(prazo);
    sair(2, `o servidor não abriu (${erro.message})`);
  });
  servidor.on('exit', (codigo, sinal) => {
    clearTimeout(prazo);
    // O que o npm abriu e sobrou vai junto.
    encerrar();
    if (pronto) sair(codigo ?? 2);
    else sair(2, `o servidor saiu antes de ficar pronto (código ${codigo ?? sinal})`);
  });

  // Encerrado pelo lhci (ou por quem rodou), encerra o grupo e sai.
  for (const sinal of /** @type {const} */ (['SIGTERM', 'SIGINT', 'SIGHUP']))
    process.on(sinal, () => {
      encerrar();
      sair(0);
    });
}

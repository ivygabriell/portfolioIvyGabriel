// Serve o dist/ de uma cópia do projeto com o wrangler dev, que usa o mesmo código da
// hospedagem para cabeçalhos, redirecionamentos e 404:
// https://github.com/cloudflare/workers-sdk/tree/main/packages/workers-shared/asset-worker
// Não fala com a conta nem com a rede: só com a própria máquina.
import { spawn } from 'node:child_process';
import { request, type IncomingHttpHeaders } from 'node:http';
import { join } from 'node:path';

export interface Resposta {
  codigo: number | undefined;
  cabecalhos: IncomingHttpHeaders;
  corpo: string;
}

export interface Hospedagem {
  /** O endereço do servidor, como http://127.0.0.1:porta, para o navegador. */
  endereco: string;
  pedir: (caminho: string) => Promise<Resposta>;
  fechar: () => Promise<void>;
}

// Encerra o wrangler e o workerd. O workerd pode sobrar depois que o wrangler já saiu, então
// o grupo é encerrado sempre. ESRCH quer dizer que não havia mais nenhum processo nele; EPERM,
// que só havia o que não recebe sinal (no macOS, zumbis; ou um processo de outro usuário), e
// o esperarGrupoVazio decide.
function encerrarGrupo(pid: number): void {
  try {
    process.kill(-pid, 'SIGKILL');
  } catch (erro) {
    const { code } = erro as NodeJS.ErrnoException;
    if (code !== 'ESRCH' && code !== 'EPERM') throw erro;
  }
}

// ESRCH: o grupo está vazio. EPERM: o grupo ainda existe, mas só com o que não recebe sinal
// (no macOS, zumbis; ou um processo de outro usuário).
function grupoTemProcessos(pid: number): boolean {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (erro) {
    const { code } = erro as NodeJS.ErrnoException;
    if (code === 'ESRCH') return false;
    if (code === 'EPERM') return true;
    throw erro;
  }
}

// O "close" do wrangler vem quando a saída dele fecha, e um processo do grupo pode sair só
// depois: o workerd morto fica como zumbi no grupo até o sistema recolhê-lo (issue #96).
async function esperarGrupoVazio(pid: number, limiteMs: number): Promise<void> {
  const prazo = Date.now() + limiteMs;
  while (grupoTemProcessos(pid)) {
    if (Date.now() >= prazo)
      throw new Error(
        `wrangler dev: o grupo ${pid} ainda tinha processos ${limiteMs} ms depois do SIGKILL.`,
      );
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

interface Opcoes {
  limiteMs?: number;
  /** Quanto o fechar() espera o grupo esvaziar depois do SIGKILL. */
  limiteParaFecharMs?: number;
  aoIniciar?: (pid: number) => void;
}

export async function servir(
  raiz: string,
  { limiteMs = 30_000, limiteParaFecharMs = 5_000, aoIniciar }: Opcoes = {},
): Promise<Hospedagem> {
  const wrangler = join(raiz, 'node_modules/wrangler/bin/wrangler.js');
  const processo = spawn(
    process.execPath,
    [wrangler, 'dev', '--ip', '127.0.0.1', '--port', '0', '--inspector-port', '0'],
    {
      cwd: raiz,
      // Um grupo próprio, para o fechar() encerrar também o workerd.
      detached: true,
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: 'false',
        CLOUDFLARE_CF_FETCH_ENABLED: 'false',
        WRANGLER_LOG_PATH: join(raiz, '.wrangler/logs'),
      },
    },
  );
  const { pid } = processo;
  if (pid === undefined) throw new Error('wrangler dev: o processo não abriu.');
  aoIniciar?.(pid);

  // O "close" vem depois que todos os processos do grupo soltam a saída.
  const fim = new Promise<void>((resolve) => processo.once('close', () => resolve()));
  const fechar = async () => {
    encerrarGrupo(pid);
    await fim;
    await esperarGrupoVazio(pid, limiteParaFecharMs);
  };

  let saida = '';
  const aberto = new Promise<string>((resolve, reject) => {
    const falhar = (motivo: string) => reject(new Error(`wrangler dev: ${motivo}\n${saida}`));
    const relogio = setTimeout(() => falhar('não ficou pronto a tempo.'), limiteMs);
    void fim.then(() => {
      clearTimeout(relogio);
      falhar('encerrou antes de ficar pronto.');
    });
    const ler = (pedaco: Buffer) => {
      saida += pedaco.toString();
      const endereco = /Ready on (http:\/\/\S+)/.exec(saida)?.[1];
      if (!endereco) return;
      clearTimeout(relogio);
      resolve(endereco);
    };
    processo.stdout.on('data', ler);
    processo.stderr.on('data', ler);
  });
  const base = await aberto.catch(async (erro: Error) => {
    // Se o grupo também não esvaziar, o erro leva os dois motivos.
    await fechar().catch((erroAoFechar: Error) => {
      throw new Error(`${erro.message}\n${erroAoFechar.message}`, { cause: erro });
    });
    throw erro;
  });

  const { hostname, port } = new URL(base);
  // O fetch arrumaria endereços como //evil.com antes de enviar; o http manda como está.
  const pedir = (caminho: string) =>
    new Promise<Resposta>((resolve, reject) => {
      request({ hostname, port, path: caminho }, (resposta) => {
        let corpo = '';
        resposta.setEncoding('utf8');
        resposta.on('data', (pedaco: string) => (corpo += pedaco));
        resposta.on('end', () =>
          resolve({ codigo: resposta.statusCode, cabecalhos: resposta.headers, corpo }),
        );
      })
        .on('error', reject)
        .end();
    });

  return { endereco: base, pedir, fechar };
}

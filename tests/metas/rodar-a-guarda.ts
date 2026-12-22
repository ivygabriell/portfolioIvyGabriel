// O que as metas da guarda da tela (guarda-da-tela.test.ts e os ciclos 2 e 3) usam para rodar
// o Playwright de verdade sobre um teste escrito numa pasta temporária. São arquivos separados
// para o Vitest rodá-los em paralelo: juntos, num arquivo só, os casos passavam o tempo do
// check:tarefa (CONSTRAINTS.md). O Playwright filho tem prazo, menor que o tempo do caso: se
// travar, é encerrado com o que abriu, e o caso falha dizendo qual travou (issue #135).
import { execFileSync, spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TestRunner } from 'vitest';
import { encerrarArvore, type Registro, type Vigia } from '../apoio/processos';

const CLI = resolve('node_modules/@playwright/test/cli.js');
// O que fica do tempo do caso depois do prazo do Playwright filho: o vigia encerrar o que ele
// abriu (até 2 s), apagar a pasta e conferir a saída.
const MARGEM = 3_000;
const pastas: string[] = [];

/** Uma pasta temporária em test-results/, que o apagarPastas() apaga. */
export function novaPasta(prefixo: string): string {
  mkdirSync('test-results', { recursive: true });
  const pasta = mkdtempSync(resolve(`test-results/${prefixo}`));
  pastas.push(pasta);
  return pasta;
}

/** Apaga as pastas temporárias dos casos que já rodaram (no afterEach de cada arquivo). */
export function apagarPastas(): void {
  for (const pasta of pastas.splice(0)) rmSync(pasta, { recursive: true, force: true });
}

export interface Caso {
  teste: string;
  // O caminho do teste dentro da pasta temporária, que faz de pasta dos testes. O relator só
  // exige a marca da guarda em tela/ e em seguranca/ (os testes de tela).
  arquivo?: string;
  // Outros arquivos da pasta temporária, pelo caminho: apoios que o teste importa.
  apoios?: Record<string, string>;
  // Os projetos do playwright.config.ts que entram, pelo nome; o resto sai.
  projetos?: string[];
  // Um projeto a mais, que não acha nenhum teste.
  projetoVazio?: boolean;
  // Os arquivos que o relator exige em cada projeto (o padrão é o próprio caso).
  obrigatorios?: string[];
  // Argumentos a mais na linha de comando do Playwright.
  argumentos?: string[];
  // Variáveis de ambiente a mais. A origem do site é http://site.test, como se a preparação
  // global tivesse servido a prévia ali: a guarda falha sem as origens do site.
  variaveis?: Record<string, string>;
}

// Roda o Playwright com a configuração do projeto, trocando só a pasta dos testes, a
// preparação global (estes casos não usam os builds: fica só a que exige o relator) e os
// projetos.
export function rodar({
  teste,
  arquivo = 'caso.spec.ts',
  apoios = {},
  projetos = ['chromium-celular'],
  projetoVazio = false,
  obrigatorios = [arquivo],
  argumentos = [],
  variaveis = {},
}: Caso) {
  const pasta = novaPasta('meta-tela-');
  for (const [caminho, conteudo] of Object.entries({ ...apoios, [arquivo]: teste })) {
    mkdirSync(dirname(join(pasta, caminho)), { recursive: true });
    writeFileSync(join(pasta, caminho), conteudo);
  }
  writeFileSync(
    join(pasta, 'playwright.config.ts'),
    `import base from '${resolve('playwright.config.ts')}';
const escolhidos = (base.projects ?? []).filter((p) => ${JSON.stringify(projetos)}.includes(p.name));
export default {
  ...base,
  testDir: '.',
  testMatch: '**/${basename(arquivo)}',
  globalSetup: '${resolve('tests/apoio/relator-presente.ts')}',
  outputDir: './saida',
  reporter: [['list'], ['${resolve('tests/apoio/relator-da-tela.ts')}', { obrigatorios: ${JSON.stringify(obrigatorios)} }]],
  projects: ${projetoVazio} ? [...escolhidos, { name: 'vazio', testMatch: 'nenhum.spec.ts' }] : escolhidos,
};
`,
  );
  const { caso, inicio, limite } = prazoDoCaso();
  // Para a mensagem: o prazo que o Playwright ganhou, contado daqui.
  const prazo = limite === null ? null : limite - Date.now();
  const registro = join(pasta, 'vigia.json');
  const vigia: Vigia = {
    comando: process.execPath,
    argumentos: [CLI, 'test', '-c', join(pasta, 'playwright.config.ts'), ...argumentos],
    // Um instante, e não uma duração: a partida do vigia não come a margem.
    limite,
    registro,
  };
  // A saída em arquivos: com pipes, o spawnSync esperaria um processo que sobrou segurando a
  // saída.
  const saida = openSync(join(pasta, 'saida.txt'), 'w');
  const erros = openSync(join(pasta, 'erros.txt'), 'w');
  // O TMPDIR do Playwright fica na pasta do caso: um navegador encerrado com SIGKILL não apaga
  // o próprio perfil, e o apagarPastas() o leva.
  const temporaria = join(pasta, 'tmp');
  mkdirSync(temporaria);
  let r: ReturnType<typeof spawnSync>;
  try {
    r = spawnSync(process.execPath, ['--input-type=module', '-e', VIGIA, JSON.stringify(vigia)], {
      env: {
        ...process.env,
        CI: '1',
        FORCE_COLOR: '0',
        TELA_ENDERECO_PREVIA: 'http://site.test',
        TMPDIR: temporaria,
        ...variaveis,
      },
      stdio: ['ignore', saida, erros],
      // A rede, se o próprio vigia travar: ele encerra o Playwright no prazo e leva até 2 s.
      timeout: limite === null ? undefined : limite + 2_500 - Date.now(),
      killSignal: 'SIGKILL',
    });
  } finally {
    closeSync(saida);
    closeSync(erros);
  }
  const texto = `${readFileSync(join(pasta, 'saida.txt'), 'utf8')}${readFileSync(join(pasta, 'erros.txt'), 'utf8')}`;
  const { pid, codigo, vivos } = existsSync(registro)
    ? (JSON.parse(readFileSync(registro, 'utf8')) as Registro)
    : ({} as Partial<Registro>);
  if (vivos !== undefined)
    throw new Error(
      `rodar-a-guarda: o caso "${caso}" travou: rodou ${segundos(Date.now() - inicio)} s, e o Playwright filho passou do prazo de ${segundos(prazo ?? 0)} s e foi encerrado, com o que ele abriu.${sobra(vivos)}\n${texto}`,
    );
  if (codigo === undefined) {
    // O vigia não terminou o trabalho (a rede do spawnSync o encerrou, ou ele falhou): a árvore
    // do Playwright fica com quem abriu o vigia.
    const restantes =
      pid !== undefined && aindaEhDoCaso(pid, pasta) ? encerrarArvore(pid, 400) : [];
    const motivo = r.error?.message ?? `saiu com ${r.signal ?? r.status}`;
    throw new Error(
      `rodar-a-guarda: o vigia do caso "${caso}" falhou (${motivo}), depois de ${segundos(Date.now() - inicio)} s.${sobra(restantes)}\n${texto}`,
    );
  }
  return { codigo, saida: texto };
}

// O pid registrado ainda é o Playwright deste caso, ou já saiu. Saído, o número do grupo não
// volta a ser dado enquanto o grupo tiver processos, e o encerrarArvore só age num grupo que
// ainda tem.
function aindaEhDoCaso(pid: number, pasta: string): boolean {
  try {
    return execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' }).includes(
      pasta,
    );
  } catch {
    return true;
  }
}

function sobra(vivos: number[]): string {
  return vivos.length > 0 ? ` Ainda vivos: ${vivos.join(', ')}.` : '';
}

// O vigia roda num processo próprio (tests/apoio/processos.ts): abre o Playwright num grupo
// próprio e, no prazo, encerra a árvore dele enquanto ele ainda vive. O spawnSync encerraria só
// o filho, e o que ele abriu ficaria sem dono.
const VIGIA = `import { vigiar } from ${JSON.stringify(pathToFileURL(resolve('tests/apoio/processos.ts')).href)};
vigiar(JSON.parse(process.argv[1]));`;

// O prazo do Playwright filho é o que resta do tempo do caso, menos a MARGEM (issue #135): o
// Vitest só confere o tempo do caso quando o spawnSync volta. O startTime é marcado antes dos
// beforeEach, e o tempo do Vitest começa depois deles: o prazo sai mais curto, nunca mais
// longo. Um caso sem tempo (0 ou Infinity, como no --testTimeout=0) dá um Playwright sem
// prazo (null).
function prazoDoCaso(): { caso: string; inicio: number; limite: number | null } {
  const teste = TestRunner.getCurrentTest();
  const inicio = teste?.result?.startTime;
  if (teste === undefined || inicio === undefined)
    throw new Error('rodar-a-guarda: o rodar() só roda dentro de um caso do Vitest.');
  if (!(teste.timeout > 0) || !Number.isFinite(teste.timeout))
    return { caso: teste.fullName, inicio, limite: null };
  const limite = inicio + teste.timeout - MARGEM;
  if (limite - Date.now() < 1_000)
    throw new Error(`rodar-a-guarda: o caso "${teste.fullName}" não tem tempo para o Playwright.`);
  return { caso: teste.fullName, inicio, limite };
}

function segundos(ms: number): string {
  return (ms / 1000).toFixed(1).replace('.', ',');
}

export const TELA = `import { test } from '${resolve('tests/apoio/tela.ts')}';`;
export const PLAYWRIGHT = `import { test } from '@playwright/test';`;

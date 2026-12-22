// O que as metas da guarda da tela (guarda-da-tela.test.ts e os ciclos 2 e 3) usam para rodar
// o Playwright de verdade sobre um teste escrito numa pasta temporária. São arquivos separados
// para o Vitest rodá-los em paralelo: juntos, num arquivo só, os casos passavam o tempo do
// check:tarefa (CONSTRAINTS.md). O Playwright filho tem prazo, menor que o tempo do caso: se
// travar, é encerrado com o que abriu, e o caso falha dizendo qual travou (issue #135).
import { spawnSync, type SpawnSyncOptions } from 'node:child_process';
import {
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { TestRunner } from 'vitest';
import { encerrarArvore } from '../apoio/processos';

const CLI = resolve('node_modules/@playwright/test/cli.js');
// O que fica do tempo do caso depois do prazo do Playwright filho: encerrar o que ele abriu
// (até 2 s), apagar a pasta e conferir a saída.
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
  const { caso, prazo } = prazoDoCaso();
  // A saída em arquivos: com pipes, o spawnSync esperaria um processo que sobrou segurando a
  // saída, mesmo depois do prazo.
  const saida = openSync(join(pasta, 'saida.txt'), 'w');
  const erros = openSync(join(pasta, 'erros.txt'), 'w');
  // O detached do spawnSync não está nos tipos nem na documentação, mas o Node o lê (o
  // normalizeSpawnArguments e o SyncProcessRunner::ParseOptions, em src/spawn_sync.cc); o
  // rodar-a-guarda.test.ts falha se ele deixar de valer.
  const opcoes: SpawnSyncOptions & { detached: boolean } = {
    env: {
      ...process.env,
      CI: '1',
      FORCE_COLOR: '0',
      TELA_ENDERECO_PREVIA: 'http://site.test',
      ...variaveis,
    },
    stdio: ['ignore', saida, erros],
    // Um grupo próprio, para o encerrarArvore achar o trabalhador e o que ele abriu.
    detached: true,
    timeout: prazo,
    killSignal: 'SIGKILL',
  };
  const r = spawnSync(
    process.execPath,
    [CLI, 'test', '-c', join(pasta, 'playwright.config.ts'), ...argumentos],
    opcoes,
  );
  closeSync(saida);
  closeSync(erros);
  const texto = `${readFileSync(join(pasta, 'saida.txt'), 'utf8')}${readFileSync(join(pasta, 'erros.txt'), 'utf8')}`;
  if ((r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT') {
    const vivos = encerrarArvore(r.pid);
    const sobra = vivos.length > 0 ? ` Ainda vivos: ${vivos.join(', ')}.` : '';
    throw new Error(
      `rodar-a-guarda: o caso "${caso}" travou: o Playwright filho passou de ${segundos(prazo)} s e foi encerrado, com o que ele abriu.${sobra}\n${texto}`,
    );
  }
  if (r.error) throw r.error;
  return { codigo: r.status, saida: texto };
}

// O prazo do Playwright filho é o que resta do tempo do caso, menos a MARGEM (issue #135): o
// Vitest só confere o tempo do caso quando o spawnSync volta.
function prazoDoCaso(): { caso: string; prazo: number } {
  const teste = TestRunner.getCurrentTest();
  const inicio = teste?.result?.startTime;
  if (teste === undefined || inicio === undefined)
    throw new Error('rodar-a-guarda: o rodar() só roda dentro de um caso do Vitest.');
  const prazo = inicio + teste.timeout - Date.now() - MARGEM;
  if (prazo < 1_000)
    throw new Error(`rodar-a-guarda: o caso "${teste.fullName}" não tem tempo para o Playwright.`);
  return { caso: teste.fullName, prazo };
}

function segundos(ms: number): string {
  return (ms / 1000).toFixed(1).replace('.', ',');
}

export const TELA = `import { test } from '${resolve('tests/apoio/tela.ts')}';`;
export const PLAYWRIGHT = `import { test } from '@playwright/test';`;

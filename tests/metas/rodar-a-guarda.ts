// O que as duas metas da guarda da tela (guarda-da-tela.test.ts e
// guarda-da-tela-ciclo-2.test.ts) usam para rodar o Playwright de verdade sobre um teste
// escrito numa pasta temporária. São dois arquivos para o Vitest rodá-los em paralelo: juntos,
// num arquivo só, os casos passavam o tempo do check:tarefa (CONSTRAINTS.md).
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const CLI = resolve('node_modules/@playwright/test/cli.js');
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
  const r = spawnSync(
    process.execPath,
    [CLI, 'test', '-c', join(pasta, 'playwright.config.ts'), ...argumentos],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        CI: '1',
        FORCE_COLOR: '0',
        TELA_ENDERECO_PREVIA: 'http://site.test',
        ...variaveis,
      },
    },
  );
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

export const TELA = `import { test } from '${resolve('tests/apoio/tela.ts')}';`;
export const PLAYWRIGHT = `import { test } from '@playwright/test';`;

// Apoio dos testes da linha "Segredos" do CONSTRAINTS.md (tests/seguranca/segredos-*.test.ts).
// Os casos ficam divididos em arquivos para o Vitest rodá-los em paralelo (issue #109); cada
// caso roda o scripts/segredos.mjs de verdade, com o gitleaks fixado e o .gitleaks.toml do
// projeto. Numa lista em que só o texto muda, o script roda uma vez, com um arquivo por caso, e
// cada caso confere todos os achados do seu arquivo (issue #113). Num grupo, o código 1 pode vir
// do vizinho. Por isso um caso de cada tipo de achado fica com execução própria, em
// segredos-telefone, segredos-telefone-revisao e segredos-outros: não os agrupe. Mudar este arquivo
// para um teste passar vale como mudar o CONSTRAINTS.md.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { beforeAll } from 'vitest';
import { EMAIL_FORA_DA_LISTA } from '../fixtures/contato';

const SCRIPT = resolve('scripts/segredos.mjs');
export const PERMITIR = ['gitleaks', 'allow'].join(':');
const pastas: string[] = [];

/** Cria uma pasta temporária com os arquivos dados; limparPastas a apaga. */
export function pasta(arquivos: Record<string, string>): string {
  const raiz = mkdtempSync(join(tmpdir(), 'segredos-'));
  pastas.push(raiz);
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
  return raiz;
}

/** Apaga as pastas criadas por pasta(). Quem chama pasta() a chama no afterEach. */
export function limparPastas(): void {
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
}

export function varrer(
  alvo: string,
  extras: string[] = [],
  env: NodeJS.ProcessEnv = process.env,
): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT, 'dir', '--alvo', alvo, ...extras], {
    encoding: 'utf8',
    env,
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

const TEMPO_DE_UM_GRUPO = 60_000;
// Um e-mail que sempre acusa, na segunda linha de cada arquivo. O script não diz quantos
// arquivos leu; o achado desta linha prova que o arquivo de um caso que passa foi lido.
const TESTEMUNHA = `export const lido = '${EMAIL_FORA_DA_LISTA}';\n`;
export const SO_A_TESTEMUNHA = ['email-fora-da-lista:2'];

/**
 * Varre uma vez, antes dos casos, uma pasta com um arquivo para cada texto. Devolve o código, a
 * saída e os achados do arquivo de um caso, como "regra:linha". Sem a testemunha, o código só
 * pode vir dos textos.
 */
export function varrerPorCaso(
  textos: readonly string[],
  arquivo: (i: number) => string,
  { comTestemunha = false } = {},
) {
  let r = { codigo: null as number | null, saida: '' };
  beforeAll(() => {
    const arquivos = textos.map((texto, i) => [
      arquivo(i),
      `export const texto = '${texto}';\n${comTestemunha ? TESTEMUNHA : ''}`,
    ]);
    try {
      r = varrer(pasta(Object.fromEntries(arquivos) as Record<string, string>));
    } finally {
      limparPastas();
    }
  }, TEMPO_DE_UM_GRUPO);
  return {
    codigo: () => r.codigo,
    saida: () => r.saida,
    // 1 se a saída traz algum achado e 0 se não traz. Num grupo que passa, um texto acusado por
    // engano derruba só o seu caso, e um código que não combina com os achados derruba todos.
    codigoPelosAchados: () => (/^ {2}\S+ em \S+:\d+$/m.test(r.saida) ? 1 : 0),
    achados: (i: number) =>
      r.saida
        .split('\n')
        .filter((linha) => linha.includes(` em ${arquivo(i)}:`))
        .map((linha) => linha.trim().replace(` em ${arquivo(i)}:`, ':')),
  };
}

// Um gitleaks falso: sai com o código pedido e, se houver, escreve o relatório e
// uma mensagem no stderr.
export function binarioFalso(codigo: number, relatorio?: string, erro?: string): string {
  const raiz = pasta({});
  const caminho = join(raiz, 'gitleaks-falso');
  const escrita =
    relatorio === undefined
      ? ''
      : `const i = process.argv.indexOf('--report-path');\nrequire('node:fs').writeFileSync(process.argv[i + 1], ${JSON.stringify(relatorio)});\n`;
  const stderr = erro === undefined ? '' : `process.stderr.write(${JSON.stringify(erro)});\n`;
  writeFileSync(caminho, `#!${process.execPath}\n${escrita}${stderr}process.exit(${codigo});\n`);
  chmodSync(caminho, 0o755);
  return caminho;
}

export const MODO_DE_TESTE = { ...process.env, SEGREDOS_ACEITAR_BINARIO_DE_TESTE: '1' };

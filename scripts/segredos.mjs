#!/usr/bin/env node
// Segredos (CONSTRAINTS.md, "Segredos"): roda o gitleaks com o .gitleaks.toml do
// projeto e separa "achou" de erro da ferramenta. Mudar este script para uma
// meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso:
//   node scripts/segredos.mjs dir [--alvo <pasta>]        a árvore de arquivos (padrão: a pasta atual)
//   node scripts/segredos.mjs historico [--base <ref>]    os commits de <ref>..HEAD (padrão: $BASE_DO_DIFF ou origin/main)
//
// Código 0: nenhum achado. Código 1: achou. Código 2: erro (ferramenta, base ausente, intervalo vazio).
// O comentário inline que pede para ignorar uma linha não vale (--ignore-gitleaks-allow), e
// nenhum .gitleaksignore é lido: a pasta de ignorados aponta para uma pasta temporária vazia.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GITLEAKS = join(RAIZ, '.ferramentas', 'gitleaks');
const CONFIG = join(RAIZ, '.gitleaks.toml');
const CODIGO_ACHOU = 10;

class Falha extends Error {}

function opcao(nome, padrao) {
  const args = process.argv.slice(3);
  const i = args.lastIndexOf(nome);
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao;
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

// Roda o gitleaks e devolve os achados do relatório JSON, sem o valor do segredo.
function gitleaks(subcomando, argumentos, cwd) {
  if (!existsSync(GITLEAKS))
    throw new Falha('gitleaks ausente; rode node scripts/instalar-gitleaks.mjs');
  const temporario = mkdtempSync(join(tmpdir(), 'segredos-relatorio-'));
  const relatorio = join(temporario, 'relatorio.json');
  try {
    const r = spawnSync(
      GITLEAKS,
      [
        subcomando,
        ...argumentos,
        '--config',
        CONFIG,
        '--gitleaks-ignore-path',
        temporario,
        '--ignore-gitleaks-allow',
        '--redact',
        '--no-banner',
        '--log-level',
        'error',
        '--exit-code',
        String(CODIGO_ACHOU),
        '--report-format',
        'json',
        '--report-path',
        relatorio,
      ],
      { cwd, encoding: 'utf8' },
    );
    if (r.status === 0) return [];
    if (r.status !== CODIGO_ACHOU)
      throw new Falha(`o gitleaks falhou (código ${r.status ?? r.signal}): ${r.stderr.trim()}`);
    return JSON.parse(readFileSync(relatorio, 'utf8'));
  } finally {
    rmSync(temporario, { recursive: true, force: true });
  }
}

function varrerArquivos() {
  const alvo = resolve(opcao('--alvo', '.'));
  if (!existsSync(alvo)) throw new Falha(`a pasta "${alvo}" não existe.`);
  return { achados: gitleaks('dir', ['.'], alvo), escopo: `arquivos de ${alvo}` };
}

function varrerHistorico() {
  const base = opcao('--base', process.env.BASE_DO_DIFF || 'origin/main');
  try {
    git('rev-parse', '--verify', '--quiet', `${base}^{commit}`);
  } catch {
    throw new Falha(`a base "${base}" não existe; o CI precisa do checkout com fetch-depth: 0.`);
  }
  const commits = Number(git('rev-list', '--count', `${base}..HEAD`));
  if (commits === 0)
    throw new Falha(`o intervalo ${base}..HEAD está vazio; não há commit para varrer.`);
  const achados = gitleaks('git', ['--log-opts', `${base}..HEAD`, '.'], process.cwd());
  return { achados, escopo: `${commits} commit(s) de ${base}..HEAD` };
}

try {
  const modo = process.argv[2];
  const varrer = { dir: varrerArquivos, historico: varrerHistorico }[modo];
  if (!varrer) throw new Falha(`modo desconhecido "${modo ?? ''}"; use dir ou historico.`);
  const { achados, escopo } = varrer();
  if (achados.length === 0) {
    console.log(`Segredos: nenhum achado em ${escopo}.`);
    process.exit(0);
  }
  const linhas = achados.map(
    (a) =>
      `  ${a.RuleID} em ${a.File}:${a.StartLine}${a.Commit ? ` (commit ${a.Commit.slice(0, 7)})` : ''}`,
  );
  console.error(
    `Segredos: ${achados.length} achado(s) em ${escopo}, valores omitidos:\n${linhas.join('\n')}`,
  );
  process.exit(1);
} catch (erro) {
  const motivo = erro instanceof Falha ? erro.message : `erro inesperado: ${erro.message}`;
  console.error(`Segredos: não deu para varrer, ${motivo}`);
  process.exit(2);
}

#!/usr/bin/env node
// Segredos (CONSTRAINTS.md, "Segredos"): roda o gitleaks fixado com o .gitleaks.toml
// do projeto e separa "achou" de erro da ferramenta. Mudar este script para uma
// meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso:
//   node scripts/segredos.mjs dir [--alvo <pasta>]        a árvore de arquivos (padrão: a pasta atual)
//   node scripts/segredos.mjs historico [--base <ref>]    os commits de <ref>..HEAD, com o diff dos
//                                                         merges contra o primeiro pai (padrão:
//                                                         $BASE_DO_DIFF ou origin/main)
//
// Código 0: nenhum achado. Código 1: achou. Código 2: erro (ferramenta, relatório
// inválido, binário diferente do fixado, base ausente, intervalo vazio ou um
// .gitleaksignore na pasta varrida ou no repositório).
//
// - O binário só é usado se a soma SHA-256 for a fixada (scripts/gitleaks-fixado.mjs).
//   Só dentro do Vitest, com SEGREDOS_ACEITAR_BINARIO_DE_TESTE=1, --binario aceita um
//   binário falso, para os testes do caminho de erro.
// - O comentário inline que pede para ignorar uma linha não vale (--ignore-gitleaks-allow).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { BINARIO, RAIZ, motivoParaRecusar } from './gitleaks-fixado.mjs';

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

function binario() {
  const caminho = resolve(opcao('--binario', BINARIO));
  const modoDeTeste =
    process.env.SEGREDOS_ACEITAR_BINARIO_DE_TESTE === '1' && Boolean(process.env.VITEST);
  if (modoDeTeste) {
    console.error(`Segredos: modo de teste do Vitest, usando ${caminho} sem conferir a soma.`);
    return caminho;
  }
  const motivo = motivoParaRecusar(caminho);
  if (motivo) throw new Falha(motivo);
  return caminho;
}

function recusarIgnorados(pasta) {
  if (existsSync(join(pasta, '.gitleaksignore')))
    throw new Falha(
      `${join(pasta, '.gitleaksignore')} existe; o piso não aceita entradas para o gitleaks ignorar.`,
    );
}

// Lê o relatório JSON e confere que combina com o código de saída.
function lerRelatorio(caminho, codigo) {
  if (!existsSync(caminho))
    throw new Falha(`o gitleaks saiu com ${codigo} sem escrever o relatório.`);
  let achados;
  try {
    achados = JSON.parse(readFileSync(caminho, 'utf8'));
  } catch (erro) {
    throw new Falha(`o relatório do gitleaks não é JSON válido: ${erro.message}`);
  }
  if (!Array.isArray(achados)) throw new Falha('o relatório do gitleaks não é uma lista.');
  if (codigo === 0 && achados.length > 0)
    throw new Falha('o gitleaks saiu com 0, mas o relatório traz achados.');
  if (codigo === CODIGO_ACHOU && achados.length === 0)
    throw new Falha('o gitleaks disse que achou, mas o relatório veio vazio.');
  return achados;
}

// Roda o gitleaks e devolve os achados do relatório, sem o valor do segredo.
function gitleaks(subcomando, argumentos, cwd) {
  const executavel = binario();
  const temporario = mkdtempSync(join(tmpdir(), 'segredos-relatorio-'));
  const relatorio = join(temporario, 'relatorio.json');
  try {
    const r = spawnSync(
      executavel,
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
    if (r.error) throw new Falha(`não deu para rodar o gitleaks: ${r.error.message}`);
    if (r.status !== 0 && r.status !== CODIGO_ACHOU)
      throw new Falha(
        `o gitleaks falhou (código ${r.status ?? r.signal}): ${(r.stderr ?? '').trim()}`,
      );
    return lerRelatorio(relatorio, r.status);
  } finally {
    rmSync(temporario, { recursive: true, force: true });
  }
}

function varrerArquivos() {
  const alvo = resolve(opcao('--alvo', '.'));
  if (!existsSync(alvo)) throw new Falha(`a pasta "${alvo}" não existe.`);
  recusarIgnorados(alvo);
  return { achados: gitleaks('dir', ['.'], alvo), escopo: `arquivos de ${alvo}` };
}

function varrerHistorico() {
  const base = opcao('--base', process.env.BASE_DO_DIFF || 'origin/main');
  recusarIgnorados(git('rev-parse', '--show-toplevel'));
  try {
    git('rev-parse', '--verify', '--quiet', `${base}^{commit}`);
  } catch {
    throw new Falha(`a base "${base}" não existe; o CI precisa do checkout com fetch-depth: 0.`);
  }
  const commits = Number(git('rev-list', '--count', `${base}..HEAD`));
  if (commits === 0)
    throw new Falha(`o intervalo ${base}..HEAD está vazio; não há commit para varrer.`);
  // Sem --diff-merges, o git log não mostra o diff dos commits de merge.
  const opcoesDoLog = `--diff-merges=first-parent ${base}..HEAD`;
  const achados = gitleaks('git', ['--log-opts', opcoesDoLog, '.'], process.cwd());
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
      `  ${a.RuleID} em ${a.File}:${a.StartLine}${a.Commit ? ` (commit ${String(a.Commit).slice(0, 7)})` : ''}`,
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

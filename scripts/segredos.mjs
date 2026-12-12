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
// inválido ou com o valor, binário diferente do fixado, base ausente, intervalo
// vazio ou um .gitleaksignore na pasta varrida ou no repositório).
//
// - O binário só é usado se a soma SHA-256 for a fixada (scripts/gitleaks-fixado.mjs).
//   Só dentro do Vitest, com SEGREDOS_ACEITAR_BINARIO_DE_TESTE=1, --binario aceita um
//   binário falso, para os testes do caminho de erro.
// - O comentário inline que pede para ignorar uma linha não vale (--ignore-gitleaks-allow).
// - A saída mostra a regra e o lugar, nunca o valor: o relatório tem de vir com o
//   valor trocado por REDACTED, ou o script falha.
// - Com --log-level error, qualquer texto no stderr do gitleaks é erro, mesmo com
//   código 0 (ele pode sair com 0 depois de um erro do git).
// - No histórico, o diff sai como texto (--text --no-textconv --no-ext-diff), para um
//   .gitattributes com -diff ou binary não esconder o conteúdo. Além do gitleaks:
//   - os caminhos tocados no intervalo não podem estar numa pasta gerada, ser um
//     .gitleaksignore ou um .gitattributes aninhado;
//   - as expressões de contato de scripts/regras-do-piso.mjs passam pelas linhas
//     adicionadas, para cobrir os arquivos que o gitleaks pula por padrão.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { BINARIO, RAIZ, motivoParaRecusar } from './gitleaks-fixado.mjs';
import { contatoNaLinha, motivoNoHistorico } from './regras-do-piso.mjs';

const CONFIG = join(RAIZ, '.gitleaks.toml');
const CODIGO_ACHOU = 10;
const DIFF_COMO_TEXTO = ['--text', '--no-textconv', '--no-ext-diff'];

class Falha extends Error {}

function opcao(nome, padrao) {
  const args = process.argv.slice(3);
  const i = args.lastIndexOf(nome);
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao;
}

function git(...args) {
  return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 1024 * 1024 * 1024,
  });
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

// Lê o relatório JSON e confere que combina com o código de saída e que não traz o valor.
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
  if (achados.some((achado) => achado?.Secret !== 'REDACTED'))
    throw new Falha('o relatório do gitleaks traz o valor; o --redact não foi aplicado.');
  return achados.map((a) => ({
    regra: a.RuleID,
    arquivo: a.File,
    linha: a.StartLine,
    commit: a.Commit,
  }));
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
    const erros = (r.stderr ?? '').trim();
    if (r.status !== 0 && r.status !== CODIGO_ACHOU)
      throw new Falha(`o gitleaks falhou (código ${r.status ?? r.signal}): ${erros}`);
    if (erros) throw new Falha(`o gitleaks escreveu erros: ${erros}`);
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

// Os caminhos tocados no intervalo que não podem estar lá.
function caminhosProibidos(intervalo) {
  const caminhos = git(
    'log',
    '--format=',
    '--name-only',
    '--diff-merges=first-parent',
    '-z',
    intervalo,
  )
    .split('\0')
    .map((caminho) => caminho.trim())
    .filter(Boolean);
  const achados = [];
  for (const caminho of new Set(caminhos)) {
    const motivo = motivoNoHistorico(caminho);
    if (motivo) achados.push({ regra: `caminho-proibido (${motivo})`, arquivo: caminho });
  }
  return achados;
}

// As expressões de contato nas linhas adicionadas de cada commit do intervalo.
function contatoNoHistorico(intervalo) {
  const log = git(
    'log',
    '-p',
    '-U0',
    ...DIFF_COMO_TEXTO,
    '--no-color',
    '--diff-merges=first-parent',
    '--format=commit %H',
    intervalo,
  );
  const achados = [];
  let commit = null;
  let arquivo = null;
  let linha = 0;
  for (const texto of log.split('\n')) {
    if (texto.startsWith('commit ')) {
      commit = texto.slice('commit '.length);
      arquivo = null;
      continue;
    }
    if (texto.startsWith('+++ ')) {
      arquivo = texto === '+++ /dev/null' ? null : texto.slice('+++ b/'.length);
      continue;
    }
    const trecho = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(texto);
    if (trecho) {
      linha = Number(trecho[1]);
      continue;
    }
    if (!arquivo || !texto.startsWith('+')) continue;
    for (const regra of contatoNaLinha(arquivo, texto.slice(1)))
      achados.push({ regra, arquivo, linha, commit });
    linha += 1;
  }
  return achados;
}

function varrerHistorico() {
  const base = opcao('--base', process.env.BASE_DO_DIFF || 'origin/main');
  recusarIgnorados(git('rev-parse', '--show-toplevel').trim());
  try {
    git('rev-parse', '--verify', '--quiet', `${base}^{commit}`);
  } catch {
    throw new Falha(`a base "${base}" não existe; o CI precisa do checkout com fetch-depth: 0.`);
  }
  const commits = Number(git('rev-list', '--count', `${base}..HEAD`).trim());
  if (commits === 0)
    throw new Falha(`o intervalo ${base}..HEAD está vazio; não há commit para varrer.`);
  const intervalo = `${base}..HEAD`;
  // Sem --diff-merges, o git log não mostra o diff dos commits de merge.
  const opcoesDoLog = [...DIFF_COMO_TEXTO, '--diff-merges=first-parent', intervalo].join(' ');
  const achados = [
    ...gitleaks('git', ['--log-opts', opcoesDoLog, '.'], process.cwd()),
    ...caminhosProibidos(intervalo),
    ...contatoNoHistorico(intervalo),
  ];
  return { achados, escopo: `${commits} commit(s) de ${intervalo}` };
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
      `  ${a.regra} em ${a.arquivo}${a.linha ? `:${a.linha}` : ''}${a.commit ? ` (commit ${String(a.commit).slice(0, 7)})` : ''}`,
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

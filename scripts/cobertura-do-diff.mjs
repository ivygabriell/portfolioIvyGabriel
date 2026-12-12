#!/usr/bin/env node
// Cobertura das linhas novas (CONSTRAINTS.md, "Cobertura"): cruza o lcov do Vitest
// com o git diff contra a base e exige pelo menos 80% das linhas novas mensuráveis
// de src/ cobertas (.ts, .tsx, .mts, .cts, .js, .jsx, .mjs e .cjs). O diff sai como
// texto (--text --no-textconv), para um .gitattributes com -diff não esconder linhas.
// O CI roda este script de uma cópia fora do repositório; o typescript vem do
// node_modules ao lado do script ou, na cópia, do projeto. Mudar este script para uma meta passar vale como mudar
// o CONSTRAINTS.md.
//
// Uso: node scripts/cobertura-do-diff.mjs [--base <ref>] [--lcov <arquivo>]
//   --base  o commit de comparação; padrão: $BASE_DO_DIFF ou origin/main
//   --lcov  o relatório; padrão: coverage/lcov.info
//
// Código 0: cobertura suficiente, ou nenhuma linha mensurável nova (com o motivo).
// Código 1: cobertura abaixo do mínimo.
// Código 2: não deu para medir (base ou lcov ausentes, arquivo do diff fora do lcov).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isAbsolute, join, relative, resolve } from 'node:path';

const MINIMO = 80;
const EXTENSOES = ['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs'];
const ARQUIVOS_MEDIDOS = EXTENSOES.map((ext) => `:(glob)src/**/*.${ext}`);

function carregarTypescript() {
  try {
    return createRequire(import.meta.url)('typescript');
  } catch {
    return createRequire(join(process.cwd(), 'package.json'))('typescript');
  }
}

class FalhaDeMedida extends Error {}

function opcao(nome, padrao) {
  const args = process.argv.slice(2);
  const i = args.lastIndexOf(nome);
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao;
}

// core.quotePath=false: caminhos com acento saem como são, e não entre aspas e em octal.
function git(...args) {
  return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function conferirBase(base) {
  try {
    git('rev-parse', '--verify', '--quiet', `${base}^{commit}`);
  } catch {
    throw new FalhaDeMedida(`a base "${base}" não existe neste repositório.`);
  }
}

// Linhas adicionadas por arquivo, do merge-base com a base até a árvore de trabalho.
function linhasNovas(base) {
  const novas = new Map();
  const diff = git(
    'diff',
    '--unified=0',
    '--text',
    '--no-textconv',
    '--no-color',
    '--no-ext-diff',
    '--no-renames',
    '--merge-base',
    base,
    '--',
    ...ARQUIVOS_MEDIDOS,
  );
  let atual = null;
  for (const linha of diff.split('\n')) {
    if (linha.startsWith('+++ ')) {
      atual = linha === '+++ /dev/null' ? null : linha.slice('+++ b/'.length);
      if (atual) novas.set(atual, novas.get(atual) ?? new Set());
      continue;
    }
    const trecho = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(linha);
    if (trecho && atual) {
      const inicio = Number(trecho[1]);
      const quantidade = trecho[2] === undefined ? 1 : Number(trecho[2]);
      for (let n = inicio; n < inicio + quantidade; n += 1) novas.get(atual).add(n);
    }
  }
  // Arquivos novos que ainda não estão no Git contam inteiros (rodada local).
  const foraDoGit = git('ls-files', '--others', '--exclude-standard', '--', ...ARQUIVOS_MEDIDOS)
    .split('\n')
    .filter(Boolean);
  for (const arquivo of foraDoGit) {
    const total = readFileSync(arquivo, 'utf8').split('\n').length;
    novas.set(arquivo, new Set(Array.from({ length: total }, (_, i) => i + 1)));
  }
  for (const arquivo of novas.keys()) if (arquivo.endsWith('.d.ts')) novas.delete(arquivo);
  return novas;
}

// O caminho do lcov relativo à raiz, resolvendo links (no macOS, /var aponta para /private/var).
function caminhoRelativo(arquivo) {
  const absoluto = isAbsolute(arquivo) ? arquivo : resolve(arquivo);
  const real = existsSync(absoluto) ? realpathSync(absoluto) : absoluto;
  return relative(realpathSync(process.cwd()), real);
}

// Execuções por linha, por arquivo relativo à raiz.
function lerLcov(caminho) {
  if (!existsSync(caminho))
    throw new FalhaDeMedida(`o lcov "${caminho}" não existe; rode o vitest run --coverage antes.`);
  const porArquivo = new Map();
  let atual = null;
  for (const linha of readFileSync(caminho, 'utf8').split('\n')) {
    if (linha.startsWith('SF:')) {
      const arquivo = linha.slice(3).trim();
      atual = new Map();
      porArquivo.set(caminhoRelativo(arquivo), atual);
    } else if (linha.startsWith('DA:') && atual) {
      const [numero, vezes] = linha.slice(3).split(',');
      atual.set(Number(numero), Number(vezes));
    } else if (linha.startsWith('end_of_record')) {
      atual = null;
    }
  }
  return porArquivo;
}

// Um arquivo só de tipos não gera código: depois de tirar os tipos, sobra só "export {}".
function soTipos(arquivo) {
  const ts = carregarTypescript();
  const js = ts.transpileModule(readFileSync(arquivo, 'utf8'), {
    compilerOptions: {
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      removeComments: true,
      verbatimModuleSyntax: false,
    },
  }).outputText;
  return js.replace(/export\s*\{\s*\};?/g, '').trim() === '';
}

function medir(base, caminhoLcov) {
  conferirBase(base);
  const novas = linhasNovas(base);
  const lcov = lerLcov(caminhoLcov);
  let mensuraveis = 0;
  let cobertas = 0;
  const descobertas = [];
  for (const [arquivo, linhas] of novas) {
    const execucoes = lcov.get(arquivo);
    if (!execucoes) {
      if (linhas.size === 0 || soTipos(arquivo)) continue;
      throw new FalhaDeMedida(
        `${arquivo} tem linha executável nova e falta no lcov; confira o coverage.include do Vitest.`,
      );
    }
    const semCobertura = [];
    for (const numero of [...linhas].sort((a, b) => a - b)) {
      if (!execucoes.has(numero)) continue;
      mensuraveis += 1;
      if (execucoes.get(numero) > 0) cobertas += 1;
      else semCobertura.push(numero);
    }
    if (semCobertura.length) descobertas.push(`${arquivo}: ${semCobertura.join(', ')}`);
  }
  return { mensuraveis, cobertas, descobertas };
}

const base = opcao('--base', process.env.BASE_DO_DIFF || 'origin/main');
const caminhoLcov = opcao('--lcov', 'coverage/lcov.info');

try {
  const { mensuraveis, cobertas, descobertas } = medir(base, caminhoLcov);
  if (mensuraveis === 0) {
    console.log(
      `Cobertura do diff contra ${base}: passa, porque nenhuma linha mensurável nova em src/ (${EXTENSOES.map((ext) => `.${ext}`).join(', ')}).`,
    );
    process.exit(0);
  }
  const percentual = (cobertas / mensuraveis) * 100;
  const resumo = `Cobertura do diff contra ${base}: ${cobertas} de ${mensuraveis} linhas novas (${percentual.toFixed(1)}%; mínimo ${MINIMO}%).`;
  if (percentual >= MINIMO) {
    console.log(`${resumo} Passa.`);
    process.exit(0);
  }
  console.error(
    `${resumo} Falha. Linhas novas sem cobertura:\n${descobertas.map((d) => `  ${d}`).join('\n')}`,
  );
  process.exit(1);
} catch (erro) {
  const motivo = erro instanceof FalhaDeMedida ? erro.message : `erro inesperado: ${erro.message}`;
  console.error(`Cobertura do diff: não deu para medir, ${motivo}`);
  process.exit(2);
}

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
//     adicionadas, para cobrir os arquivos que o gitleaks pula por padrão. Duas exceções
//     (issue #166), só no pt.pdf e no en.pdf do currículo e só para a regra telefone-br: a
//     caixa da fonte e as larguras das letras são lidas como uma palavra (semMedidasDaFonte).
//     Elas não aceitam telefone nenhum: quem garante o número único é o dados-pessoais.mjs,
//     que lê o texto, os links e os metadados do PDF e não muda com elas.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { git, linhasAdicionadas, mensagem, opcao } from './apoio.mjs';
import { COM_TELEFONE } from './curriculo.mjs';
import { BINARIO, RAIZ, motivoParaRecusar } from './gitleaks-fixado.mjs';
import { contatoNaLinha, motivoNoHistorico } from './regras-do-piso.mjs';

const CONFIG = join(RAIZ, '.gitleaks.toml');
const CODIGO_ACHOU = 10;
// A caixa de uma fonte num PDF, que os programas gravam sem compressão: quatro números, que podem
// ter a forma de um telefone (o Chrome, com Helvetica). Só com os quatro, numa linha só; um a mais,
// um a menos ou outra coisa no meio não casa. Limite: um número escrito dentro deles passa aqui.
const VALOR_DA_CAIXA = '[-+]?[0-9]{1,5}(?:\\.[0-9]{1,6})?';
const CAIXA_DA_FONTE = new RegExp(
  `/FontBBox ?\\[ ?${VALOR_DA_CAIXA}(?: ${VALOR_DA_CAIXA}){3} ?\\]`,
  'g',
);
// As larguras das letras, que o Skia (o Chrome e o Google Docs) também grava sem compressão: a
// lista logo depois de /W ou /Widths, numa linha só, com no máximo listas de números dentro dela.
// Só conta se todo valor tem até quatro dígitos inteiros: um telefone escrito como um número só,
// ou com a metade de cinco dígitos, fica na leitura. Limite: em pedaços menores, passa aqui.
const LARGURAS_DA_FONTE = /\/W(?:idths)? ?(\[(?:[-+0-9. ]|\[[-+0-9. ]*\])*\])/g;
const LARGURA = /^[-+]?[0-9]{1,4}(?:\.[0-9]{1,6})?$/;
const DIFF_COMO_TEXTO = ['--text', '--no-textconv', '--no-ext-diff'];

class Falha extends Error {}

/** @typedef {{ regra: string, arquivo: string, linha?: number, commit?: string | null }} Achado */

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

/** @param {string} pasta */
function recusarIgnorados(pasta) {
  if (existsSync(join(pasta, '.gitleaksignore')))
    throw new Falha(
      `${join(pasta, '.gitleaksignore')} existe; o piso não aceita entradas para o gitleaks ignorar.`,
    );
}

/**
 * Lê o relatório JSON e confere que combina com o código de saída e que não traz o valor.
 * @param {string} caminho
 * @param {number} codigo
 * @returns {Achado[]}
 */
function lerRelatorio(caminho, codigo) {
  if (!existsSync(caminho))
    throw new Falha(`o gitleaks saiu com ${codigo} sem escrever o relatório.`);
  let achados;
  try {
    achados = JSON.parse(readFileSync(caminho, 'utf8'));
  } catch (erro) {
    throw new Falha(`o relatório do gitleaks não é JSON válido: ${mensagem(erro)}`);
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

/**
 * Roda o gitleaks e devolve os achados do relatório, sem o valor do segredo.
 * @param {string} subcomando
 * @param {string[]} argumentos
 * @param {string} cwd
 */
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
  const pasta = opcao('--alvo', '.');
  const alvo = resolve(pasta);
  if (!existsSync(alvo)) throw new Falha(`a pasta "${pasta}" não existe.`);
  recusarIgnorados(alvo);
  return { achados: gitleaks('dir', ['.'], alvo), escopo: `arquivos de "${pasta}"` };
}

/**
 * Os caminhos tocados no intervalo que não podem estar lá.
 * @param {string} intervalo
 */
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
  /** @type {Achado[]} */
  const achados = [];
  for (const caminho of new Set(caminhos)) {
    const motivo = motivoNoHistorico(caminho);
    if (motivo) achados.push({ regra: `caminho-proibido (${motivo})`, arquivo: caminho });
  }
  return achados;
}

/**
 * A linha de um PDF com a caixa da fonte e as larguras das letras trocadas por uma palavra.
 * @param {string} texto
 */
function semMedidasDaFonte(texto) {
  return texto
    .replace(CAIXA_DA_FONTE, ' caixa ')
    .replace(LARGURAS_DA_FONTE, (trecho, /** @type {string} */ lista) =>
      lista
        .split(/[ [\]]+/)
        .filter(Boolean)
        .every((valor) => LARGURA.test(valor))
        ? ' larguras '
        : trecho,
    );
}

/**
 * Se o telefone-br achado numa linha de um currículo está só nas medidas de uma fonte.
 * @param {string} arquivo
 * @param {string} texto
 */
function soNasMedidasDaFonte(arquivo, texto) {
  return (
    COM_TELEFONE.includes(arquivo) &&
    !contatoNaLinha(arquivo, semMedidasDaFonte(texto)).includes('telefone-br')
  );
}

/**
 * As expressões de contato nas linhas adicionadas de cada commit do intervalo.
 * @param {string} intervalo
 */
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
  /** @type {Achado[]} */
  const achados = [];
  for (const { commit, arquivo, linha, texto } of linhasAdicionadas(log))
    for (const regra of contatoNaLinha(arquivo, texto))
      if (regra !== 'telefone-br' || !soNasMedidasDaFonte(arquivo, texto))
        achados.push({ regra, arquivo, linha, commit });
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
  if (modo !== 'dir' && modo !== 'historico')
    throw new Falha(`modo desconhecido "${modo ?? ''}"; use dir ou historico.`);
  const { achados, escopo } = modo === 'dir' ? varrerArquivos() : varrerHistorico();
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
  const motivo = erro instanceof Falha ? erro.message : `erro inesperado: ${mensagem(erro)}`;
  console.error(`Segredos: não deu para varrer, ${motivo}`);
  process.exit(2);
}

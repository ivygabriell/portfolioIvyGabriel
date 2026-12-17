// Apoio comum aos verificadores: o git, as opções da linha de comando e o leitor
// das linhas adicionadas de um diff. Mudar este arquivo para uma meta passar vale
// como mudar o CONSTRAINTS.md.
import { execFileSync } from 'node:child_process';

/**
 * O git com os caminhos como são (sem aspas e octal para acentos) e saída grande.
 * @param {...string} args
 */
export function git(...args) {
  return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 1024 * 1024 * 1024,
  });
}

/**
 * O valor da última ocorrência de `nome` nos argumentos, ou o padrão.
 * @param {string} nome
 * @param {string} padrao
 * @returns {string}
 */
export function opcao(nome, padrao) {
  const args = process.argv.slice(2);
  const i = args.lastIndexOf(nome);
  return (i >= 0 && args[i + 1]) || padrao;
}

/**
 * A mensagem de um erro capturado, que pode não ser um Error.
 * @param {unknown} erro
 */
export function mensagem(erro) {
  return erro instanceof Error ? erro.message : String(erro);
}

/** @type {Record<string, string>} */
const ESCAPES = { a: '\x07', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' };

/**
 * O caminho de um cabeçalho "+++ b/<caminho>": sem a tabulação que o git põe no fim
 * quando o caminho tem espaço, e sem as aspas e os escapes de um caminho especial.
 * @param {string} resto
 */
function caminhoDoCabecalho(resto) {
  if (resto === '/dev/null') return null;
  if (resto.startsWith('"')) {
    /** @type {number[]} */
    const bytes = [];
    for (let i = 1; i < resto.length && resto[i] !== '"'; i += 1) {
      if (resto[i] !== '\\') {
        bytes.push(...Buffer.from(resto.charAt(i)));
        continue;
      }
      const octal = /^[0-7]{3}/.exec(resto.slice(i + 1));
      if (octal) {
        bytes.push(parseInt(octal[0], 8));
        i += 3;
      } else {
        i += 1;
        bytes.push(...Buffer.from(ESCAPES[resto.charAt(i)] ?? resto.charAt(i)));
      }
    }
    return Buffer.from(bytes).toString('utf8').replace(/^b\//, '');
  }
  return resto.replace(/\t$/, '').replace(/^b\//, '');
}

/**
 * As linhas adicionadas de um diff (git diff ou git log -p com --format="commit %H"),
 * com o commit, o arquivo e o número da linha. Os cabeçalhos "--- " e "+++ " só valem
 * entre o "diff --git" e o primeiro "@@" do arquivo: dentro de um trecho, uma linha
 * adicionada com o texto "++ /dev/null" aparece como "+++ /dev/null" e é conteúdo.
 * @param {string} diff
 */
export function* linhasAdicionadas(diff) {
  /** @type {string | null} */
  let commit = null;
  /** @type {string | null} */
  let arquivo = null;
  let noCabecalho = false;
  let linha = 0;
  for (const texto of diff.split('\n')) {
    if (texto.startsWith('commit ')) {
      commit = texto.slice('commit '.length);
      arquivo = null;
      noCabecalho = false;
      continue;
    }
    if (texto.startsWith('diff --git ')) {
      arquivo = null;
      noCabecalho = true;
      continue;
    }
    if (noCabecalho) {
      if (texto.startsWith('+++ ')) arquivo = caminhoDoCabecalho(texto.slice(4));
      if (!texto.startsWith('@@')) continue;
    }
    const trecho = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(texto);
    if (trecho) {
      noCabecalho = false;
      linha = Number(trecho[1]);
      continue;
    }
    if (!arquivo || !texto.startsWith('+')) continue;
    yield { commit, arquivo, linha, texto: texto.slice(1) };
    linha += 1;
  }
}

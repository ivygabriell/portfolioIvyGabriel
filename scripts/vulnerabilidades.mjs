#!/usr/bin/env node
// Dependências (CONSTRAINTS.md): roda o osv-scanner fixado nas dependências de produção e de
// desenvolvimento e barra CVSS 7 ou mais; uma vulnerabilidade sem nota conta como alta.
// Mudar este script para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso: node scripts/vulnerabilidades.mjs [--alvo <pasta>]   (padrão: a pasta atual)
// Código 0: nada com CVSS 7 ou mais. Código 1: achou. Código 2: não deu para medir (rede,
// ferramenta, relatório inválido, pacote do package-lock.json que o osv-scanner não leu,
// controle positivo sem a vulnerabilidade conhecida ou osv-scanner.toml com entradas).
//
// - Antes do projeto, toda execução confere um package-lock.json de controle, com uma
//   vulnerabilidade conhecida: se ela não aparecer, a consulta não está medindo nada.
// - O binário só é usado com a soma SHA-256 fixada. Só dentro do Vitest, com
//   OSV_ACEITAR_BINARIO_DE_TESTE=1, --binario aceita um falso, para os testes dos erros.
// - O osv-scanner.toml fica só com comentários; qualquer entrada falha.
// - O osv-scanner manda à api.osv.dev só o nome e a versão dos pacotes.
// Referências: https://google.github.io/osv-scanner/usage/scan-source
// https://google.github.io/osv-scanner/output/#json e /output/#return-codes
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { mensagem, opcao } from './apoio.mjs';
import { RAIZ } from './gitleaks-fixado.mjs';
import { BINARIO, motivoParaRecusar } from './osv-scanner-fixado.mjs';

const CVSS_QUE_BARRA = 7;
const CONFIG = join(RAIZ, 'osv-scanner.toml');
const CODIGO_ACHOU = 1;

// https://osv.dev/vulnerability/GHSA-xvch-5gv4-984h (CVSS 9.8)
const CONTROLE = { pacote: 'minimist', versao: '1.2.5', id: 'GHSA-xvch-5gv4-984h' };

/**
 * @typedef {{
 *   package: { name: string, version: string },
 *   groups?: Array<{ ids: string[], max_severity?: string }>,
 *   vulnerabilities?: Array<{ id: string }>,
 * }} Pacote
 * @typedef {{ pacote: string, ids: string, nota: number | null }} Vulnerabilidade
 */

function binario() {
  const caminho = resolve(opcao('--binario', BINARIO));
  if (process.env.OSV_ACEITAR_BINARIO_DE_TESTE === '1' && process.env.VITEST) return caminho;
  const motivo = motivoParaRecusar(caminho);
  if (motivo) throw new Error(motivo);
  return caminho;
}

/**
 * Os pacotes que o osv-scanner leu na pasta, cada um com as vulnerabilidades dele.
 * @param {string} pasta
 * @returns {Pacote[]}
 */
function osvScanner(pasta) {
  const r = spawnSync(
    binario(),
    [
      'scan',
      'source',
      '-r',
      pasta,
      '--config',
      CONFIG,
      '--all-packages',
      '--all-vulns',
      '--format',
      'json',
      '--verbosity',
      'error',
    ],
    { encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024 },
  );
  if (r.error) throw new Error(`não deu para rodar o osv-scanner: ${r.error.message}`);
  const erros = r.stderr.trim();
  if (r.status !== 0 && r.status !== CODIGO_ACHOU)
    throw new Error(`o osv-scanner falhou (código ${r.status ?? r.signal}): ${erros}`);
  if (erros) throw new Error(`o osv-scanner escreveu erros: ${erros}`);

  let relatorio;
  try {
    relatorio = JSON.parse(r.stdout);
  } catch (erro) {
    throw new Error(`o relatório do osv-scanner não é JSON válido: ${mensagem(erro)}`, {
      cause: erro,
    });
  }
  if (!Array.isArray(relatorio.results))
    throw new Error('o relatório do osv-scanner veio sem a lista de resultados.');
  /** @type {Pacote[]} */
  const pacotes = relatorio.results.flatMap(
    (/** @type {{ packages: Pacote[] }} */ resultado) => resultado.packages,
  );
  const achou = pacotes.some((pacote) => pacote.vulnerabilities?.length);
  if (achou !== (r.status === CODIGO_ACHOU))
    throw new Error(
      `o osv-scanner saiu com ${r.status}, mas o relatório ${achou ? 'traz' : 'não traz'} vulnerabilidade.`,
    );
  return pacotes;
}

/** @param {string | undefined} texto */
function lerNota(texto) {
  const nota = Number.parseFloat(texto ?? '');
  return Number.isFinite(nota) ? nota : null;
}

/**
 * As vulnerabilidades de um pacote, com a maior nota de cada grupo. Um grupo junta os nomes
 * da mesma vulnerabilidade; a que não está em nenhum grupo fica sem nota.
 * @param {Pacote} pacote
 * @returns {Vulnerabilidade[]}
 */
function vulnerabilidadesDe({ package: { name, version }, groups = [], vulnerabilities = [] }) {
  const pacote = `${name}@${version}`;
  const agrupadas = new Set(groups.flatMap(({ ids }) => ids));
  return [
    ...groups.map(({ ids, max_severity: nota }) => ({
      pacote,
      ids: ids.join(', '),
      nota: lerNota(nota),
    })),
    ...vulnerabilities
      .filter(({ id }) => !agrupadas.has(id))
      .map(({ id }) => ({ pacote, ids: id, nota: null })),
  ];
}

/** @param {Vulnerabilidade} vulnerabilidade */
function ehGrave({ nota }) {
  return nota === null || nota >= CVSS_QUE_BARRA;
}

/**
 * Os pacotes do package-lock.json, como nome@versão.
 * @param {string} pasta
 */
function pacotesDoLock(pasta) {
  /** @type {{ packages?: Record<string, { name?: string, version?: string }> }} */
  const { packages = {} } = JSON.parse(readFileSync(join(pasta, 'package-lock.json'), 'utf8'));
  return Object.entries(packages)
    .filter(([caminho]) => caminho !== '')
    .map(
      ([caminho, { name, version }]) =>
        `${name ?? caminho.slice(caminho.lastIndexOf('node_modules/') + 'node_modules/'.length)}@${version}`,
    );
}

// O osv-scanner.toml fica sem entradas: um [[IgnoredVulns]] ou um [[PackageOverrides]]
// esconderia do projeto uma vulnerabilidade que o controle não cobre. Uma exceção aprovada
// pela pessoa muda também este script.
function conferirConfiguracao() {
  const entradas = readFileSync(CONFIG, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() && !linha.trim().startsWith('#'));
  if (entradas.length > 0)
    throw new Error(
      `o osv-scanner.toml tem ${entradas.length} linha(s) de configuração; ele fica só com comentários.`,
    );
}

function conferirControle() {
  const pasta = mkdtempSync(join(tmpdir(), 'osv-controle-'));
  try {
    const { pacote, versao, id } = CONTROLE;
    writeFileSync(
      join(pasta, 'package-lock.json'),
      JSON.stringify({
        name: 'controle',
        version: '1.0.0',
        lockfileVersion: 3,
        packages: { '': {}, [`node_modules/${pacote}`]: { version: versao } },
      }),
    );
    const achadas = osvScanner(pasta).flatMap(vulnerabilidadesDe);
    if (
      !achadas.some((achada) => achada.ids.includes(id) && achada.nota !== null && ehGrave(achada))
    )
      throw new Error(`o controle falhou: o osv-scanner não acusou ${id} em ${pacote}@${versao}.`);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

/** @param {string} pasta */
function conferirProjeto(pasta) {
  const doLock = pacotesDoLock(pasta);
  if (doLock.length === 0) throw new Error('nenhum pacote no package-lock.json.');
  const lidos = osvScanner(pasta);
  const nomes = new Set(lidos.map((pacote) => `${pacote.package.name}@${pacote.package.version}`));
  const faltam = doLock.filter((pacote) => !nomes.has(pacote));
  if (faltam.length > 0)
    throw new Error(
      `o osv-scanner não leu ${faltam.length} pacote(s) do package-lock.json: ${faltam.slice(0, 5).join(', ')}`,
    );
  const todas = lidos.flatMap(vulnerabilidadesDe);
  const graves = todas.filter(ehGrave);
  return { graves, abaixo: todas.length - graves.length, pacotes: nomes.size };
}

try {
  conferirConfiguracao();
  conferirControle();
  const { graves, abaixo, pacotes } = conferirProjeto(resolve(opcao('--alvo', '.')));
  const lido = `${pacotes} pacote(s), ${abaixo} abaixo de CVSS ${CVSS_QUE_BARRA}, controle acusado`;
  if (graves.length === 0) {
    console.log(`Dependências: nada com CVSS ${CVSS_QUE_BARRA} ou mais (${lido}).`);
  } else {
    const linhas = graves.map(
      ({ pacote, ids, nota }) =>
        `  ${pacote}: ${ids}, ${nota === null ? 'sem nota' : `CVSS ${nota.toFixed(1)}`}`,
    );
    console.error(
      `Dependências: ${graves.length} achado(s) com CVSS ${CVSS_QUE_BARRA} ou mais (${lido}):\n${linhas.join('\n')}`,
    );
    process.exitCode = 1;
  }
} catch (erro) {
  console.error(`Dependências: não deu para conferir, ${mensagem(erro)}`);
  process.exitCode = 2;
}

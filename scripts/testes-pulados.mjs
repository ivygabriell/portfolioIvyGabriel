#!/usr/bin/env node
// Nenhum teste pulado ou isolado (CONSTRAINTS.md, piso), em tempo de execução: lê o
// relatório JSON do Vitest e falha com qualquer teste que não rodou (skipped,
// pending, todo ou disabled). Pega o que o lint não vê: um skip() pelo contexto do
// teste, um describe.serial.only, um skip ou only por um apelido de it.
// Não pega um teste marcado para falhar ("fails"): ele roda, e o relatório o mostra
// como aprovado. Essa marca quem recusa é o eslint.config.mjs, também por apelido.
// Mudar este script para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso: node scripts/testes-pulados.mjs [--relatorio <arquivo>]   (padrão: test-results/vitest.json)
// Código 0: todos rodaram. Código 1: algum não rodou. Código 2: relatório ausente,
// inválido ou sem nenhum teste.
import { existsSync, readFileSync } from 'node:fs';
import { mensagem, opcao } from './apoio.mjs';

const NAO_RODOU = new Set(['skipped', 'pending', 'todo', 'disabled']);

class Falha extends Error {}

/**
 * O que este script lê do relatório JSON do Vitest.
 * @typedef {{ status: string, title: string, fullName?: string }} Teste
 * @typedef {{ name: string, assertionResults?: Teste[] }} Arquivo
 * @typedef {{
 *   numTotalTests?: number,
 *   numPendingTests?: number,
 *   numTodoTests?: number,
 *   testResults?: Arquivo[],
 * }} Relatorio
 */

/**
 * @param {string} caminho
 * @returns {Relatorio}
 */
function ler(caminho) {
  if (!existsSync(caminho))
    throw new Falha(`o relatório "${caminho}" não existe; rode o Vitest com --reporter=json.`);
  try {
    return JSON.parse(readFileSync(caminho, 'utf8'));
  } catch (erro) {
    throw new Falha(`o relatório "${caminho}" não é JSON válido: ${mensagem(erro)}`);
  }
}

try {
  const relatorio = ler(opcao('--relatorio', 'test-results/vitest.json'));
  const resultados = (relatorio.testResults ?? []).flatMap((arquivo) =>
    (arquivo.assertionResults ?? []).map((teste) => ({ ...teste, arquivo: arquivo.name })),
  );
  if (!relatorio.numTotalTests || resultados.length === 0) throw new Falha('nenhum teste rodou.');
  const naoRodaram = resultados.filter((teste) => NAO_RODOU.has(teste.status));
  const contagem = (relatorio.numPendingTests ?? 0) + (relatorio.numTodoTests ?? 0);
  if (naoRodaram.length === 0 && contagem === 0) {
    console.log(`Testes pulados: nenhum; ${resultados.length} teste(s) rodaram.`);
    process.exit(0);
  }
  const linhas = naoRodaram.map((t) => `  ${t.status}: ${t.fullName ?? t.title} (${t.arquivo})`);
  console.error(
    `Testes pulados: ${Math.max(naoRodaram.length, contagem)} teste(s) não rodaram (piso do CONSTRAINTS.md):\n${linhas.join('\n')}`,
  );
  process.exit(1);
} catch (erro) {
  const motivo = erro instanceof Falha ? erro.message : `erro inesperado: ${mensagem(erro)}`;
  console.error(`Testes pulados: não deu para conferir, ${motivo}`);
  process.exit(2);
}

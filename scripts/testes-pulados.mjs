#!/usr/bin/env node
// Nenhum teste pulado ou isolado (CONSTRAINTS.md, piso), em tempo de execução: lê o
// relatório JSON do Vitest e falha com qualquer teste que não rodou (skipped,
// pending, todo ou disabled). Pega o que o lint não vê: um skip() pelo contexto do
// teste, um describe.serial.only, um apelido. Mudar este script para uma meta
// passar vale como mudar o CONSTRAINTS.md.
//
// Uso: node scripts/testes-pulados.mjs [--relatorio <arquivo>]   (padrão: test-results/vitest.json)
// Código 0: todos rodaram. Código 1: algum não rodou. Código 2: relatório ausente,
// inválido ou sem nenhum teste.
import { existsSync, readFileSync } from 'node:fs';

const NAO_RODOU = new Set(['skipped', 'pending', 'todo', 'disabled']);

class Falha extends Error {}

function opcao(nome, padrao) {
  const args = process.argv.slice(2);
  const i = args.lastIndexOf(nome);
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao;
}

function ler(caminho) {
  if (!existsSync(caminho))
    throw new Falha(`o relatório "${caminho}" não existe; rode o Vitest com --reporter=json.`);
  try {
    return JSON.parse(readFileSync(caminho, 'utf8'));
  } catch (erro) {
    throw new Falha(`o relatório "${caminho}" não é JSON válido: ${erro.message}`);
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
  const motivo = erro instanceof Falha ? erro.message : `erro inesperado: ${erro.message}`;
  console.error(`Testes pulados: não deu para conferir, ${motivo}`);
  process.exit(2);
}

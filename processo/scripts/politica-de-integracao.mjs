#!/usr/bin/env node
// Política de integração do projeto (decisão 027 do método).
// Lê processo/aprovacoes.json e decide se um PR segue a regra e se precisa da aprovação da pessoa.
//
// Uso:
//   node processo/scripts/politica-de-integracao.mjs --pr <N> [--resumo]
//   node processo/scripts/politica-de-integracao.mjs --arquivos a,b --trilha Padrão [--resumo]
//
// Saída: JSON (ou markdown com --resumo). Código 0: classificação coerente.
// Código 1: o PR não segue a política. Código 2: uso errado ou falha ao ler o PR.
// O CI roda este arquivo a partir da base do PR, para que um PR não afrouxe a própria checagem.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function sair(codigo, mensagem) {
  if (mensagem) process.stderr.write(`${mensagem}\n`);
  process.exit(codigo);
}

function globParaRegex(glob) {
  let r = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++;
        if (glob[i + 1] === '/') { i++; r += '(?:.*/)?'; } else r += '.*';
      } else r += '[^/]*';
    } else if (c === '?') r += '[^/]';
    else r += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${r}$`);
}

function normalizarTrilha(t) {
  const s = String(t || '').trim().toLowerCase();
  if (s.startsWith('b')) return 'Básico';
  if (s.startsWith('pa')) return 'Padrão';
  if (s.startsWith('pr')) return 'Profundo';
  return null;
}

function trilhaDoCorpo(corpo) {
  const limpo = String(corpo || '').replace(/<!--[\s\S]*?-->/g, '');
  const m = limpo.match(/Impacto e motivo:\s*\**\s*(B[áa]sico|Padr[ãa]o|Profundo)\b/i);
  return m ? normalizarTrilha(m[1]) : null;
}

function avaliar({ arquivos, trilha }, politica) {
  const areas = [];
  for (const [area, globs] of Object.entries(politica.areas_sensiveis || {})) {
    const padroes = globs.map(globParaRegex);
    const tocados = arquivos.filter((a) => padroes.some((p) => p.test(a)));
    if (tocados.length) areas.push({ area, arquivos: tocados });
  }
  const erros = [];
  if (!trilha) erros.push('O PR não declara a trilha. Preencha "Impacto e motivo:" com Básico, Padrão ou Profundo.');
  else if (areas.length && trilha !== 'Profundo')
    erros.push(`O PR toca ${areas.map((a) => a.area).join(', ')} e declara ${trilha}. Área sensível pede Profundo.`);
  const motivos = [];
  if (trilha === 'Profundo') motivos.push('trilha Profundo');
  if (areas.length) motivos.push(`área sensível (${areas.map((a) => a.area).join(', ')})`);
  if (politica.merge_publica === true) motivos.push('o merge publica');
  return { trilha, areas, requer_aprovacao: motivos.length > 0, motivos, erros };
}

function lerPr(numero) {
  const gh = process.env.POLITICA_GH || 'gh';
  const r = spawnSync(gh, ['pr', 'view', String(numero), '--json', 'number,headRefOid,body,files'], { encoding: 'utf8' });
  if (r.status !== 0) sair(2, `Não consegui ler o PR #${numero}: ${(r.stderr || '').trim()}`);
  const dados = JSON.parse(r.stdout);
  return { pr: dados.number, sha: dados.headRefOid, trilha: trilhaDoCorpo(dados.body), arquivos: (dados.files || []).map((f) => f.path) };
}

const args = process.argv.slice(2);
const valor = (nome) => { const i = args.indexOf(nome); return i >= 0 ? args[i + 1] : undefined; };
let politica;
try {
  politica = JSON.parse(readFileSync(join(RAIZ, 'processo', 'aprovacoes.json'), 'utf8'));
} catch (e) {
  sair(2, `Não consegui ler processo/aprovacoes.json: ${e.message}`);
}
let entrada;
if (valor('--pr')) entrada = lerPr(valor('--pr'));
else if (valor('--arquivos') !== undefined) entrada = { pr: null, sha: null, trilha: normalizarTrilha(valor('--trilha')), arquivos: valor('--arquivos').split(',').filter(Boolean) };
else sair(2, 'Uso: politica-de-integracao.mjs --pr <N> | --arquivos a,b --trilha <Básico|Padrão|Profundo> [--resumo]');

const resultado = { pr: entrada.pr, sha: entrada.sha, ...avaliar(entrada, politica) };
if (args.includes('--resumo')) {
  const linhas = [`## Política de integração${resultado.pr ? ` · PR #${resultado.pr}` : ''}`, '', `- Trilha: ${resultado.trilha || 'não declarada'}`];
  linhas.push(`- Áreas sensíveis: ${resultado.areas.length ? resultado.areas.map((a) => `${a.area} (${a.arquivos.join(', ')})`).join('; ') : 'nenhuma'}`);
  linhas.push(`- Aprovação da pessoa: ${resultado.requer_aprovacao ? `necessária (${resultado.motivos.join(', ')})` : 'não necessária'}`);
  for (const e of resultado.erros) linhas.push(`- **Erro:** ${e}`);
  process.stdout.write(`${linhas.join('\n')}\n`);
} else process.stdout.write(`${JSON.stringify(resultado)}\n`);
process.exit(resultado.erros.length ? 1 : 0);

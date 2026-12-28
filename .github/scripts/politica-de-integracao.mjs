#!/usr/bin/env node
// Política de integração do projeto (decisão 027 do método).
// Lê processo/aprovacoes.json e decide se um PR segue a regra e se precisa da aprovação da pessoa.
// Decisão 033: lê também o papel e os cenários do PR e diz quais skills e personas o registro precisa mostrar.
// Decisão 034: só as áreas de "pedem_aprovacao", o merge que publica e a declaração da Lead pedem a pessoa;
// o PR diz isso na linha "Sua aprovação:" e na etiqueta (precisa-da-sua-aprovacao ou lead-integra).
// Decisão 040: mora em .github/scripts/ e lê os papéis e o mapa de cenários de papeis.json, ao lado,
// que o gerador exporta dos harnesses do método (os harnesses não são copiados para o projeto).
// Decisão 041: o PR que fecha uma issue (Closes #N) e só toca os arquivos
// permitidos dela fica coberto pelo plano: o guarda confere que a pessoa aprovou a issue com essa mesma assinatura.
//
// Uso:
//   node .github/scripts/politica-de-integracao.mjs --pr <N> [--resumo]
//   node .github/scripts/politica-de-integracao.mjs --arquivos a,b --trilha Padrão [--papel builder] [--cenarios "A, B"] [--linhas N] [--base producao] [--aprovacao sim|nao] [--etiquetas a,b] [--resumo]
//   node politica-de-integracao.mjs --exportar-papeis <pasta-dos-harnesses>   escreve o papeis.json na saída
//   node .github/scripts/politica-de-integracao.mjs --issue <N>   a assinatura, os arquivos permitidos e o efeito da issue (decisão 041)
//   Testes: node --test .github/scripts/politica-de-integracao.test.mjs
//
// Saída: JSON (ou markdown com --resumo). Código 0: classificação coerente.
// Código 1: o PR não segue a política. Código 2: uso errado ou falha ao ler o PR.
// O CI roda este arquivo a partir da base do PR, para que um PR não afrouxe a própria checagem.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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
  return new RegExp(`^${r}$`, 's');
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

// Decisão 033: o papel e os cenários que o PR declara ("Papel:" e "Cenários:")
function campoDoCorpo(corpo, nome) {
  const limpo = String(corpo || '').replace(/<!--[\s\S]*?-->/g, '');
  const m = limpo.match(new RegExp(`${nome}:\\**\\s*([^\\n·]*)`, 'i'));
  const valor = m ? m[1].replace(/\*/g, '').trim() : '';
  return valor || null;
}

// Decisão 034: "Sua aprovação: precisa | não precisa", no topo do PR
const ETIQUETA_PESSOA = 'precisa-da-sua-aprovacao';
const ETIQUETA_LEAD = 'lead-integra';
function aprovacaoDoCorpo(corpo) {
  const valor = campoDoCorpo(corpo, 'Sua aprova[çc][ãa]o') || '';
  if (/^n[ãa]o\b/i.test(valor)) return false;
  if (/^precisa\b/i.test(valor)) return true;
  return null;
}

const comPrefixo = (s) => (/^(agent-skills|security-audit):/.test(s) ? s : `agent-skills:${s}`);
const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// A linha "**Carregue sempre:**" de um harness
function skillsDoHarness(texto) {
  const linha = texto.split('\n').find((l) => l.includes('**Carregue sempre:**')) || '';
  return [...linha.matchAll(/`((?:agent-skills|security-audit):[a-z0-9-]+)`/g)].map((m) => m[1]);
}

// O mapa de cenários do harness da Builder: o nome em negrito e as skills da segunda coluna
function cenariosDoHarness(texto) {
  const secao = (texto.split('## Mapa de cenários')[1] || '').split('\n## ')[0];
  const mapa = [];
  for (const linha of secao.split('\n')) {
    const m = linha.match(/^\| \*\*([^*]+)\*\*[^|]*\|([^|]*)\|/);
    if (!m) continue;
    const skills = [...m[2].matchAll(/`([a-z0-9-]+)`/g)].map((x) => comPrefixo(x[1]));
    mapa.push({ nome: m[1].trim(), skills: [...new Set(skills)] });
  }
  return mapa;
}

// Decisão 040: o gerador chama --exportar-papeis com a pasta dos harnesses do método
function exportarPapeis(dir) {
  const papeis = {};
  for (const a of readdirSync(dir).filter((x) => x.endsWith('.md') && !x.startsWith('_')).sort())
    papeis[a.slice(0, -3)] = { skills: skillsDoHarness(readFileSync(join(dir, a), 'utf8')) };
  const builder = existsSync(join(dir, 'builder.md')) ? readFileSync(join(dir, 'builder.md'), 'utf8') : '';
  return { origem: 'harnesses do método (modelos/agentes/)', papeis, cenarios: cenariosDoHarness(builder) };
}

let PAPEIS = null;
function papeisJson() {
  if (PAPEIS) return PAPEIS;
  try { PAPEIS = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'papeis.json'), 'utf8')); } catch { PAPEIS = { papeis: {}, cenarios: [] }; }
  return PAPEIS;
}
const papeisDoProjeto = () => Object.keys(papeisJson().papeis || {});
const skillsDoPapel = (papel) => papeisJson().papeis?.[papel]?.skills || [];
const mapaDeCenarios = () => papeisJson().cenarios || [];

// As personas do passo "5. Revisar" do roteiro da tarefa, no núcleo 01 (decisão 042)
function personasDaTrilha(trilha, arquivos, linhas) {
  if (trilha === 'Profundo') return ['code-reviewer', 'test-engineer', 'security-auditor'];
  if (trilha !== 'Padrão') return [];
  const pequeno = arquivos.length <= 2 && linhas !== null && linhas < 50;
  return pequeno ? ['code-reviewer'] : ['code-reviewer', 'test-engineer'];
}

function exigencias({ papel, cenarios, trilha, arquivos, linhas, exigirPapel = true }) {
  const erros = [];
  const papeis = papeisDoProjeto();
  const skills = [];
  const somar = (skill, origem) => { if (!skills.some((s) => s.skill === skill)) skills.push({ skill, origem }); };
  if (!papel && exigirPapel) erros.push(`O PR não declara o papel. Preencha "Papel:" com o harness de quem fez o trabalho: ${papeis.join(', ')}.`);
  else if (papel && !papeis.includes(papel)) erros.push(`O papel "${papel}" não é um papel do método (.github/scripts/papeis.json). Use: ${papeis.join(', ')}.`);
  else if (papel) for (const s of skillsDoPapel(papel)) somar(s, `papel ${papel}`);
  const mapa = mapaDeCenarios();
  const nomes = mapa.map((c) => c.nome).join(', ');
  const declarados = String(cenarios || '').split(/[,;]/).map((c) => c.trim()).filter(Boolean);
  if (['builder', 'lead'].includes(papel) && !declarados.length)
    erros.push(`O PR não declara o cenário. Preencha "Cenários:" com os nomes do mapa de cenários da Builder: ${nomes}.`);
  const validos = [];
  for (const c of declarados) {
    const achado = mapa.find((x) => semAcento(x.nome) === semAcento(c));
    if (!achado) { erros.push(`O cenário "${c}" não está no mapa de cenários da Builder. Use: ${nomes}.`); continue; }
    validos.push(achado.nome);
    for (const s of achado.skills) somar(s, `cenário ${achado.nome}`);
  }
  const personas = personasDaTrilha(trilha, arquivos, linhas).map((p) => ({ skill: `agent-skills:${p}`, origem: `trilha ${trilha}` }));
  const lead = skillsDoPapel('lead').map((skill) => ({ skill, origem: 'a Lead, na sessão que integra' }));
  return { papel: papel || null, cenarios: validos, skills_exigidas: skills, personas_exigidas: personas, skills_da_lead: lead, erros };
}

// Decisão 041: a issue que o PR fecha, a assinatura do texto dela, os arquivos permitidos e se ela declara publicação
function issueDoCorpo(corpo) {
  const m = String(corpo || '').replace(/<!--[\s\S]*?-->/g, '').match(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)\b/i);
  return m ? Number(m[1]) : null;
}

// Ajuste deste projeto: um título repetido é ambíguo. Devolve null, e a issue não cobre nada.
function secaoDaIssue(corpo, titulo) {
  const achadas = String(corpo || '').replace(/\r\n/g, '\n').split(/^###\s+/m).slice(1).filter((p) => semAcento(p.split('\n')[0]).startsWith(semAcento(titulo)));
  if (achadas.length > 1) return null;
  return achadas.length ? achadas[0].split('\n').slice(1).join('\n').trim() : '';
}

const CAMINHO = /^[\p{L}\p{N}_.@*?/+-]+$/u;
const semResposta = (l) => !l || /^_no response_$/i.test(l);
const globsDaSecao = (secao) => secao.split('\n')
  .map((l) => l.replace(/^\s*[-*]\s*/, '').replace(/`/g, '').trim()).filter((l) => !semResposta(l))
  .map((l) => (l.endsWith('/') ? `${l}**` : l));

const assinatura = (corpo) => createHash('sha256').update(String(corpo || '').replace(/\r\n/g, '\n').trim()).digest('hex').slice(0, 16);

function lerIssue(numero) {
  const gh = process.env.POLITICA_GH || 'gh';
  const r = spawnSync(gh, ['issue', 'view', String(numero), '--json', 'number,body,state'], { encoding: 'utf8' });
  if (r.status !== 0) return { issue: Number(numero), falha: `não consegui ler: ${(r.stderr || 'sem resposta').trim()}` };
  let dados;
  try { dados = JSON.parse(r.stdout); } catch { return { issue: Number(numero), falha: 'resposta inválida do gh' }; }
  // Ajuste deste projeto: a issue entregue e fechada não cobre outro PR.
  if (dados.state !== 'OPEN') return { issue: Number(numero), falha: 'a issue não está aberta' };
  // Ajuste deste projeto: a política só vale sobre o que a pessoa vê na página. Na dúvida, a issue não cobre nada.
  if (String(dados.body).includes('<!--')) return { issue: Number(numero), falha: 'a issue tem comentário HTML, que a página esconde' };
  // A issue de tarefa diz "a tarefa"; a de bug, "a correção". As duas listam os arquivos permitidos e os proibidos.
  const secoes = ['a tarefa PODE', 'a correção PODE', 'a tarefa NÃO pode', 'a correção NÃO pode'].map((s) => secaoDaIssue(dados.body, `Arquivos que ${s} tocar`));
  const secaoEfeito = secaoDaIssue(dados.body, 'O merge publica ou faz algo sem volta');
  if ([...secoes, secaoEfeito].includes(null)) return { issue: Number(numero), falha: 'a issue repete o título de uma seção' };
  const [arquivos, proibidos] = [secoes.slice(0, 2), secoes.slice(2)].map((par) => par.flatMap(globsDaSecao));
  const estranha = [...arquivos, ...proibidos].find((l) => !CAMINHO.test(l));
  if (estranha) return { issue: Number(numero), falha: `a lista de arquivos tem uma linha que não é um caminho: ${estranha}` };
  const efeito = secaoEfeito.split('\n')[0].trim();
  if (semResposta(efeito)) return { issue: Number(numero), falha: 'a issue não diz se o merge publica ou faz algo sem volta' };
  return { issue: Number(numero), hash: assinatura(dados.body), arquivos, proibidos, efeito, publica: !/^n[ãa]o\b/i.test(efeito) };
}

function avaliar({ arquivos, trilha, papel, cenarios, linhas = null, exigirPapel = true, aprovacao = null, etiquetas = null, fecha = null, issue = null, base = null, branch = null, deFork = false }, politica) {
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
  // Decisão 034: a trilha diz quanto verificar; só esta lista pede a pessoa. Sem "pedem_aprovacao", vale toda área sensível.
  const pedem = new Set(politica.pedem_aprovacao ?? Object.keys(politica.areas_sensiveis || {}));
  const daPessoa = areas.filter((a) => pedem.has(a.area)).map((a) => a.area);
  const motivos = [];
  if (daPessoa.length) motivos.push(`área que pede a pessoa (${daPessoa.join(', ')})`);
  if (politica.merge_publica === true) motivos.push('o merge publica');
  // Decisão 041: a issue aprovada no plano cobre o que os arquivos pediriam, se o PR ficar dentro dela
  let plano = null;
  if (motivos.length) {
    const desvios = [];
    if (!fecha) desvios.push('sem "Closes #N", o PR não está coberto pelo plano');
    else if (!issue || issue.falha) desvios.push(`a issue #${fecha} não cobre o PR: ${issue?.falha || 'não foi lida'}`);
    else {
      const padroes = issue.arquivos.map(globParaRegex);
      const proibidos = issue.proibidos.map(globParaRegex);
      const fora = arquivos.filter((a) => !padroes.some((p) => p.test(a)) || proibidos.some((p) => p.test(a)));
      if (!issue.arquivos.length) desvios.push(`a issue #${fecha} não lista os arquivos que a tarefa pode tocar`);
      else if (fora.length) desvios.push(`arquivos fora da issue #${fecha} (desvio do plano): ${fora.join(', ')}`);
      if (politica.merge_publica === true && !issue.publica) desvios.push(`o merge publica e a issue #${fecha} não declara a publicação`);
    }
    if (desvios.length) motivos.push(...desvios);
    else { plano = { issue: fecha, hash: issue.hash }; motivos.length = 0; }
  }
  // Ajustes deste projeto, depois da cobertura pelo plano de propósito: a issue aprovada não cobre o que vem
  // abaixo (CLAUDE.md, "Ajustes de aprovação").
  const reservados = (politica.fora_do_plano || []).map(globParaRegex);
  const semCobertura = arquivos.filter((a) => reservados.some((p) => p.test(a)));
  if (semCobertura.length) motivos.push(`arquivos que o plano não cobre (${semCobertura.join(', ')})`);
  if (issue?.publica) motivos.push(`a issue #${fecha} declara publicação ou ação sem volta`);
  // PR para a branch de produção publica o site.
  const publica = Boolean(base) && (politica.bases_que_publicam || []).includes(base);
  if (publica) {
    motivos.push(`o PR publica (base ${base})`);
    // Publicar atinge usuários reais: é Profundo (núcleo 01 do método, "Impacto da tarefa").
    if (trilha && trilha !== 'Profundo') erros.push(`O PR publica (base ${base}) e declara ${trilha}. Publicação pede Profundo.`);
    // Publicar é levar a main, já integrada e revisada, para a produção (SPEC.md, "Publicação e configuração").
    if (branch && branch !== 'main') erros.push(`O PR publica (base ${base}) a partir de ${branch}. Só a main vai para a produção.`);
    if (deFork) erros.push(`O PR publica (base ${base}) a partir de outro repositório. Só a main deste repositório vai para a produção.`);
  }
  if (motivos.length) plano = null;
  const pelosArquivos = [...motivos];
  if (aprovacao === true) motivos.push('a Lead declara no PR que precisa');
  const requer = motivos.length > 0;
  if (etiquetas && aprovacao === null)
    erros.push('O PR não diz se precisa da sua aprovação. Comece a descrição com "**Sua aprovação:** precisa" ou "**Sua aprovação:** não precisa", com o motivo.');
  if (aprovacao === false && pelosArquivos.length)
    erros.push(`O PR diz "Sua aprovação: não precisa", mas ${pelosArquivos.join(' e ')}. Corrija para "precisa".`);
  if (etiquetas) {
    const esperada = requer ? ETIQUETA_PESSOA : ETIQUETA_LEAD;
    const outra = requer ? ETIQUETA_LEAD : ETIQUETA_PESSOA;
    if (!etiquetas.includes(esperada) || etiquetas.includes(outra))
      erros.push(`A etiqueta do PR precisa ser "${esperada}"${etiquetas.includes(outra) ? `, sem "${outra}"` : ''}: gh pr edit <N> --add-label ${esperada}${etiquetas.includes(outra) ? ` --remove-label ${outra}` : ''}`);
  }
  const ex = exigencias({ papel, cenarios, trilha, arquivos, linhas, exigirPapel });
  erros.push(...ex.erros);
  return { trilha, areas, plano, requer_aprovacao: requer, motivos, aprovacao_declarada: aprovacao, etiquetas, ...ex, erros };
}

// Lista todos os arquivos do PR pela API REST, paginada, com o caminho antigo dos renomeados:
// o `gh pr view --json files` para em 100 arquivos e não traz o caminho antigo (issue #6).
// Falha fechada quando a lista não bate com o total que o GitHub informa.
function arquivosDoPr(gh, numero, total) {
  const r = spawnSync(gh, ['api', '--paginate', `repos/{owner}/{repo}/pulls/${numero}/files`, '--jq', '.[] | {f: .filename, p: .previous_filename}'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) sair(2, `Não consegui listar os arquivos do PR #${numero}: ${(r.stderr || '').trim()}`);
  const itens = r.stdout.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  if (!Number.isFinite(total) || itens.length !== total)
    sair(2, `A lista de arquivos do PR #${numero} veio com ${itens.length} de ${total} arquivos. Não classifico um PR incompleto.`);
  return [...new Set(itens.flatMap((i) => (i.p ? [i.f, i.p] : [i.f])))];
}

function lerPr(numero) {
  const gh = process.env.POLITICA_GH || 'gh';
  const r = spawnSync(gh, ['pr', 'view', String(numero), '--json', 'number,headRefOid,headRefName,baseRefName,isCrossRepository,body,changedFiles,additions,deletions,labels'], { encoding: 'utf8' });
  if (r.status !== 0) sair(2, `Não consegui ler o PR #${numero}: ${(r.stderr || '').trim()}`);
  const dados = JSON.parse(r.stdout);
  const linhas = Number.isFinite(dados.additions) ? dados.additions + (dados.deletions || 0) : null;
  return {
    pr: dados.number, sha: dados.headRefOid, branch: dados.headRefName || null, base: dados.baseRefName || null, deFork: dados.isCrossRepository === true, trilha: trilhaDoCorpo(dados.body),
    papel: (campoDoCorpo(dados.body, 'Papel') || '').toLowerCase() || null, cenarios: campoDoCorpo(dados.body, 'Cen[áa]rios'),
    arquivos: arquivosDoPr(gh, dados.number, dados.changedFiles), linhas, fecha: issueDoCorpo(dados.body),
    aprovacao: aprovacaoDoCorpo(dados.body), etiquetas: (dados.labels || []).map((l) => l.name),
  };
}

const args = process.argv.slice(2);
const valor = (nome) => { const i = args.indexOf(nome); return i >= 0 ? args[i + 1] : undefined; };
if (valor('--issue')) {
  const i = lerIssue(valor('--issue'));
  process.stdout.write(`${JSON.stringify(i)}\n`);
  process.exit(i.falha ? 2 : 0);
}
if (valor('--exportar-papeis')) {
  process.stdout.write(`${JSON.stringify(exportarPapeis(valor('--exportar-papeis')), null, 2)}\n`);
  process.exit(0);
}
let politica;
try {
  politica = JSON.parse(readFileSync(join(RAIZ, 'processo', 'aprovacoes.json'), 'utf8'));
} catch (e) {
  sair(2, `Não consegui ler processo/aprovacoes.json: ${e.message}`);
}
if (valor('--aprovacao') !== undefined && !['sim', 'nao'].includes(valor('--aprovacao')))
  sair(2, `--aprovacao aceita sim ou nao, não "${valor('--aprovacao')}".`);
let entrada;
if (valor('--pr')) {
  entrada = lerPr(valor('--pr'));
  if (entrada.fecha) entrada.issue = lerIssue(entrada.fecha);
}
else if (valor('--arquivos') !== undefined)
  entrada = {
    pr: null, sha: null, branch: null, trilha: normalizarTrilha(valor('--trilha')), arquivos: valor('--arquivos').split(',').filter(Boolean),
    papel: (valor('--papel') || '').toLowerCase() || null, cenarios: valor('--cenarios') || null, linhas: valor('--linhas') === undefined ? null : Number(valor('--linhas')),
    // Sem --papel, o modo de arquivos só classifica a trilha e as áreas
    exigirPapel: valor('--papel') !== undefined,
    base: valor('--base') || null,
    // --aprovacao sim|nao simula a linha "Sua aprovação:" do PR; --etiquetas a,b simula as etiquetas
    aprovacao: { sim: true, nao: false }[valor('--aprovacao')] ?? null,
    // Sem --etiquetas, o modo de arquivos não confere a etiqueta
    etiquetas: valor('--etiquetas') !== undefined ? valor('--etiquetas').split(',').filter(Boolean) : null,
  };
else sair(2, 'Uso: politica-de-integracao.mjs --pr <N> | --arquivos a,b --trilha <Básico|Padrão|Profundo> [--base <branch>] [--aprovacao sim|nao] [--etiquetas a,b] [--resumo]');

const resultado = { pr: entrada.pr, sha: entrada.sha, branch: entrada.branch, base: entrada.base ?? null, ...avaliar(entrada, politica) };
if (args.includes('--resumo')) {
  const linhas = [`## Política de integração${resultado.pr ? ` · PR #${resultado.pr}` : ''}`, '', `- Trilha: ${resultado.trilha || 'não declarada'}`];
  if (entrada.base) linhas.push(`- Base: ${entrada.base}`);
  linhas.push(`- Áreas sensíveis: ${resultado.areas.length ? resultado.areas.map((a) => `${a.area} (${a.arquivos.join(', ')})`).join('; ') : 'nenhuma'}`);
  linhas.push(`- Sua aprovação: ${resultado.requer_aprovacao ? `**PRECISA** (${resultado.motivos.join(', ')})` : 'não precisa: a Lead integra'}`);
  if (resultado.plano) linhas.push(`- Plano: coberto pela issue #${resultado.plano.issue}, se a pessoa a aprovou com este texto. Este check não confere a aprovação; quem confere é a guarda local`);
  linhas.push(`- Papel: ${resultado.papel || 'não declarado'}`);
  linhas.push(`- Cenários: ${resultado.cenarios.length ? resultado.cenarios.join(', ') : 'nenhum'}`);
  linhas.push(`- Skills exigidas: ${resultado.skills_exigidas.map((x) => x.skill).join(', ') || 'nenhuma'}`);
  linhas.push(`- Personas exigidas: ${resultado.personas_exigidas.map((x) => x.skill).join(', ') || 'nenhuma'}`);
  for (const e of resultado.erros) linhas.push(`- **Erro:** ${e}`);
  process.stdout.write(`${linhas.join('\n')}\n`);
} else process.stdout.write(`${JSON.stringify(resultado)}\n`);
process.exit(resultado.erros.length ? 1 : 0);

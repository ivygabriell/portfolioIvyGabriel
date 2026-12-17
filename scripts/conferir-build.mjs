#!/usr/bin/env node
// Confere o dist/ de um build (CONSTRAINTS.md, "CSP e cabeçalhos", "Nada em linha" e
// "Redirecionamentos fixos") e se o script da medição está só na produção. Mudar este
// script para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso: npm run check:build, com as mesmas variáveis do build que gerou o dist/.
// Código 0: nada achado. Código 1: achou. Código 2: não deu para medir (variável errada,
// dist/ vazio, página ou arquivo faltando, jsdom ausente).
import { existsSync, globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lerAmbiente } from './ambiente.mjs';
import { mensagem } from './apoio.mjs';
import { lerHtml } from './ler-html.mjs';

const SAIDA = 'dist';
// Sem uma destas páginas, a conferência não mediu o site inteiro.
const PAGINAS = ['index.html', 'pt/index.html', 'en/index.html', '404.html', 'en/404.html'];
const BINARIOS = /\.(?:png|jpe?g|webp|avif|gif|ico|woff2?|mp4|webm|pdf)$/i;
const MEDICAO = 'https://static.cloudflareinsights.com/beacon.min.js';

/**
 * Todos os elementos, inclusive os de dentro de um <template>, que ficam à parte.
 * @param {ParentNode} raiz
 * @returns {Element[]}
 */
function elementos(raiz) {
  return [...raiz.querySelectorAll('*')].flatMap((elemento) =>
    'content' in elemento && elemento.localName === 'template'
      ? [elemento, ...elementos(/** @type {HTMLTemplateElement} */ (elemento).content)]
      : [elemento],
  );
}

// Atributos de texto, em que "JavaScript: guia" ou "Data: 2024" não são um endereço.
const DE_TEXTO = /^(?:alt|title|content|label|placeholder|value|aria-.+|data-.+)$/;

/** @param {string} texto */
function ehJson(texto) {
  try {
    JSON.parse(texto);
    return true;
  } catch {
    return false;
  }
}

/** @param {Attr} atributo */
function acharNoAtributo({ name, value }) {
  const nome = name.toLowerCase();
  // O navegador ignora espaços e caracteres de controle no começo e no meio do protocolo.
  const valor = [...value.toLowerCase()].filter((letra) => letra > ' ').join('');
  if (nome === 'style' || nome === 'srcdoc' || nome.startsWith('on')) return [`atributo ${nome}`];
  if (/url=['"]?javascript:/.test(valor)) return [`URL javascript: em ${nome}`];
  if (DE_TEXTO.test(nome)) return [];
  if (valor.startsWith('javascript:')) return [`URL javascript: em ${nome}`];
  if (valor.startsWith('data:') || (nome.endsWith('srcset') && valor.includes('data:')))
    return [`ativo embutido como data: em ${nome}`];
  return [];
}

/** @param {Element} elemento */
function ehBlocoDeDados(elemento) {
  return (
    elemento.localName === 'script' &&
    elemento.getAttribute('type')?.trim().toLowerCase() === 'application/ld+json'
  );
}

/** @param {Element} elemento */
function acharNoConteudo(elemento) {
  const texto = elemento.textContent;
  if (elemento.localName === 'style') return ['<style> em linha'];
  if (elemento.localName !== 'script') return [];
  if (!ehBlocoDeDados(elemento))
    return texto || !elemento.hasAttribute('src') ? ['<script> em linha'] : [];

  const achados = [];
  if (!ehJson(texto)) achados.push('ld+json com JSON inválido');
  if (texto.includes('<')) achados.push('ld+json tem um "<" no conteúdo');
  return achados;
}

/**
 * O que está em linha no HTML. A exceção é um bloco application/ld+json por página, com
 * JSON válido e sem nenhum "<".
 * @param {string} html
 */
export function acharEmLinha(html) {
  const todos = elementos(lerHtml(html));
  const achados = todos.flatMap((elemento) => [
    ...acharNoConteudo(elemento),
    ...[...elemento.attributes].flatMap(acharNoAtributo),
  ]);
  if (todos.filter(ehBlocoDeDados).length > 1) achados.push('mais de um bloco ld+json');
  return achados;
}

/**
 * Ativos embutidos num arquivo de texto do navegador (CSS, JavaScript, SVG).
 * @param {string} texto
 */
export function acharEmbutidos(texto) {
  return /data:[a-z]+\/[\w.+-]+[;,]|url\(\s*['"]?\s*data:/i.test(texto)
    ? ['ativo embutido como data:']
    : [];
}

/**
 * O _headers que o CONSTRAINTS.md pede, linha por linha, lido da lista "Cabeçalhos exigidos".
 * @param {string} metas
 * @param {import('./ambiente.mjs').Ambiente} ambiente
 */
function cabecalhosExigidos(metas, ambiente) {
  const lista = /\*\*Cabeçalhos exigidos\*\*[^`]*```\n([^`]+)```/.exec(metas)?.[1];
  if (!lista) throw new Error('a lista "Cabeçalhos exigidos" não está no CONSTRAINTS.md.');

  const producao = ambiente === 'producao';
  const linhas = lista
    .trim()
    .split('\n')
    .filter((linha) => !producao || !linha.endsWith('(só nas prévias)'))
    .map((linha) => linha.replace(/\s*\(só nas prévias\)$/, ''))
    .map((linha) => linha.replace(/ \[produção: ([^\]]+)\]/g, producao ? ' $1' : ''));
  const desconhecida = linhas.find((linha) => linha.includes('['));
  if (desconhecida) throw new Error(`marca desconhecida no CONSTRAINTS.md: ${desconhecida}`);
  return ['/*', ...linhas.map((linha) => `  ${linha}`), ''];
}

/**
 * Compara o _headers com a lista do CONSTRAINTS.md e mostra a primeira linha diferente.
 * @param {string} texto
 * @param {string} metas
 * @param {import('./ambiente.mjs').Ambiente} ambiente
 */
export function conferirCabecalhos(texto, metas, ambiente) {
  const esperado = cabecalhosExigidos(metas, ambiente);
  const obtido = texto.split('\n');
  const total = Math.max(esperado.length, obtido.length);
  for (let i = 0; i < total; i++) {
    if (esperado[i] === obtido[i]) continue;
    const fim = '(fim do arquivo)';
    return [
      `linha ${i + 1} diferente do CONSTRAINTS.md:\n      esperado: ${esperado[i] ?? fim}\n      obtido:   ${obtido[i] ?? fim}`,
    ];
  }
  return [];
}

/**
 * Formato: https://developers.cloudflare.com/workers/static-assets/redirects/
 * @param {string} texto
 */
export function conferirRedirecionamentos(texto) {
  const regras = texto
    .split('\n')
    .map((linha) => linha.trim())
    .filter((linha) => linha && !linha.startsWith('#'));
  if (regras.length === 0) throw new Error('nenhum redirecionamento para conferir.');

  return regras.flatMap((regra) => {
    const [, destino = '', codigo = '302', ...resto] = regra.split(/\s+/);
    const fixo = /^\/[^/\\]/.test(destino) && !/:[a-z]/i.test(destino);
    // "/.//evil.com" só vira "//evil.com" depois de resolvido, como a hospedagem faz.
    const foraDoSite = fixo && new URL(destino, 'https://site.test').pathname.startsWith('//');
    if (!fixo || foraDoSite) return [`o destino não é um caminho fixo do site: ${regra}`];
    if (!/^30[12378]$/.test(codigo) || resto.length > 0) return [`regra inválida: ${regra}`];
    return [];
  });
}

/**
 * Na produção, um script da medição por página, com o token do build. Nenhum outro script
 * vem de fora, e na prévia nenhum vem.
 * @param {string} html
 * @param {string | null} token
 */
function conferirScripts(html, token) {
  const deFora = elementos(lerHtml(html)).filter(
    (elemento) =>
      elemento.localName === 'script' &&
      elemento.hasAttribute('src') &&
      !/^\/[^/\\]/.test(elemento.getAttribute('src') ?? ''),
  );
  const daMedicao = token ? deFora.filter((script) => script.getAttribute('src') === MEDICAO) : [];
  const achados = deFora
    .filter((script) => !daMedicao.includes(script))
    .map((script) => `script de outro endereço: ${script.getAttribute('src')}`);

  if (token && daMedicao.length === 0) achados.push('sem o script da medição');
  if (daMedicao.length > 1) achados.push('mais de um script da medição');
  if (daMedicao.some((s) => s.getAttribute('data-cf-beacon') !== JSON.stringify({ token })))
    achados.push('o script da medição não leva o token deste build');
  return achados;
}

/** @param {string} arquivo */
function ler(arquivo) {
  const caminho = join(SAIDA, arquivo);
  if (!existsSync(caminho)) throw new Error(`falta o ${caminho}; rode o npm run build antes.`);
  return readFileSync(caminho, 'utf8');
}

/** @param {string} arquivo */
function lerPagina(arquivo) {
  const html = ler(arquivo);
  if (!lerHtml(html).querySelector('main')?.textContent.trim())
    throw new Error(`a página ${join(SAIDA, arquivo)} está sem conteúdo.`);
  return html;
}

function conferir() {
  const { ambiente, token } = lerAmbiente(process.env);
  if (!existsSync(SAIDA)) throw new Error(`falta o ${SAIDA}/; rode o npm run build antes.`);

  const paginas = [...new Set([...PAGINAS, ...globSync('**/*.html', { cwd: SAIDA })])];
  const ativos = globSync('**/*.*', { cwd: SAIDA }).filter(
    (arquivo) => !arquivo.endsWith('.html') && !BINARIOS.test(arquivo),
  );
  if (!ativos.some((arquivo) => arquivo.endsWith('.js')))
    throw new Error(`nenhum arquivo JavaScript em ${SAIDA}/.`);

  const metas = readFileSync('CONSTRAINTS.md', 'utf8');
  /** @type {Array<[arquivo: string, achados: string[]]>} */
  const resultados = [
    ['_headers', conferirCabecalhos(ler('_headers'), metas, ambiente)],
    ['_redirects', conferirRedirecionamentos(ler('_redirects'))],
    ...paginas.map((arquivo) => {
      const html = lerPagina(arquivo);
      return /** @type {[string, string[]]} */ ([
        arquivo,
        [...acharEmLinha(html), ...conferirScripts(html, token)],
      ]);
    }),
    ...ativos.map(
      (arquivo) => /** @type {[string, string[]]} */ ([arquivo, acharEmbutidos(ler(arquivo))]),
    ),
  ];
  const achados = resultados.flatMap(([arquivo, lista]) =>
    lista.map((achado) => `${SAIDA}/${arquivo}: ${achado}`),
  );
  return { achados, ambiente, paginas: paginas.length, ativos: ativos.length };
}

if (import.meta.main) {
  try {
    const { achados, ambiente, paginas, ativos } = conferir();
    const lido = `AMBIENTE=${ambiente}, ${paginas} páginas e ${ativos} arquivos do navegador lidos`;
    if (achados.length === 0) {
      console.log(`Build conferido: nada achado (${lido}).`);
    } else {
      console.error(
        `Build conferido: ${achados.length} achado(s) (${lido}):\n${achados.map((a) => `  ${a}`).join('\n')}`,
      );
      process.exitCode = 1;
    }
  } catch (erro) {
    console.error(`Build: não deu para conferir, ${mensagem(erro)}`);
    process.exitCode = 2;
  }
}

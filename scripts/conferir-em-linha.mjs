// Confere a linha "Nada em linha" do CONSTRAINTS.md: nenhum código, estilo ou ativo escrito
// dentro do HTML, nem ativo embutido no CSS e no JavaScript. Mudar este arquivo para uma
// meta passar vale como mudar o CONSTRAINTS.md.
import { elementos, lerHtml, lerXml } from './ler-html.mjs';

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
  // Com JavaScript, o navegador lê o conteúdo do <noscript> de outro jeito, e um script
  // escondido nele passaria. O site não precisa do <noscript>: sem JavaScript, o conteúdo
  // já está no HTML.
  if (elemento.localName === 'noscript') return ['<noscript> não é aceito'];
  if (elemento.localName !== 'script') return [];
  if (!ehBlocoDeDados(elemento))
    return texto || !elemento.hasAttribute('src') ? ['<script> em linha'] : [];

  const achados = [];
  if (!ehJson(texto)) achados.push('ld+json com JSON inválido');
  if (texto.includes('<')) achados.push('ld+json tem um "<" no conteúdo');
  return achados;
}

/**
 * No XML, uma instrução pode chamar uma folha de estilo, e um DOCTYPE pode pôr atributos que
 * o analisador não mostra.
 * @param {Document} documento
 */
function acharNoComecoDoXml(documento) {
  const achados = [...documento.childNodes]
    .filter((no) => no.nodeType === no.PROCESSING_INSTRUCTION_NODE)
    .map((no) => `instrução <?${no.nodeName}?>`);
  if (documento.doctype) achados.push('DOCTYPE num XML');
  return achados;
}

/**
 * O que está em linha numa página, ou num SVG ou outro XML. A exceção é um bloco
 * application/ld+json por página, com JSON válido e sem nenhum "<".
 * @param {string} texto
 * @param {'html' | 'xml'} formato
 */
export function acharEmLinha(texto, formato = 'html') {
  const documento = formato === 'xml' ? lerXml(texto) : lerHtml(texto);
  const todos = elementos(documento);
  const achados = todos.flatMap((elemento) => [
    ...acharNoConteudo(elemento),
    ...[...elemento.attributes].flatMap(acharNoAtributo),
  ]);
  if (formato === 'xml') achados.push(...acharNoComecoDoXml(documento));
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

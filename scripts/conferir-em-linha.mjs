// Confere a linha "Nada em linha" do CONSTRAINTS.md: nenhum código, estilo ou ativo escrito
// dentro do HTML, nem ativo embutido no CSS e no JavaScript. Mudar este arquivo para uma
// meta passar vale como mudar o CONSTRAINTS.md.
import { ehBlocoDeDados, elementos, lerHtml, lerXml } from './ler-html.mjs';

// Atributos de texto, em que "JavaScript: guia" ou "Data: 2024" não são um endereço.
const DE_TEXTO = /^(?:alt|title|content|label|placeholder|value|aria-.+|data-.+)$/;

// Elementos que o site não usa e que esconderiam algo da conferência.
const RECUSADOS = [
  // Com JavaScript, o navegador lê o conteúdo de outro jeito. O site não precisa dele: sem
  // JavaScript, o conteúdo já está no HTML.
  'noscript',
  // O analisador descarta parte do que está dentro, e um navegador novo não.
  'select',
  // Trocam um atributo depois que a página abre, como o endereço de um link.
  'animate',
  'set',
];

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
  const achados = acharEmbutidos(value).map((achado) => `${achado} em ${nome}`);
  // No SVG, url(#a) aponta para um desenho da mesma página. O resto buscaria um arquivo.
  if (/url\((?!\s*['"]?\s*#)/i.test(value)) achados.push(`url() que não é url(#…) em ${nome}`);
  return achados;
}

/** @param {Element} elemento */
function acharNoConteudo(elemento) {
  const texto = elemento.textContent;
  if (elemento.localName === 'style') return ['<style> em linha'];
  if (RECUSADOS.includes(elemento.localName)) return [`<${elemento.localName}> não é aceito`];
  if (elemento.localName !== 'script') return [];
  if (!ehBlocoDeDados(elemento))
    return texto || !elemento.hasAttribute('src') ? ['<script> em linha'] : [];

  const achados = [];
  if (!ehJson(texto)) achados.push('ld+json com JSON inválido');
  if (texto.includes('<')) achados.push('ld+json tem um "<" no conteúdo');
  return achados;
}

/**
 * No XML, uma instrução pode chamar uma folha de estilo, um DOCTYPE pode pôr atributos que o
 * analisador não mostra, e outro encoding faria o navegador ler um texto diferente deste.
 * @param {string} xml
 * @param {Document} documento
 */
function acharNoComecoDoXml(xml, documento) {
  const achados = [...documento.childNodes]
    .filter((no) => no.nodeType === no.PROCESSING_INSTRUCTION_NODE)
    .map((no) => `instrução <?${no.nodeName}?>`);
  if (documento.doctype) achados.push('DOCTYPE num XML');
  const encoding = /^\uFEFF?<\?xml\s[^?]*?encoding\s*=\s*["']([^"']*)/.exec(xml)?.[1];
  if (encoding && encoding.toUpperCase() !== 'UTF-8')
    achados.push(`encoding ${encoding} num XML, e não UTF-8`);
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
  if (formato === 'xml') achados.push(...acharNoComecoDoXml(texto, documento));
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

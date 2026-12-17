// Lê um HTML ou um XML com o jsdom e devolve o documento. Nenhum script da
// página roda: é o padrão do jsdom. https://github.com/jsdom/jsdom#executing-scripts
// O jsdom vem sempre do projeto (a pasta atual), porque o CI roda os verificadores de uma
// cópia fora do repositório. Ele não traz tipos, então o que se usa está descrito aqui.
import { createRequire } from 'node:module';
import { join } from 'node:path';

const carregar = createRequire(join(process.cwd(), 'package.json'));

/**
 * @param {string} texto
 * @param {string} tipo
 * @returns {Document}
 */
function ler(texto, tipo) {
  /** @type {{ JSDOM: new (texto: string, opcoes: { contentType: string }) => { window: { document: Document } } }} */
  const { JSDOM } = carregar('jsdom');
  return new JSDOM(texto, { contentType: tipo }).window.document;
}

/** @param {string} html */
export function lerHtml(html) {
  return ler(html, 'text/html');
}

/**
 * SVG e mapa do site. O XML tem regras próprias (prefixos, por exemplo), e lido como HTML
 * esconderia um script. Um XML inválido é um erro, como no navegador.
 * @param {string} xml
 */
export function lerXml(xml) {
  return ler(xml, 'application/xml');
}

/**
 * Todos os elementos, inclusive os de dentro de um <template>, que ficam à parte.
 * @param {ParentNode} raiz
 * @returns {Element[]}
 */
export function elementos(raiz) {
  return [...raiz.querySelectorAll('*')].flatMap((elemento) =>
    'content' in elemento && elemento.localName === 'template'
      ? [elemento, ...elementos(/** @type {HTMLTemplateElement} */ (elemento).content)]
      : [elemento],
  );
}

/**
 * O bloco de dados estruturados, que o navegador não executa.
 * @param {Element} elemento
 */
export function ehBlocoDeDados(elemento) {
  return (
    elemento.localName === 'script' &&
    elemento.getAttribute('type')?.trim().toLowerCase() === 'application/ld+json'
  );
}

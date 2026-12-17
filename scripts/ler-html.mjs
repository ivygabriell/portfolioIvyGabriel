// Lê um HTML como o navegador lê, com o jsdom, e devolve o documento. Nenhum script da
// página roda: é o padrão do jsdom. https://github.com/jsdom/jsdom#executing-scripts
// O jsdom vem sempre do projeto (a pasta atual), porque o CI roda os verificadores de uma
// cópia fora do repositório. Ele não traz tipos, então o que se usa está descrito aqui.
import { createRequire } from 'node:module';
import { join } from 'node:path';

const carregar = createRequire(join(process.cwd(), 'package.json'));

/**
 * @param {string} html
 * @returns {Document}
 */
export function lerHtml(html) {
  /** @type {{ JSDOM: new (html: string) => { window: { document: Document } } }} */
  const { JSDOM } = carregar('jsdom');
  return new JSDOM(html).window.document;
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

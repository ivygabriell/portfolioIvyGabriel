// Só para os testes das ilhas, no jsdom: põe na página o HTML que o build gera.
import { renderToString } from 'react-dom/server';
import type { ReactNode } from 'react';
import { lerHtml } from '../../scripts/ler-html.mjs';

// O HTML do build é lido em outro documento (lerHtml): cada elemento é refeito neste, sem
// nada do React, como o navegador faz com o arquivo.
function copiar(original: Node): Node {
  if (original.nodeType === 3 /* Node.TEXT_NODE */)
    return document.createTextNode(original.textContent ?? '');
  // A marca que o React põe entre dois textos: sem ela, a hidratação não os reconhece.
  if (original.nodeType === 8 /* Node.COMMENT_NODE */)
    return document.createComment(original.textContent ?? '');
  const elemento = original as Element;
  // Com o espaço de nomes: um SVG refeito como HTML não seria um SVG.
  const copia = document.createElementNS(elemento.namespaceURI, elemento.localName);
  for (const { name, value } of elemento.attributes) copia.setAttribute(name, value);
  copia.append(...[...elemento.childNodes].map(copiar));
  return copia;
}

export function porNaPagina(conteudo: ReactNode, onde: Element = document.body): void {
  onde.append(...[...lerHtml(renderToString(conteudo)).body.childNodes].map(copiar));
}

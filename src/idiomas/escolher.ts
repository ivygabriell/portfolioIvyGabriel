// Regras do idioma que rodam no navegador (R-02), em funções puras: o script da raiz e o do
// link de idioma (navegador.ts) só as chamam.
import type { Idioma } from './tipos';

/**
 * O idioma da raiz pelo primeiro idioma preferido do navegador: qualquer variante de
 * português leva ao português; as outras, ao inglês. Sem nenhum, não escolhe, e a raiz fica
 * com os links dos dois.
 */
export function idiomaDoNavegador(linguas: readonly string[]): Idioma | null {
  const [primeira] = linguas;
  if (primeira === undefined) return null;
  return /^pt(-|$)/i.test(primeira) ? 'pt' : 'en';
}

// A âncora de uma seção: as mesmas nos dois idiomas, em minúsculas, como #sobre-mim.
const SECAO = /^#[a-z0-9-]+$/;

/**
 * O endereço do outro idioma na mesma seção. O destino é sempre o início fixo do link, e a
 * âncora só entra se tiver a forma de uma seção.
 */
export function comASecao(href: string, ancora: string): string {
  const [inicio = href] = href.split('#');
  return SECAO.test(ancora) ? `${inicio}${ancora}` : inicio;
}

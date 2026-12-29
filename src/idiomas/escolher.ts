// Regras do idioma que rodam no navegador (R-02), em funções puras: o script da raiz e o do
// link de idioma (navegador.ts) só as chamam.
import { SECOES, type Idioma } from './tipos';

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

// As âncoras conhecidas, as mesmas nos dois idiomas: o topo e as seções (R-02).
const ANCORAS: ReadonlySet<string> = new Set(['#topo', ...SECOES.map((secao) => `#${secao}`)]);

export const ehAncora = (ancora: string): boolean => ANCORAS.has(ancora);

/**
 * O endereço do outro idioma na mesma seção. O destino é sempre o início fixo do link, e a
 * âncora só entra se for uma das conhecidas.
 */
export function comASecao(href: string, ancora: string): string {
  const [inicio = href] = href.split('#');
  return ehAncora(ancora) ? `${inicio}${ancora}` : inicio;
}

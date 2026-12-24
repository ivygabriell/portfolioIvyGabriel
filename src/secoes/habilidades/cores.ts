// As cores das categorias (design-system.md, "Cor"), na ordem do catálogo. A de cada nome está no
// Habilidades.css, em .habilidades-cor-<nome>.
export const CORES_EM_ORDEM = [
  'linguagens',
  'engenharia',
  'banco',
  'frameworks',
  'ferramentas',
  'metodologias',
  'idiomas',
] as const;

/** A escura fica de fora da ordem: é só da categoria com os itens ligados em rede. */
export type CorDaCategoria = (typeof CORES_EM_ORDEM)[number] | 'ia';

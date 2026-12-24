// As cores das categorias (design-system.md, "Cor"), na ordem do catálogo. A de cada nome está no
// Habilidades.css, em .habilidades-cor-<nome>.
import type { CorDoBot } from '../../bots/Bot';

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

/** O bot fica na cor da categoria em que pisa; as quatro fortes são as dos papéis dele. */
export const COR_DO_BOT: Readonly<Record<CorDaCategoria, CorDoBot>> = {
  linguagens: 'builder',
  engenharia: 'designer',
  banco: 'revisao',
  frameworks: 'topo',
  ferramentas: 'ferramentas',
  metodologias: 'metodologias',
  idiomas: 'idiomas',
  ia: 'lead',
};

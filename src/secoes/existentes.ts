// Quais seções a página tem (R-01 e R-36): uma seção sem conteúdo some, com o item do menu.
import type { Conteudo } from '../conteudo/esquemas';
import { SECOES, type Secao } from '../idiomas/tipos';

// Estratégia como mapa: a regra de cada seção. O sobre mim e o contato têm campos obrigatórios
// no conteúdo, então existem sempre.
const TEM_CONTEUDO: Readonly<Record<Secao, (conteudo: Conteudo) => boolean>> = {
  projetos: ({ projetos }) => projetos.length > 0,
  habilidades: ({ habilidades }) => habilidades.length > 0,
  experiencia: ({ experiencias }) => experiencias.length > 0,
  'sobre-mim': () => true,
  contato: () => true,
};

/** As seções com conteúdo, na ordem da página. */
export function secoesExistentes(conteudo: Conteudo): Secao[] {
  return SECOES.filter((secao) => TEM_CONTEUDO[secao](conteudo));
}

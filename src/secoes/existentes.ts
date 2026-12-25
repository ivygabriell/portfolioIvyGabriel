// Quais seções a página tem (R-01 e R-36): uma seção sem conteúdo some, com o item do menu.
import { paradasDoEcossistema } from '../conteudo/ecossistema';
import type { Conteudo } from '../conteudo/esquemas';
import { SECOES, type Secao } from '../idiomas/tipos';

// Estratégia como mapa: a regra de cada seção. O sobre mim precisa de pelo menos uma das partes
// (R-19). Quem constrói e o contato têm campos obrigatórios no conteúdo, então existem sempre.
const TEM_CONTEUDO: Readonly<Record<Secao, (conteudo: Conteudo) => boolean>> = {
  projetos: ({ projetos }) => projetos.length > 0,
  ecossistema: (conteudo) => paradasDoEcossistema(conteudo).length > 0,
  'quem-constroi': () => true,
  habilidades: ({ habilidades }) => habilidades.length > 0,
  experiencia: ({ experiencias }) => experiencias.length > 0,
  'sobre-mim': ({ site: { sobreMim } }) =>
    sobreMim.texto !== undefined || sobreMim.softSkills.length > 0 || sobreMim.premio !== undefined,
  certificacoes: ({ certificacoes }) => certificacoes.length > 0,
  contato: () => true,
};

/** As seções com conteúdo, na ordem da página. */
export function secoesExistentes(conteudo: Conteudo): Secao[] {
  return SECOES.filter((secao) => TEM_CONTEUDO[secao](conteudo));
}

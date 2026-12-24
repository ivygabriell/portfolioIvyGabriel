// As certificações agrupadas por emissor (R-19): para cada um, as horas somadas e os grupos de
// temas. Função pura, chamada no build.
import { chaveDoNome, type Certificacao } from '../../conteudo/esquemas';
import type { Idioma } from '../../idiomas/tipos';

/** Um grupo de temas, no idioma da página. */
export interface Grupo {
  readonly nome: string;
  readonly temas: readonly string[];
}

export interface Emissor {
  readonly emissor: string;
  /** A soma dos cursos que dizem as horas; sem nenhum, fica de fora. */
  readonly horas: number | undefined;
  readonly grupos: readonly Grupo[];
}

/** O tema repetido fica só na primeira vez. */
function semRepetir(temas: readonly string[]): string[] {
  const porNome = new Map<string, string>();
  for (const tema of temas) {
    const chave = chaveDoNome(tema);
    if (!porNome.has(chave)) porNome.set(chave, tema);
  }
  return [...porNome.values()];
}

/** Os grupos de mesmo nome viram um só, com os temas de todos. */
function juntarGrupos(cursos: readonly Certificacao[], idioma: Idioma): Grupo[] {
  const porNome = Map.groupBy(
    cursos.flatMap(({ grupos }) => grupos),
    ({ nome }) => chaveDoNome(nome[idioma]),
  );
  return [...porNome.values()].map((iguais) => ({
    nome: iguais[0]?.nome[idioma] ?? '',
    temas: semRepetir(iguais.flatMap(({ temas }) => temas.map((tema) => tema[idioma]))),
  }));
}

/** Os emissores, os grupos e os temas ficam na ordem do conteúdo. */
export function porEmissor(certificacoes: readonly Certificacao[], idioma: Idioma): Emissor[] {
  const porNome = Map.groupBy(certificacoes, ({ emissor }) => chaveDoNome(emissor));
  return [...porNome.values()].map((cursos) => {
    const horas = cursos.flatMap((curso) => curso.horas ?? []);
    return {
      emissor: cursos[0]?.emissor ?? '',
      horas: horas.length > 0 ? horas.reduce((soma, valor) => soma + valor) : undefined,
      grupos: juntarGrupos(cursos, idioma),
    };
  });
}

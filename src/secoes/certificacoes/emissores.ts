// As certificações agrupadas por emissor (R-19): a página mostra um cartão para cada um, com as
// horas somadas e os temas. Função pura, chamada no build.
import { chaveDoNome, type Certificacao } from '../../conteudo/esquemas';
import type { Idioma } from '../../idiomas/tipos';

export interface Emissor {
  readonly emissor: string;
  /** A soma dos cursos que dizem as horas; sem nenhum, fica de fora. */
  readonly horas: number | undefined;
  /** No idioma da página. */
  readonly temas: readonly string[];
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

/** Os emissores e os temas ficam na ordem do conteúdo. */
export function porEmissor(certificacoes: readonly Certificacao[], idioma: Idioma): Emissor[] {
  const grupos = Map.groupBy(certificacoes, ({ emissor }) => chaveDoNome(emissor));
  return [...grupos.values()].map((cursos) => {
    const horas = cursos.flatMap((curso) => curso.horas ?? []);
    return {
      emissor: cursos[0]?.emissor ?? '',
      horas: horas.length > 0 ? horas.reduce((soma, valor) => soma + valor) : undefined,
      temas: semRepetir(cursos.flatMap((curso) => curso.temas.map((tema) => tema[idioma]))),
    };
  });
}

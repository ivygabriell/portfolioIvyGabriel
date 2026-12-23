// As certificações agrupadas por emissor (R-19): a página mostra um cartão para cada um, com as
// horas somadas e os temas. Função pura, chamada no build.
import { chaveDoNome, type Certificacao } from '../../conteudo/esquemas';

type Tema = Certificacao['temas'][number];

export interface Emissor {
  readonly emissor: string;
  /** A soma dos cursos que dizem as horas; sem nenhum, fica de fora. */
  readonly horas: number | undefined;
  readonly temas: readonly Tema[];
}

/** Junta as listas de temas; o repetido, pelo nome em português, fica só na primeira vez. */
function semRepetir(temas: readonly Tema[]): Tema[] {
  const porNome = new Map<string, Tema>();
  for (const tema of temas) {
    const chave = chaveDoNome(tema.pt);
    if (!porNome.has(chave)) porNome.set(chave, tema);
  }
  return [...porNome.values()];
}

/** Os emissores e os temas ficam na ordem do conteúdo. */
export function porEmissor(certificacoes: readonly Certificacao[]): Emissor[] {
  const grupos = Map.groupBy(certificacoes, ({ emissor }) => chaveDoNome(emissor));
  return [...grupos.values()].map((cursos) => {
    const horas = cursos.flatMap((curso) => curso.horas ?? []);
    return {
      emissor: cursos[0]?.emissor ?? '',
      horas: horas.length > 0 ? horas.reduce((soma, valor) => soma + valor) : undefined,
      temas: semRepetir(cursos.flatMap((curso) => curso.temas)),
    };
  });
}

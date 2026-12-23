// O que cada projeto mostra à vista e o que fica em "Detalhes" (R-03). Função pura: o desenho
// fica em Projetos.tsx.
import type { Projeto } from '../../conteudo/esquemas';

/**
 * Os textos do projeto que têm rótulo, na ordem de importância: o primeiro que existe é a linha
 * à vista, e os outros vão para os detalhes. O esquema garante pelo menos um.
 */
export const CAMPOS = ['financas', 'problema', 'oQueFiz', 'decisao', 'aprendizado'] as const;
export type Campo = (typeof CAMPOS)[number];

export interface Parte {
  readonly campo: Campo;
  readonly texto: Readonly<{ pt: string; en: string }>;
}

export function partesDoProjeto(projeto: Projeto): { linha?: Parte; detalhes: Parte[] } {
  const [linha, ...detalhes] = CAMPOS.flatMap((campo): Parte[] => {
    const texto = projeto[campo];
    return texto ? [{ campo, texto }] : [];
  });
  return { linha, detalhes };
}

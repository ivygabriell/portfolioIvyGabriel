// O que toda seção do início tem: a âncora no h2, igual nos dois idiomas (R-02), a frase curta e o
// respiro da página. O componente de cada seção devolve uma destas, com o próprio conteúdo dentro.
import type { ReactNode } from 'react';
import type { Curriculo } from '../conteudo/curriculo';
import type { Conteudo } from '../conteudo/esquemas';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma, Secao as NomeDaSecao } from '../idiomas/tipos';

/** O que o Inicio.tsx entrega a cada seção; ela usa o que precisa. */
export interface PropriedadesDaSecao {
  idioma: Idioma;
  conteudo: Conteudo;
  /** O PDF do currículo no idioma. Sem ele, o botão some no topo e no contato (R-12). */
  curriculo?: Curriculo;
}

interface Propriedades {
  id: NomeDaSecao;
  idioma: Idioma;
  /** Embaixo do título; sem ela, não sobra um parágrafo vazio. */
  frase?: string;
  /** No lugar do nome da seção, quando o desenho monta o título de outro jeito. */
  titulo?: ReactNode;
  children?: ReactNode;
}

export function Secao({ id, idioma, frase, titulo, children }: Propriedades) {
  return (
    <section className="secao" aria-labelledby={id}>
      {/* A âncora é o h2: o navegador leva até ele a rolagem e o foco. */}
      <h2 id={id} tabIndex={-1}>
        {titulo ?? TEXTOS[idioma].secoes[id]}
      </h2>
      {frase && <p className="secao-frase">{frase}</p>}
      {children}
    </section>
  );
}

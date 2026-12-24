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
  /** Ao lado do título ou, abaixo de 1000 px, embaixo. Sem ela, não sobra um parágrafo vazio. */
  frase?: string;
  /** A frase só aparece a partir de 1000 px. */
  fraseSoNoDesktop?: boolean;
  /** A classe da seção inteira, com o título e a frase: o prefixo do CSS dela. */
  className?: string;
  /** No lugar do nome da seção, quando o desenho monta o título de outro jeito. */
  titulo?: ReactNode;
  /** A classe de um elemento em volta de tudo, para a seção que prende o título na tela com a cena. */
  moldura?: string;
  children?: ReactNode;
}

export function Secao({
  id,
  idioma,
  frase,
  fraseSoNoDesktop = false,
  className,
  titulo,
  moldura,
  children,
}: Propriedades) {
  const miolo = (
    <>
      {/* A âncora é o h2: o navegador leva até ele a rolagem e o foco. */}
      <h2 id={id} tabIndex={-1}>
        {titulo ?? TEXTOS[idioma].secoes[id]}
      </h2>
      {frase && (
        <p className={fraseSoNoDesktop ? 'secao-frase secao-frase-no-desktop' : 'secao-frase'}>
          {frase}
        </p>
      )}
      {children}
    </>
  );
  return (
    <section className={className ? `secao ${className}` : 'secao'} aria-labelledby={id}>
      {moldura ? <div className={moldura}>{miolo}</div> : miolo}
    </section>
  );
}

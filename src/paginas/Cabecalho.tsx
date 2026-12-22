// O cabeçalho fixo: à esquerda, o que a página põe; à direita, o idioma, sempre à vista.
import type { ReactNode } from 'react';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { LinkDoIdioma } from './Idiomas';

interface Propriedades {
  idioma: Idioma;
  /** Os idiomas que aparecem: os dois no início, só o outro na 404. */
  idiomas: readonly Idioma[];
  children: ReactNode;
}

export function Cabecalho({ idioma, idiomas, children }: Propriedades) {
  return (
    <header className="cabecalho">
      {children}
      <nav aria-label={TEXTOS[idioma].idioma.rotulo}>
        <ul className="idiomas idiomas-no-cabecalho">
          {idiomas.map((para) => (
            <LinkDoIdioma key={para} para={para} atual={idioma} />
          ))}
        </ul>
      </nav>
    </header>
  );
}

// O cabeçalho rola com a página. À esquerda, o que cada página põe; à direita, o idioma e, no
// início, o botão de contato.
import type { ReactNode } from 'react';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { IDIOMAS, LinkDoIdioma } from './Idiomas';

interface Propriedades {
  idioma: Idioma;
  /** O botão de contato leva a uma seção: a página não encontrada não o tem. */
  comContato?: boolean;
  children: ReactNode;
}

export function Cabecalho({ idioma, comContato = false, children }: Propriedades) {
  const textos = TEXTOS[idioma];
  return (
    <header className="cabecalho">
      {children}
      <div className="cabecalho-direita">
        <nav aria-label={textos.idioma.rotulo}>
          <ul className="idiomas">
            {IDIOMAS.map((para) => (
              <LinkDoIdioma key={para} para={para} atual={idioma} />
            ))}
          </ul>
        </nav>
        {comContato && (
          <a className="cabecalho-contato disco-de-seta" href="#contato">
            {textos.secoes.contato}
          </a>
        )}
      </div>
    </header>
  );
}

/** À esquerda, no desktop: procura vaga, e em que modalidade (R-01). */
export function Disponibilidade({ idioma, modalidade }: { idioma: Idioma; modalidade: string }) {
  return (
    <p className="cabecalho-estado rotulo">
      <span className="cabecalho-aberto">{TEXTOS[idioma].cabecalho.aberto}</span>{' '}
      <strong>{modalidade}</strong>
    </p>
  );
}

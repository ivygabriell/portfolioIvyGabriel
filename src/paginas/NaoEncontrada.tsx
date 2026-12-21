// A página não encontrada de um idioma (R-30), com o conteúdo e a estrutura da tela
// registrada (processo/telas/tela-404-*.png). O visual é da T09. O selo e o cabo solto são
// enfeites e entram com ela.
import { INICIO, OUTRO, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { LugarDaIlhaDeProva } from './LugarDaIlhaDeProva';
import { LinkDoIdioma } from './LinkDoIdioma';

export function NaoEncontrada({ idioma, nome }: { idioma: Idioma; nome: string }) {
  const textos = TEXTOS[idioma];
  return (
    <>
      <header>
        <p>
          <a href={INICIO[idioma]}>{nome}</a>
        </p>
        <LinkDoIdioma para={OUTRO[idioma]} rotulo={textos.idioma.rotulo} />
      </header>
      <main>
        <p aria-hidden="true">404</p>
        <h1>{textos.naoEncontrada.mensagem}</h1>
        <p>{textos.naoEncontrada.explicacao}</p>
        <p>
          <a href={INICIO[idioma]}>{textos.naoEncontrada.voltar}</a>
        </p>
        <p>
          <a href={`${INICIO[idioma]}#projetos`}>{textos.naoEncontrada.verProjetos}</a>
        </p>
        <LugarDaIlhaDeProva />
      </main>
    </>
  );
}

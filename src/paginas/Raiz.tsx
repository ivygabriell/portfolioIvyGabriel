// A raiz (R-02): os links dos dois idiomas, que funcionam sem JavaScript. Com JavaScript, o
// src/idiomas/navegador.ts leva ao idioma do navegador. Fica em português, o de reserva.
import { INICIO, NOME_DO_IDIOMA, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { LugarDaIlhaDeProva } from './LugarDaIlhaDeProva';

const IDIOMAS: readonly Idioma[] = ['pt', 'en'];

export function Raiz({ nome }: { nome: string }) {
  return (
    <main>
      <h1>{nome}</h1>
      {/* Um <p> por link: o espaço entre os alvos (WCAG 2.5.8) até o estilo da T09. */}
      <nav data-escolher-idioma="">
        {IDIOMAS.map((idioma) => (
          <p key={idioma}>
            <a href={INICIO[idioma]} hrefLang={TEXTOS[idioma].lang} lang={TEXTOS[idioma].lang}>
              {NOME_DO_IDIOMA[idioma]}
            </a>
          </p>
        ))}
      </nav>
      <LugarDaIlhaDeProva />
    </main>
  );
}

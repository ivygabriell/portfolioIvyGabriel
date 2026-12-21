// O link que leva ao outro idioma (R-02). Sem JavaScript, leva ao início dele; com
// JavaScript, o src/idiomas/navegador.ts acrescenta a seção em que a pessoa está. O <p> dá o
// espaço de 24 px entre os alvos (WCAG 2.5.8) enquanto a página não tem o estilo da T09.
import { INICIO, NOME_DO_IDIOMA, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

export function LinkDoIdioma({ para, rotulo }: { para: Idioma; rotulo: string }) {
  const lang = TEXTOS[para].lang;
  return (
    <nav aria-label={rotulo}>
      <p>
        <a href={INICIO[para]} hrefLang={lang} lang={lang} data-trocar-idioma="">
          {NOME_DO_IDIOMA[para]}
        </a>
      </p>
    </nav>
  );
}

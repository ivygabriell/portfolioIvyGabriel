// O item da escolha do idioma (R-02): a sigla à vista e o nome completo para quem ouve, com a
// sigla primeiro, para o comando de voz achar o que se vê (WCAG 2.5.3). Sem JavaScript, leva
// ao início do idioma; com JavaScript, o src/idiomas/navegador.ts acrescenta a seção ao link
// do outro, que é o que tem o data-trocar-idioma.
import { INICIO, NOME_DO_IDIOMA, SIGLA, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

export const IDIOMAS: readonly Idioma[] = ['pt', 'en'];

export function LinkDoIdioma({ para, atual }: { para: Idioma; atual: Idioma }) {
  const { lang } = TEXTOS[para];
  const ehOAtual = para === atual;
  return (
    <li className={ehOAtual ? 'idiomas-atual' : undefined}>
      <a
        className="idiomas-link"
        href={INICIO[para]}
        hrefLang={lang}
        lang={lang}
        aria-current={ehOAtual ? 'page' : undefined}
        data-trocar-idioma={ehOAtual ? undefined : ''}
      >
        {SIGLA[para]}
        <span className="so-leitor"> {NOME_DO_IDIOMA[para]}</span>
      </a>
    </li>
  );
}

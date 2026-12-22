// A raiz (R-02): os botões dos dois idiomas, que funcionam sem JavaScript. Com JavaScript, o
// src/idiomas/navegador.ts leva ao idioma do navegador. Fica em português, o de reserva.
import type { Site } from '../conteudo/esquemas';
import { INICIO, langDoTexto, NOME_DO_IDIOMA, TEXTOS } from '../idiomas/textos';
import { IDIOMAS } from './Idiomas';

export function Raiz({ topo }: { topo: Site['topo'] }) {
  return (
    <main className="raiz">
      <h1>{topo.nome}</h1>
      <p className="raiz-titulo" lang={langDoTexto(topo.titulo)}>
        {topo.titulo.pt}
      </p>
      <nav className="raiz-idiomas" data-escolher-idioma="">
        {IDIOMAS.map((idioma) => (
          <a
            key={idioma}
            className={idioma === 'pt' ? 'botao botao-principal raiz-botao' : 'botao raiz-botao'}
            href={INICIO[idioma]}
            hrefLang={TEXTOS[idioma].lang}
            lang={TEXTOS[idioma].lang}
          >
            {NOME_DO_IDIOMA[idioma]}
          </a>
        ))}
      </nav>
    </main>
  );
}

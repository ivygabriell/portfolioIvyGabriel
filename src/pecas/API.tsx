// A peça API (design-system.md, "Peças do sistema"): a engrenagem com o rótulo Spring.
// Nenhuma página a usa: fica só para a imagem de prévia do link, até a imagem nova (issue #202), e
// aqui, porque o scripts/imagem-de-previa.mjs lê o CSS deste caminho.
import { useId } from 'react';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

export function API({ idioma }: { idioma: Idioma }) {
  // O id do título é da instância: duas peças na mesma página não repetem o id.
  const nome = useId();
  return (
    <svg
      className="api"
      viewBox="0 0 170 170"
      role="img"
      aria-labelledby={nome}
      data-estado="ligada"
    >
      <title id={nome}>{TEXTOS[idioma].pecas.api}</title>
      <rect className="api-corpo" x="1" y="1" width="168" height="168" rx="4" />
      {/* Quatro barras que se cruzam dão os oito dentes; a roda cobre o meio delas. */}
      {[0, 45, 90, 135].map((giro) => (
        <rect
          key={giro}
          className="api-engrenagem"
          x="78"
          y="29"
          width="14"
          height="84"
          transform={`rotate(${giro} 85 71)`}
        />
      ))}
      <circle className="api-engrenagem" cx="85" cy="71" r="32" />
      <circle className="api-furo" cx="85" cy="71" r="11" />
      <g className="api-rotulo">
        <rect className="api-furo" x="55" y="134" width="60" height="20" />
        <text className="api-texto" x="85" y="149">
          Spring
        </text>
      </g>
      <circle className="api-porta api-porta-de-entrada" cx="1" cy="85" r="8" />
      <circle className="api-porta" cx="169" cy="85" r="8" />
    </svg>
  );
}

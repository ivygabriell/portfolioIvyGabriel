// A peça CI (design-system.md, "Peças do sistema"): a esteira com as marcas de conferido. Abre a
// seção de habilidades, ligada ao trilho (R-36). O nome acessível vem do idioma da página (R4).
import { useId } from 'react';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

export function CI({ idioma }: { idioma: Idioma }) {
  // O id do título é da instância: duas peças na mesma página não repetem o id.
  const nome = useId();
  return (
    <svg
      className="ci"
      viewBox="0 0 170 170"
      role="img"
      aria-labelledby={nome}
      data-estado="ligada"
    >
      <title id={nome}>{TEXTOS[idioma].pecas.ci}</title>
      <rect className="ci-corpo" x="1" y="1" width="168" height="168" rx="4" />
      <circle className="ci-ok" cx="52" cy="58" r="13" />
      <circle className="ci-ok" cx="84" cy="58" r="13" />
      <path className="ci-marca" d="M46 58l5 5 8-10M78 58l5 5 8-10" />
      <circle className="ci-esperando" cx="116" cy="58" r="13" />
      <path className="ci-pontos" d="M110 60h.01M116 60h.01M122 60h.01" />
      <rect className="ci-esteira" x="34" y="84" width="102" height="18" rx="9" />
      <circle className="ci-roda" cx="45" cy="93" r="5" />
      <circle className="ci-roda" cx="125" cy="93" r="5" />
      <g className="ci-rotulo">
        <rect className="ci-caixa-do-rotulo" x="70" y="134" width="30" height="20" />
        <text className="ci-texto" x="85" y="149">
          CI
        </text>
      </g>
      <circle className="ci-porta" cx="1" cy="85" r="8" />
      <circle className="ci-porta" cx="169" cy="85" r="8" />
    </svg>
  );
}

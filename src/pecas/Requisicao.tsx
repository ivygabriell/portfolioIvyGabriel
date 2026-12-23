// A peça Requisição e resposta (design-system.md, "Peças do sistema"): o envelope com o selo da
// resposta. Abre a seção de contato e é a última peça do trilho (R-36).
import { useId } from 'react';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

export function Requisicao({ idioma }: { idioma: Idioma }) {
  // O id do título é da instância: duas peças na mesma página não repetem o id.
  const nome = useId();
  return (
    <svg
      className="requisicao"
      viewBox="0 0 170 170"
      role="img"
      aria-labelledby={nome}
      data-estado="ligada"
    >
      <title id={nome}>{TEXTOS[idioma].pecas.requisicao}</title>
      <rect className="requisicao-corpo" x="1" y="1" width="168" height="168" rx="4" />
      <path className="requisicao-pressa" d="M11 59H24M11 71H30M11 83H24" />
      <rect className="requisicao-envelope" x="36" y="44" width="84" height="54" />
      <path className="requisicao-aba" d="M36 44 78 75 120 44" />
      <circle className="requisicao-selo" cx="107" cy="83" r="21" />
      <g className="requisicao-rotulo">
        <path className="requisicao-marca" d="M102 74l4 5 6-10" />
        <text className="requisicao-codigo" x="107" y="96">
          201
        </text>
        <rect className="requisicao-caixa-do-rotulo" x="62" y="134" width="46" height="20" />
        <text className="requisicao-texto" x="85" y="149">
          HTTP
        </text>
      </g>
      <circle className="requisicao-porta requisicao-porta-de-entrada" cx="1" cy="85" r="8" />
      <circle className="requisicao-porta" cx="169" cy="85" r="8" />
    </svg>
  );
}

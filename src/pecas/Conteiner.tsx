// A peça Contêiner (design-system.md, "Peças do sistema"): o contêiner de carga, com o rótulo
// Docker. Abre a seção de habilidades junto com a CI, ligada ao trilho (R-36). O nome acessível
// vem do idioma da página (R4).
import { useId } from 'react';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

export function Conteiner({ idioma }: { idioma: Idioma }) {
  // O id do título é da instância: duas peças na mesma página não repetem o id.
  const nome = useId();
  return (
    <svg
      className="conteiner"
      viewBox="0 0 170 170"
      role="img"
      aria-labelledby={nome}
      data-estado="ligada"
    >
      <title id={nome}>{TEXTOS[idioma].pecas.conteiner}</title>
      <rect className="conteiner-corpo" x="1" y="1" width="168" height="168" rx="4" />
      <rect className="conteiner-caixa" x="31" y="37" width="108" height="62" />
      <path
        className="conteiner-nervuras"
        d="M47 45v46M59 45v46M71 45v46M83 45v46M95 45v46M107 45v46M119 45v46"
      />
      <path
        className="conteiner-cantos"
        d="M31 37h8v8h-8zM131 37h8v8h-8zM31 91h8v8h-8zM131 91h8v8h-8z"
      />
      <g className="conteiner-rotulo">
        <rect className="conteiner-caixa-do-rotulo" x="55" y="134" width="60" height="20" />
        <text className="conteiner-texto" x="85" y="149">
          Docker
        </text>
      </g>
      <circle className="conteiner-porta" cx="1" cy="85" r="8" />
      <circle className="conteiner-porta" cx="169" cy="85" r="8" />
    </svg>
  );
}

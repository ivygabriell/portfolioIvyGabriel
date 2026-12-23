// A peça Autenticação (design-system.md, "Peças do sistema"): o cadeado e a chave, com o rótulo
// JWT. Abre a seção sobre mim, ligada ao trilho, e dela sai o cordão do crachá (R-36). O nome
// acessível vem do idioma da página (R4).
import { useId } from 'react';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

export function Autenticacao({ idioma }: { idioma: Idioma }) {
  // O id do título é da instância: duas peças na mesma página não repetem o id.
  const nome = useId();
  return (
    <svg
      className="autenticacao"
      viewBox="0 0 170 170"
      role="img"
      aria-labelledby={nome}
      data-estado="ligada"
    >
      <title id={nome}>{TEXTOS[idioma].pecas.autenticacao}</title>
      <rect className="autenticacao-corpo" x="1" y="1" width="168" height="168" rx="4" />
      <path className="autenticacao-arco" d="M44 56V47a14 14 0 0 1 28 0v9" />
      <rect className="autenticacao-cadeado" x="33" y="55" width="50" height="44" rx="2" />
      <circle className="autenticacao-fechadura" cx="58" cy="71" r="4" />
      <path className="autenticacao-segredo" d="M58 72v11" />
      <path className="autenticacao-haste" d="M112 68h28M126 68v8M134 68v10" />
      <circle className="autenticacao-argola" cx="102" cy="68" r="10.5" />
      <g className="autenticacao-rotulo">
        <rect className="autenticacao-caixa-do-rotulo" x="65" y="134" width="40" height="20" />
        <text className="autenticacao-texto" x="85" y="149">
          JWT
        </text>
      </g>
      <circle className="autenticacao-porta autenticacao-porta-do-cordao" cx="1" cy="85" r="8" />
      <circle className="autenticacao-porta" cx="169" cy="85" r="8" />
    </svg>
  );
}

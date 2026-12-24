// A medalha do prêmio (R-19), em SVG, num quadro de 800 × 800. É enfeite: a colocação já está no
// título. A cor vem das classes do Sobre.css, e o volume, de sombras e luzes por cima dela.
export function Medalha({ lugar }: { lugar: string }) {
  return (
    <svg className="sobre-medalha" viewBox="0 0 800 800" aria-hidden="true">
      {/* As duas pontas da fita: a de trás e a da frente. */}
      <path className="sobre-sinal" d="M365 79L445 92L395 330L310 350Z" />
      <path className="sobre-sombra-fraca" d="M365 79L445 92L395 330L310 350Z" />
      <path className="sobre-sinal" d="M367 97L444 82L498 360L412 335Z" />
      <path className="sobre-sombra" d="M438 83L444 82L498 360L490 358Z" />
      {/* O disco: a borda de trás, mais escura, e a face. */}
      <ellipse className="sobre-ouro" cx="407" cy="517" rx="179" ry="187" />
      <ellipse className="sobre-sombra-forte" cx="407" cy="517" rx="179" ry="187" />
      <ellipse className="sobre-ouro" cx="393" cy="510" rx="179" ry="187" />
      <ellipse className="sobre-sombra-fraca" cx="393" cy="510" rx="179" ry="187" />
      {/* O aro claro, com a sombra dele. */}
      <ellipse className="sobre-aro-sombra" cx="394" cy="519" rx="152" ry="159" />
      <ellipse className="sobre-aro" cx="392" cy="515" rx="152" ry="159" />
      <text
        className={lugar.length > 3 ? 'sobre-lugar sobre-lugar-comprido' : 'sobre-lugar'}
        x="388"
        y="518"
      >
        {lugar}
      </text>
    </svg>
  );
}

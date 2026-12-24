// O que corre por trás dos bots na faixa "Quem constrói" (design-system.md, 1A): as três peças, as
// linhas de sinal e o selo da Revisão. Tudo é enfeite, sem nome. O HTML sai com tudo ligado, que é o
// estado parado; quem move é o QuemConstroi.css.

const DESENHOS = {
  /** A engrenagem da peça API. */
  api: {
    rotulo: 'Spring',
    desenho: (
      <>
        {[0, 45, 90, 135].map((giro) => (
          <rect
            key={giro}
            className="quem-constroi-azul"
            x="78"
            y="33"
            width="14"
            height="76"
            transform={`rotate(${giro} 85 71)`}
          />
        ))}
        <circle className="quem-constroi-azul" cx="85" cy="71" r="29" />
        <circle className="quem-constroi-papel" cx="85" cy="71" r="10" />
      </>
    ),
  },
  /** O cilindro do banco de dados. */
  banco: {
    rotulo: 'PostgreSQL',
    desenho: (
      <>
        <path className="quem-constroi-papel" d="M46 41v62c0 6 17 11 39 11s39-5 39-11V41" />
        <ellipse className="quem-constroi-papel" cx="85" cy="41" rx="39" ry="9" />
        <path className="quem-constroi-registro" d="M58 63h54M58 76h54" />
        <path className="quem-constroi-registro-novo" d="M58 89h30" />
      </>
    ),
  },
  /** O contêiner de carga da peça Contêiner. */
  docker: {
    rotulo: 'Docker',
    desenho: (
      <>
        <rect className="quem-constroi-azul" x="31" y="40" width="108" height="62" />
        <path
          className="quem-constroi-nervuras"
          d="M47 48v46M60 48v46M73 48v46M85 48v46M98 48v46M111 48v46M124 48v46"
        />
        <path
          className="quem-constroi-tinta"
          d="M31 40h8v8h-8zM131 40h8v8h-8zM31 94h8v8h-8zM131 94h8v8h-8z"
        />
      </>
    ),
  },
} as const;

type NomeDaPeca = keyof typeof DESENHOS;

/**
 * As camadas da peça: solta (tracejada e cinza), firme (a borda de tinta) e ligada (portas cheias). O
 * data-estado é o da faixa parada; com o laço, quem mostra a camada da vez é o QuemConstroi.css.
 */
function Peca({ nome }: { nome: NomeDaPeca }) {
  const { rotulo, desenho } = DESENHOS[nome];
  return (
    <svg
      className={`quem-constroi-peca quem-constroi-peca-${nome}`}
      viewBox="0 0 170 170"
      data-estado="ligada"
    >
      <rect className="quem-constroi-fundo" x="1" y="1" width="168" height="168" rx="6" />
      {desenho}
      <g className="quem-constroi-rotulo">
        <rect className="quem-constroi-papel" x="42" y="133" width="86" height="22" />
        <text className="quem-constroi-nome-da-peca" x="85" y="149">
          {rotulo}
        </text>
      </g>
      <g className="quem-constroi-solta">
        <rect x="1" y="1" width="168" height="168" rx="6" />
        <Portas />
      </g>
      <g className="quem-constroi-firme">
        <rect x="1" y="1" width="168" height="168" rx="6" />
        <Portas />
      </g>
      <g className="quem-constroi-ligada">
        <Portas />
      </g>
    </svg>
  );
}

function Portas() {
  return (
    <>
      <circle cx="1" cy="85" r="8" />
      <circle cx="169" cy="85" r="8" />
    </>
  );
}

export function CenarioDaFaixa() {
  return (
    <div className="quem-constroi-cenario" aria-hidden="true">
      <div className="quem-constroi-esteira" />
      {/* Do encaixe à peça pronta, e da peça pronta ao trilho. */}
      <div className="quem-constroi-linha quem-constroi-linha-tracejada" />
      <div className="quem-constroi-linha quem-constroi-linha-do-encaixe" />
      <div className="quem-constroi-linha quem-constroi-linha-do-trilho" />
      <Peca nome="api" />
      <Peca nome="banco" />
      <Peca nome="docker" />
      <svg className="quem-constroi-selo" viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="17" />
        <path d="M12 18l4 5 8-10" />
      </svg>
    </div>
  );
}

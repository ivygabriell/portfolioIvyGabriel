// A peça Tela (design-system.md, "Peças do sistema"): o formulário em miniatura, o rótulo React
// e as duas portas. Nenhuma página a usa: fica só para a imagem de prévia do link, até a imagem nova
// (issue #202), e aqui, porque o scripts/imagem-de-previa.mjs lê o CSS deste caminho.
interface Propriedades {
  /** Até que largura da tela a peça fica pequena, sem o rótulo, que não caberia. */
  pequenaAte: 767 | 1023;
}

export function PecaTela({ pequenaAte }: Propriedades) {
  return (
    <svg className={`peca-tela peca-tela-pequena-ate-${pequenaAte}`} viewBox="0 0 170 170">
      <rect className="peca-tela-corpo" x="1" y="1" width="168" height="168" rx="4" />
      <rect className="peca-tela-janela" x="33" y="34" width="102" height="74" rx="8" />
      <path className="peca-tela-campo" d="M47 47H121V57H47ZM47 65H121V75H47Z" />
      <rect className="peca-tela-sinal" x="47" y="83" width="42" height="12" />
      <g className="peca-tela-rotulo">
        <rect className="peca-tela-janela" x="58" y="134" width="52" height="20" />
        <text className="peca-tela-texto" x="84" y="149">
          React
        </text>
      </g>
      <circle className="peca-tela-sinal" cx="1" cy="85" r="8" />
      <circle className="peca-tela-sinal" cx="169" cy="85" r="8" />
    </svg>
  );
}

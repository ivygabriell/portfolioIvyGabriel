// A peça Tela da 404 (design-system.md, "Estados"): desligada, com o selo ✕ 404 e o cabo
// solto. É enfeite: quem a usa a esconde do leitor de tela, e a mensagem está no texto da página.
export function PecaTela() {
  return (
    <svg className="peca-tela" viewBox="0 0 170 170">
      <path className="peca-tela-cabo" d="M172 88 200 122" />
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
      <g className="peca-tela-selo">
        <circle className="peca-tela-erro" cx="6" cy="14" r="23" />
        <path className="peca-tela-x" d="M0-4 12 8M12-4 0 8" />
        <text className="peca-tela-texto peca-tela-texto-do-selo" x="6" y="25">
          404
        </text>
      </g>
    </svg>
  );
}

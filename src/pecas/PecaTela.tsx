// A peça Tela (design-system.md, "Peças do sistema"): o formulário em miniatura, o rótulo React
// e as duas portas. O topo a usa ligada, com nome (R4); a 404, desligada, como enfeite, com o
// cabo solto e o selo ✕ 404 que ela mesma desenha.
import type { ReactNode } from 'react';

interface Propriedades {
  /** O gancho de teste do design-system.md: o estado sai no HTML, sem depender do desenho. */
  estado: 'ligada' | 'desligada';
  /** Até que largura da tela a peça fica pequena, sem o rótulo, que não caberia. */
  pequenaAte: 767 | 1023;
  /** Com nome, a peça é uma imagem para o leitor de tela; sem ele, quem a usa a esconde. */
  nome?: { id: string; texto: string };
  /** O que fica por trás do corpo e o que fica na frente de tudo, como o cabo e o selo. */
  atras?: ReactNode;
  frente?: ReactNode;
}

export function PecaTela({ estado, pequenaAte, nome, atras, frente }: Propriedades) {
  return (
    <svg
      className={`peca-tela peca-tela-pequena-ate-${pequenaAte}`}
      viewBox="0 0 170 170"
      data-estado={estado}
      role={nome ? 'img' : undefined}
      aria-labelledby={nome?.id}
    >
      {nome && <title id={nome.id}>{nome.texto}</title>}
      {atras}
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
      {frente}
    </svg>
  );
}

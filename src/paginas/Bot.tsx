// Os bots da identidade (design-system.md, "Bots"), parados e olhando para a frente. O corpo
// de todos termina na mesma altura, e as pernas, o visor e os olhos são os mesmos. O desenho
// não tem nome: quem o usa o esconde do leitor de tela ou o nomeia.
import type { ReactNode } from 'react';

export type NomeDoBot = 'lead' | 'designer' | 'builder' | 'revisao';

interface Desenho {
  largura: number;
  /** O visor: a altura do centro e a largura. */
  visor: readonly [altura: number, largura: number];
  corpo: ReactNode;
  acessorio: ReactNode;
}

// Estratégia como mapa: cada bot é a forma e o acessório dele. A caixa tem 148 de altura.
const DESENHOS: Readonly<Record<NomeDoBot, Desenho>> = {
  lead: {
    largura: 76,
    visor: [73, 46],
    corpo: <rect className="bot-lead" x="2" y="28" width="72" height="96" rx="4" />,
    acessorio: <path className="bot-cheio" d="M38 28V2H62V15H38" />,
  },
  designer: {
    largura: 96,
    visor: [75, 58],
    corpo: <circle className="bot-designer" cx="48" cy="78" r="46" />,
    acessorio: <path className="bot-cheio" d="M48 32V8M48 2 54 8 48 14 42 8Z" />,
  },
  builder: {
    largura: 108,
    visor: [88, 64],
    corpo: <rect className="bot-builder" x="2" y="52" width="104" height="72" rx="2" />,
    acessorio: <path className="bot-plugue" d="M41 52V38M67 52V38" />,
  },
  revisao: {
    largura: 88,
    visor: [75, 52],
    corpo: (
      <path className="bot-revisao" d="M2 74a42 42 0 0 1 84 0v48a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z" />
    ),
    acessorio: (
      <>
        <circle cx="74" cy="14" r="12" />
        <path d="M65 25 73 36" />
      </>
    ),
  },
};

/** `className` é o lugar do bot em quem o usa, como `estacao-bot` na estação do rodapé. */
export function Bot({ nome, className }: { nome: NomeDoBot; className: string }) {
  const { largura, visor, corpo, acessorio } = DESENHOS[nome];
  const [altura, larguraDoVisor] = visor;
  const meio = largura / 2;
  return (
    <svg className={`${className} bot`} viewBox={`0 0 ${largura} 148`} data-bot={nome}>
      <path
        className="bot-perna"
        d={`M${meio - 11} 124V144H${meio - 17}M${meio + 11} 124V144H${meio + 17}`}
      />
      {/* As partes que se movem na faixa "Quem constrói" (QuemConstroi.css): o acessório e a pupila. */}
      <g data-parte="acessorio">{acessorio}</g>
      {corpo}
      <rect
        className="bot-tinta"
        x={meio - larguraDoVisor / 2}
        y={altura - 12}
        width={larguraDoVisor}
        height="24"
        rx="12"
      />
      {[meio - 8, meio + 8].map((x) => (
        <g key={x}>
          <circle className="bot-olho" cx={x} cy={altura} r="8" />
          <circle className="bot-tinta" cx={x} cy={altura} r="3.5" data-parte="pupila" />
        </g>
      ))}
    </svg>
  );
}

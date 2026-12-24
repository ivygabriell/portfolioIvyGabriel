// As ilustrações dos projetos, em SVG: cada desenho é uma lista de formas simples num quadro de
// 1040 × 800. A cor vem das classes do Projetos.css, e o volume, de sombras e luzes por cima dela.
import type { ReactNode } from 'react';
import type { Ilustracao as Nome } from '../../../conteudo/esquemas';

const QUADRO = '0 0 1040 800';

/** Um retângulo inclinado, como o cartão visto de lado: o skewY desce o lado direito. */
function Cartao() {
  return (
    <g transform="skewY(10.5)">
      <rect className="projetos-tinta" x="274" y="131" width="502" height="340" rx="14" />
      <rect className="projetos-luz-fraca" x="274" y="131" width="502" height="340" rx="14" />
      <rect className="projetos-tinta" x="268" y="141" width="500" height="333" rx="12" />
      <rect className="projetos-mostarda" x="313" y="226" width="87" height="70" rx="9" />
      <rect className="projetos-branco" x="318" y="402" width="214" height="20" rx="5" />
      <path className="projetos-onda" d="M632 240Q660 272 632 303M657 209Q713 272 657 334" />
      <path className="projetos-onda" d="M683 178Q763 272 683 365" />
    </g>
  );
}

/** Um cubo visto de cima: x e y são os da ponta de trás. A face de cima fica com a cor cheia. */
function Cubo({ x, y, cor }: { x: number; y: number; cor: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path className={cor} d="M0 5L61 39V111L0 145L-61 111V39Z" />
      <path className="projetos-sombra-fraca" d="M-66 41L0 78V150L-61 116Q-66 113 -66 108Z" />
      <path className="projetos-sombra" d="M66 41L0 78V150L61 116Q66 113 66 108Z" />
    </g>
  );
}

const LADO = [0, 1, 2, 3];

/** Dezesseis cubos em quatro filas, de trás para a frente. O laranja sai do lugar e sobe. */
function Cubos() {
  return LADO.flatMap((fila) =>
    LADO.map((coluna) => {
      const saiu = fila === 2 && coluna === 2;
      const x = 520 + (coluna - fila) * 91;
      const y = 218 + (coluna + fila) * 51.5 - (saiu ? 103 : 0);
      return (
        <Cubo
          key={`${fila}-${coluna}`}
          x={x}
          y={y}
          cor={saiu ? 'projetos-sinal' : 'projetos-branco'}
        />
      );
    }),
  );
}

/** Uma moeda deitada: o corpo, o vão escuro embaixo e, por cima, a tampa mais clara. */
function Moeda({ y, cor }: { y: number; cor: string }) {
  return (
    <g transform={`translate(0 ${y})`}>
      <path className={cor} d="M-115 0V52A115 43 0 0 0 115 52V0Z" />
      <path className="projetos-sombra-fraca" d="M-115 0V52A115 43 0 0 0 115 52V0Z" />
      <path className="projetos-luz" d="M86 29L100 21V69L86 77Z" />
      <path className="projetos-vao" d="M-115 53A115 43 0 0 0 115 53" />
      <ellipse className={cor} rx="115" ry="43" />
      <ellipse className="projetos-luz-fraca" rx="115" ry="43" />
    </g>
  );
}

/** Uma pilha, de baixo para cima: as douradas e uma branca no alto. */
function Pilha({ x, alto, douradas }: { x: number; alto: number; douradas: number }) {
  return (
    <g transform={`translate(${x} ${alto})`}>
      {Array.from({ length: douradas }, (_, i) => (
        <Moeda key={i} y={43 + (douradas - i) * 57} cor="projetos-mostarda" />
      ))}
      <Moeda y={43} cor="projetos-branco" />
    </g>
  );
}

function Moedas() {
  return (
    <>
      <Pilha x={283} alto={316} douradas={2} />
      <Pilha x={520} alto={255} douradas={4} />
      <Pilha x={757} alto={364} douradas={3} />
    </>
  );
}

/** Uma esfera de raio 100, com a sombra embaixo e dois reflexos, no tamanho pedido. */
function Esfera({ x, y, raio, cor }: { x: number; y: number; raio: number; cor: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${raio / 100})`}>
      <circle className={cor} r="100" />
      <path
        className="projetos-sombra-fraca"
        d="M-98 20A100 100 0 0 0 98 20A112 90 0 0 1 -98 20Z"
      />
      <path
        className="projetos-sombra-fraca"
        d="M-87 50A100 100 0 0 0 87 50A112 80 0 0 1 -87 50Z"
      />
      <path
        className="projetos-luz"
        d="M-78 -22Q-66 -66 -20 -80L-12 -42L-10 -16L-44 -18L-46 -34Z"
      />
      <path className="projetos-luz" d="M58 -66Q100 -8 62 60L42 60Q58 0 40 -36Z" />
    </g>
  );
}

function Esferas() {
  const hastes = 'M455 308L336 432M497 325L450 520M572 314L684 480M325 505L400 552M505 566L660 545';
  return (
    <>
      <Esfera x={286} y={481} raio={76} cor="projetos-cobalto" />
      <Esfera x={520} y={239} raio={94} cor="projetos-branco" />
      <path className="projetos-haste" d={hastes} />
      <path className="projetos-brilho" d={hastes} />
      <Esfera x={437} y={576} raio={76} cor="projetos-verdete" />
      <Esfera x={719} y={535} raio={76} cor="projetos-mostarda" />
    </>
  );
}

// Estratégia como mapa: o desenho e a sombra que ele faz no chão.
const DESENHOS: Readonly<Record<Nome, { Desenho: () => ReactNode; sombra: string }>> = {
  cartao: { Desenho: Cartao, sombra: 'M250 520L770 450L960 488L790 612L760 632Z' },
  cubos: { Desenho: Cubos, sombra: 'M165 490L520 235L600 240L905 435L860 490L520 690Z' },
  moedas: {
    Desenho: Moedas,
    sombra: 'M150 520L400 545L640 380L760 480L980 510Q1000 545 860 640L760 684L390 590Z',
  },
  esferas: {
    Desenho: Esferas,
    sombra:
      'M190 575Q240 530 370 560L520 540Q560 440 700 430Q850 420 830 470L720 560Q870 560 860 600Q820 650 650 625L540 650Q440 690 340 655L370 595Q230 610 190 575Z',
  },
};

/**
 * O desenho de um projeto, na largura de quem o contém. É enfeite: o nome do projeto fica no texto
 * ao lado. A malha é o mesmo desenho só no traço: aparece na montagem, antes da cor chegar.
 */
export function Ilustracao({ nome }: { nome: Nome }) {
  const { Desenho, sombra } = DESENHOS[nome];
  return (
    <span className="projetos-ilustracao" aria-hidden="true">
      <svg className="projetos-malha" viewBox={QUADRO}>
        <Desenho />
      </svg>
      <svg className="projetos-chao" viewBox={QUADRO}>
        <path className="projetos-sombra" d={sombra} />
      </svg>
      <svg className="projetos-cheia" viewBox={QUADRO}>
        <Desenho />
      </svg>
    </span>
  );
}

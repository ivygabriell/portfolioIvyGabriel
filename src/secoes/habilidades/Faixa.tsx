// A faixa das categorias, com o bot em cima (R-11). Enquanto ninguém mexe, ele passeia de uma em uma;
// quando alguém escolhe, pula para a escolhida e fica ali.
import { useEffect, useRef, useState } from 'react';
import { Bot } from '../../bots/Bot';
import type { CategoriaNaCaixa } from './Caixa';
import { COR_DO_BOT } from './cores';

// O tempo do passeio em cada categoria (token --duracao-habilidades-passeio).
const PASSEIO = 1700;
const PULO = 360;

interface Propriedades {
  readonly rotulo: string;
  readonly categorias: readonly CategoriaNaCaixa[];
  readonly escolhida: number | undefined;
  readonly aoEscolher: (posicao: number) => void;
  /** Com tudo montado, a categoria em que o bot pisa fica na cor dela. */
  readonly montada: boolean;
  readonly anima: boolean;
  readonly largura: number;
}

export function Faixa({
  rotulo,
  categorias,
  escolhida,
  aoEscolher,
  montada,
  anima,
  largura,
}: Propriedades) {
  const faixa = useRef<HTMLDivElement>(null);
  const bot = useRef<HTMLSpanElement>(null);
  const [passeio, setPasseio] = useState({ onde: 0, sentido: 1 });
  const [mexendo, setMexendo] = useState(false);
  // Quem rolou a faixa com o dedo ou com a roda manda nela: o passeio não a rola de volta.
  const rolou = useRef(false);
  const { onde } = passeio;
  const passeando = anima && !mexendo && escolhida === undefined && categorias.length > 1;

  useEffect(() => {
    if (!passeando) return;
    const vez = setTimeout(() => {
      // Vai até a ponta e volta, sempre para a vizinha.
      const naPonta = categorias[onde + passeio.sentido] === undefined;
      const sentido = naPonta ? -passeio.sentido : passeio.sentido;
      setPasseio({ onde: onde + sentido, sentido });
    }, PASSEIO);
    return () => clearTimeout(vez);
  }, [passeando, categorias, onde, passeio.sentido]);

  // O bot fica no meio da categoria em que está. O caminho até lá é a transição do CSS.
  useEffect(() => {
    const botao = faixa.current?.querySelectorAll('button')[onde];
    if (!botao || !bot.current) return;
    const meio = botao.offsetLeft + botao.offsetWidth / 2;
    bot.current.style.translate = `${meio}px`;
    if (escolhida === undefined && rolou.current) return;
    faixa.current?.scrollTo({ left: meio - faixa.current.clientWidth / 2, behavior: 'smooth' });
  }, [onde, escolhida, largura]);

  // O pulo, só quando ele troca de lugar.
  const antes = useRef(onde);
  useEffect(() => {
    if (antes.current === onde) return;
    antes.current = onde;
    bot.current?.firstElementChild?.animate(
      [
        { translate: '0 0', easing: 'ease-out' },
        { translate: '0 -45%', easing: 'ease-in' },
        { translate: '0 0' },
      ],
      PULO,
    );
  }, [onde]);

  const aoRolar = () => {
    rolou.current = true;
  };
  return (
    <div
      ref={faixa}
      className="habilidades-faixa"
      role="group"
      aria-label={rotulo}
      onPointerEnter={() => setMexendo(true)}
      onPointerLeave={() => setMexendo(false)}
      onFocus={() => setMexendo(true)}
      onBlur={() => setMexendo(false)}
      onWheel={aoRolar}
      onTouchMove={aoRolar}
    >
      {categorias.map(({ id, nome, cor }, posicao) => (
        <button
          key={id}
          type="button"
          className={`habilidades-botao habilidades-cor-${cor}`}
          aria-pressed={posicao === escolhida}
          data-com-o-bot={(montada && posicao === onde) || undefined}
          onClick={() => {
            setPasseio({ onde: posicao, sentido: 1 });
            aoEscolher(posicao);
          }}
        >
          {nome}
        </button>
      ))}
      <span ref={bot} className={`habilidades-bot habilidades-cor-${categorias[onde]?.cor}`}>
        <Bot cor={COR_DO_BOT[categorias[onde]?.cor ?? 'ia']} tamanho="habilidades" />
      </span>
    </div>
  );
}

// "Voltar ao topo" (R-06): um link comum, com o bot dentro. Com movimento, o bot dá um pulinho de vez
// em quando e, no clique, decola e sobe com a página. Quem leva a rolagem e o foco ao nome é sempre o
// link: a decolagem só vem antes dele.
import { useRef, useState, type MouseEvent } from 'react';
import { Bot, type CorDoBot } from '../../bots/Bot';
import { useOlhos } from '../../bots/olhos';
import { useMovimento } from '../../ilhas/movimento';
import { decolar } from './decolagem';

export interface PropriedadesDoVoltarAoTopo {
  readonly texto: string;
}

// Sinal, mostarda, cobalto e verdete, uma a cada pulinho.
const CORES: readonly CorDoBot[] = ['topo', 'designer', 'builder', 'revisao'];
/** Quantas vezes a cor troca na subida: passa pelas quatro. */
const TROCAS = 6;

export function VoltarAoTopo({ texto }: PropriedadesDoVoltarAoTopo) {
  const link = useRef<HTMLAnchorElement>(null);
  const bot = useRef<HTMLSpanElement>(null);
  const ceu = useRef<HTMLSpanElement>(null);
  const [troca, setTroca] = useState(0);
  const [fase, setFase] = useState<'abaixa' | 'voa' | 'pousou'>();
  const subindo = fase === 'abaixa' || fase === 'voa';
  const anima = useMovimento(bot);
  useOlhos(bot, anima, ceu);

  const proximaCor = () => setTroca((atual) => atual + 1);

  function aoClicar(evento: MouseEvent) {
    // Sem movimento, já no topo ou para abrir em outro lugar, o link faz o que sempre faz.
    const emOutroLugar = evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey;
    if (!anima || scrollY < 1 || emOutroLugar) return;
    evento.preventDefault();
    if (subindo || !bot.current) return;
    setFase('abaixa');
    decolar(bot.current, {
      aoVoar: (momento) => {
        setFase('voa');
        setTroca(troca + Math.floor(momento * TROCAS));
      },
      aoAcabar: (chegou) => {
        setFase('pousou');
        if (chegou) link.current?.click();
      },
    });
  }

  return (
    <a
      ref={link}
      className="rodape-topo"
      href="#topo"
      onClick={aoClicar}
      data-pulando={anima && !subindo}
      data-fase={fase}
    >
      <span className="rodape-pista">
        <span ref={ceu} className="rodape-ceu" />
        {/* Cada volta da animação do CSS é um pulinho. */}
        <span
          ref={bot}
          className="rodape-bot"
          onAnimationStart={proximaCor}
          onAnimationIteration={proximaCor}
        >
          <Bot cor={CORES[troca % CORES.length] ?? 'topo'} tamanho="rodape" />
        </span>
      </span>
      <span className="rodape-voltar">{texto}</span>
    </a>
  );
}

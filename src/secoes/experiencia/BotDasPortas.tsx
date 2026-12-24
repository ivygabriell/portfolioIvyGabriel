// O bot em cima da porta (R-05). O lugar é do CSS: lado a lado, pela conta das larguras; uma porta
// sobre a outra, pela altura medida aqui. Ao mudar de porta, ele salta e se achata na chegada.
import { useEffect, useRef } from 'react';
import { Bot, type CorDoBot } from '../../bots/Bot';

interface PropriedadesDoBot {
  readonly cor: CorDoBot;
  /** A posição da porta em que ele está. */
  readonly qual: number;
  readonly ladoALado: boolean;
  readonly anima: boolean;
  readonly aoTocar: () => void;
}

/** A subida e a descida, e depois o achatar da chegada. O caminho para o lado é a transição do CSS. */
function saltar(lugar: HTMLElement, corpo: HTMLElement, altura: number): void {
  // Se a porta mudar no meio do salto, o novo parte de onde o bot está.
  const daqui = getComputedStyle(corpo).translate;
  for (const anterior of corpo.getAnimations()) anterior.cancel();
  // A mesma do caminho para o lado. O navegador a dá em segundos.
  const duracao = parseFloat(getComputedStyle(lugar).transitionDuration) * 1000;
  corpo.animate(
    [
      { translate: daqui, easing: 'ease-out' },
      { translate: `0 ${-altura}px`, easing: 'ease-in' },
      { translate: '0 0' },
    ],
    duracao,
  );
  corpo.animate([{ scale: '1' }, { scale: '1.14 0.82' }, { scale: '0.96 1.05' }, { scale: '1' }], {
    delay: duracao,
    duration: 320,
    easing: 'ease-out',
  });
}

export function BotDasPortas({ cor, qual, ladoALado, anima, aoTocar }: PropriedadesDoBot) {
  const lugar = useRef<HTMLDivElement>(null);
  const corpo = useRef<HTMLDivElement>(null);
  const antes = useRef(qual);

  // A altura das portas depende do texto: muda com a largura da tela e com o tamanho da letra.
  useEffect(() => {
    const bot = lugar.current;
    const portas = bot?.parentElement;
    if (!portas) return;
    const vigia = new ResizeObserver(() => {
      const porta = portas.children[qual] as HTMLElement;
      bot.style.setProperty('--topo', `${porta.offsetTop}px`);
    });
    vigia.observe(portas);
    return () => vigia.disconnect();
  }, [qual]);

  useEffect(() => {
    const mudou = antes.current !== qual;
    antes.current = qual;
    if (!mudou || !anima || !lugar.current || !corpo.current) return;
    saltar(lugar.current, corpo.current, ladoALado ? corpo.current.offsetWidth * 1.1 : 90);
  }, [qual, ladoALado, anima]);

  return (
    <div ref={lugar} className="experiencia-bot" aria-hidden="true" onPointerDown={aoTocar}>
      <div ref={corpo} className="experiencia-corpo">
        <Bot cor={cor} tamanho="experiencia" />
      </div>
    </div>
  );
}

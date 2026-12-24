// Os olhos dos bots (design-system.md, "Bots"): só a pupila se move, até 4 unidades do desenho a
// partir do centro. Aqui fica a conta e a escuta; quem move é o QuemConstroi.css, pelas variáveis
// --olhar-x e --olhar-y de cada bot.
import { useEffect, useRef, type RefObject } from 'react';
import type { NomeDoBot } from '../paginas/Bot';

interface Ponto {
  readonly x: number;
  readonly y: number;
}

/** O quanto a pupila sai do centro do olho, que tem raio 8. */
export const ALCANCE = 4;
/** A distância, em px, a partir da qual a pupila já chega à borda. */
const DE_LONGE = 120;

export function desvioDoOlhar(olho: Ponto, alvo: Ponto | undefined): Ponto {
  if (!alvo) return { x: 0, y: 0 };
  const [dx, dy] = [alvo.x - olho.x, alvo.y - olho.y];
  const distancia = Math.hypot(dx, dy);
  if (distancia === 0) return { x: 0, y: 0 };
  const passo = (ALCANCE * Math.min(1, distancia / DE_LONGE)) / distancia;
  return { x: dx * passo, y: dy * passo };
}

function centroDe(elemento: Element): Ponto {
  const { x, y, width, height } = elemento.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}

/**
 * Os olhos seguem o ponteiro, o último toque e o foco do teclado; com um bot falando, os outros
 * olham para ele. Só escuta enquanto `ativos`: com a faixa fora da tela ou com menos movimento, não
 * há ouvinte nem quadro pedido.
 */
export function useOlhos(
  faixa: RefObject<HTMLElement | null>,
  ativos: boolean,
  falando: NomeDoBot | undefined,
): void {
  // Fica fora do efeito: o bot que começa ou para de falar não apaga onde a pessoa está. Do foco
  // guarda o elemento, que muda de lugar quando a página rola.
  const pessoa = useRef<Ponto | Element>(undefined);
  const ultimoFoco = useRef<Element>(undefined);

  // Quem chega pelo Tab recebe o foco antes de a faixa aparecer, quando ainda não há ouvinte. O foco
  // já visto não conta de novo: depois dele, a pessoa pode ter usado o mouse.
  useEffect(() => {
    const focado = document.activeElement;
    if (!ativos || !focado?.matches(':focus-visible') || focado === ultimoFoco.current) return;
    pessoa.current = ultimoFoco.current = focado;
  }, [ativos]);

  useEffect(() => {
    const lugar = faixa.current;
    if (!ativos || !lugar) return;
    let quadro: number | undefined;

    const olhar = () => {
      quadro = undefined;
      const bots = [...lugar.querySelectorAll<SVGElement>('[data-bot]')].map((bot) => ({
        bot,
        centro: centroDe(bot),
        fala: bot.dataset.bot === falando,
      }));
      const orador = bots.find(({ fala }) => fala)?.centro;
      const onde = pessoa.current instanceof Element ? centroDe(pessoa.current) : pessoa.current;
      for (const { bot, centro, fala } of bots) {
        const { x, y } = desvioDoOlhar(centro, fala ? onde : (orador ?? onde));
        bot.style.setProperty('--olhar-x', `${x.toFixed(2)}px`);
        bot.style.setProperty('--olhar-y', `${y.toFixed(2)}px`);
      }
    };
    // O ponteiro avisa muitas vezes por quadro: a conta é feita uma vez só.
    const pedirUmQuadro = () => {
      quadro ??= requestAnimationFrame(olhar);
    };
    const aoApontar = ({ clientX: x, clientY: y }: PointerEvent) => {
      pessoa.current = { x, y };
      pedirUmQuadro();
    };
    const aoReceberOFoco = ({ target }: FocusEvent) => {
      if (!(target instanceof Element) || !target.matches(':focus-visible')) return;
      pessoa.current = ultimoFoco.current = target;
      pedirUmQuadro();
    };

    pedirUmQuadro();
    document.addEventListener('pointermove', aoApontar, { passive: true });
    document.addEventListener('pointerdown', aoApontar, { passive: true });
    document.addEventListener('focusin', aoReceberOFoco);
    document.addEventListener('scroll', pedirUmQuadro, { passive: true });
    return () => {
      if (quadro !== undefined) cancelAnimationFrame(quadro);
      document.removeEventListener('pointermove', aoApontar);
      document.removeEventListener('pointerdown', aoApontar);
      document.removeEventListener('focusin', aoReceberOFoco);
      document.removeEventListener('scroll', pedirUmQuadro);
    };
  }, [faixa, ativos, falando]);
}

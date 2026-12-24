// Qual projeto do letreiro está aberto (R-03). O HTML chega com todos abertos, e o letreiro fica
// com um só quando isso não move o que a pessoa lê. Depois, quem troca é ela.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';

type Lista = RefObject<HTMLElement | null>;

function achar(lista: Lista, seletor: string): HTMLElement[] {
  return [...(lista.current?.querySelectorAll<HTMLElement>(seletor) ?? [])];
}

// O espaço entre o nome escolhido e o alto da tela.
const RESPIRO = 16;

/** Fechar os projetos de cima levaria o nome para fora da tela: a página rola o que falta. */
function manterNaTela(lista: Lista, escolhido: number): void {
  const nome = achar(lista, '.projetos-nome')[escolhido];
  if (!nome) return;
  const fecha = achar(lista, '.projetos-item')
    .slice(0, escolhido)
    .filter((item) => item.hasAttribute('data-aberto'))
    .reduce((soma, item) => soma + alturaDe(item.querySelector('.projetos-detalhe')), 0);
  const topo = nome.getBoundingClientRect().top - fecha;
  if (topo < RESPIRO) window.scrollBy({ top: topo - RESPIRO });
}

const alturaDe = (elemento: Element | null | undefined) =>
  elemento instanceof HTMLElement ? elemento.offsetHeight : 0;

export function useEscolha(lista: Lista) {
  // Sem número, todos estão abertos.
  const [aberto, setAberto] = useState<number>();
  // A troca só se move depois que a pessoa escolhe.
  const [escolheu, setEscolheu] = useState(false);
  const mouse = useRef<{ x: number; y: number }>(undefined);

  function escolher(projeto: number): void {
    if (projeto === aberto) return;
    manterNaTela(lista, projeto);
    setEscolheu(true);
    setAberto(projeto);
  }

  // De todos abertos a um só: espera o que vai fechar, e o que vem depois, sair da tela.
  useEffect(() => {
    if (aberto !== undefined) return;
    const naTela = new Set<Element>();
    const vigia = new IntersectionObserver((entradas) => {
      for (const { target, isIntersecting } of entradas)
        if (isIntersecting) naTela.add(target);
        else naTela.delete(target);
      if (naTela.size > 0 || !lista.current) return;
      const fim = () => lista.current?.getBoundingClientRect().bottom ?? 0;
      const antes = fim();
      flushSync(() => setAberto(0));
      // Com a lista acima da tela, a página encurta por cima. O navegador compensa sozinho, menos
      // o Safari antigo. https://developer.mozilla.org/docs/Web/CSS/overflow-anchor
      if (antes <= 0 && !CSS.supports('overflow-anchor', 'auto'))
        window.scrollBy({ top: fim() - antes, behavior: 'instant' });
    });
    const [, segundo, ...resto] = achar(lista, '.projetos-item');
    const detalhe = segundo?.querySelector('.projetos-detalhe');
    if (detalhe) for (const alvo of [detalhe, ...resto]) vigia.observe(alvo);
    return () => vigia.disconnect();
  }, [lista, aberto]);

  // O mouse abre o nome a que chega. Quando é a página que se move, o nome passa a estar também no
  // lugar de onde o mouse veio, e nada troca. O dedo não conta: ele abre com o toque.
  useEffect(() => {
    const nomeEm = (elemento: Element | null) => elemento?.closest<HTMLElement>('.projetos-nome');
    function aoMover({ target, clientX: x, clientY: y, pointerType }: PointerEvent): void {
      if (pointerType !== 'mouse') return;
      const deOnde = mouse.current;
      mouse.current = { x, y };
      if (aberto === undefined || !deOnde || !(target instanceof Element)) return;
      const nome = nomeEm(target);
      if (!nome || nome === nomeEm(document.elementFromPoint(deOnde.x, deOnde.y))) return;
      // Quem anda pelo teclado dentro do detalhe não o perde com um esbarrão no mouse.
      const focado = document.activeElement;
      if (focado?.closest('.projetos-detalhe') && focado.matches(':focus-visible')) return;
      const projeto = achar(lista, '.projetos-nome').indexOf(nome);
      if (projeto >= 0) escolher(projeto);
    }
    document.addEventListener('pointermove', aoMover);
    return () => document.removeEventListener('pointermove', aoMover);
  });

  return { aberto, escolheu, escolher };
}

/** As setas levam o foco ao nome de cima ou ao de baixo, e dão a volta. */
export function andarComAsSetas(lista: Lista, evento: KeyboardEvent, deQual: number): void {
  const passo = { ArrowUp: -1, ArrowDown: 1 }[evento.key];
  if (!passo) return;
  evento.preventDefault();
  const botoes = achar(lista, '.projetos-nome button');
  botoes[(deQual + passo + botoes.length) % botoes.length]?.focus();
}

/**
 * Diz ao CSS onde o disco para: a altura dos nomes antes do aberto, a do nome dele e a da lista
 * inteira. São as alturas de quando a troca acaba, porque o disco e o detalhe se movem juntos.
 */
export function useMedidas(lista: Lista, aberto: number | undefined): void {
  useLayoutEffect(() => {
    if (aberto === undefined || !lista.current) return;
    const { style } = lista.current;
    const nomes = achar(lista, '.projetos-nome');
    const detalhe = achar(lista, '.projetos-info')[aberto];
    const medir = () => {
      const altura = (quais: HTMLElement[]) =>
        quais.reduce((soma, nome) => soma + alturaDe(nome), 0);
      style.setProperty('--projetos-antes', `${altura(nomes.slice(0, aberto))}px`);
      style.setProperty('--projetos-nome', `${alturaDe(nomes[aberto])}px`);
      style.setProperty('--projetos-fim', `${altura(nomes) + alturaDe(detalhe)}px`);
    };
    medir();
    const vigia = new ResizeObserver(medir);
    for (const medido of [...nomes, detalhe]) if (medido) vigia.observe(medido);
    return () => vigia.disconnect();
  }, [lista, aberto]);
}

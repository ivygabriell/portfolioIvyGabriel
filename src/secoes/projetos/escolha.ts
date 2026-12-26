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

// Com a fração de px, que o offsetHeight arredonda: somada nome a nome, ela tiraria o disco do lugar.
const alturaDe = (elemento: Element | null | undefined) =>
  elemento?.getBoundingClientRect().height ?? 0;
const somarAlturas = (elementos: HTMLElement[]) =>
  elementos.reduce((soma, elemento) => soma + alturaDe(elemento), 0);

// O espaço entre o nome escolhido e o alto da tela.
const RESPIRO = 16;

/** Fechar os projetos de cima levaria o nome para fora da tela: a página rola o que falta. */
function manterNaTela(lista: Lista, escolhido: number): void {
  const nome = achar(lista, '.projetos-nome')[escolhido];
  if (!nome) return;
  // O que já está fechado mede zero.
  const fecha = somarAlturas(achar(lista, '.projetos-detalhe').slice(0, escolhido));
  const topo = nome.getBoundingClientRect().top - fecha;
  if (topo < RESPIRO) window.scrollBy({ top: topo - RESPIRO });
}

// O link com o foco sumiria debaixo de quem anda pelo teclado.
const oFocoSumiria = () =>
  document.activeElement?.closest('.projetos-item:not(:first-child) .projetos-detalhe') != null;

// Fechar o que está acima da tela encurta a página por cima, e o que se lê sai do lugar: o Safari
// antigo não compensa a rolagem, e o WebKit de hoje erra perto do fim da página. Por isso os
// projetos só fecham abaixo da tela. Com esta margem, o vigia avisa também quando a página pula do
// fim para o alto, sem passar por eles.
const DA_TELA_PARA_CIMA = { rootMargin: '99999px 0px 0px' };

/** As medidas da página, em px. */
interface Medidas {
  /** A altura da tela. */
  tela: number;
  /** Onde começa o que vai fechar, contado do alto da página. */
  comeco: number;
  /** Quanto a página ainda rola para baixo. */
  resto: number;
  /** A altura do que vai fechar. */
  some: number;
}

/**
 * A exceção é a tela alta: nela, o que vai fechar aparece já com a página no alto, e nunca fica
 * abaixo da tela. Ali os projetos fecham acima dela, se o que resta para rolar cobre o que some: é
 * quando o navegador compensa sem errar.
 */
export function podeFecharAcima({ tela, comeco, resto, some }: Medidas): boolean {
  return comeco <= tela && resto > some;
}

function medirAPagina(lista: Lista): Medidas {
  const vaoFechar = achar(lista, '.projetos-detalhe').slice(1);
  return {
    tela: window.innerHeight,
    comeco: (vaoFechar[0]?.getBoundingClientRect().top ?? 0) + window.scrollY,
    resto: document.documentElement.scrollHeight - window.innerHeight - window.scrollY,
    some: somarAlturas(vaoFechar),
  };
}

// https://developer.mozilla.org/docs/Web/CSS/overflow-anchor
const oNavegadorCompensa = () => CSS.supports('overflow-anchor', 'auto');

// O tempo em que um clique ainda é o que vinha para o nome, em ms.
const ESPERA = 700;

export function useEscolha(lista: Lista) {
  // Sem número, todos estão abertos.
  const [aberto, setAberto] = useState<number>();
  // A troca só se move depois que a pessoa escolhe.
  const [escolheu, setEscolheu] = useState(false);
  const mouse = useRef<{ x: number; y: number }>(undefined);
  const abriuComOMouse = useRef(-ESPERA);

  function escolher(projeto: number): void {
    if (projeto === aberto) return;
    manterNaTela(lista, projeto);
    setEscolheu(true);
    setAberto(projeto);
  }

  // De todos abertos a um só: espera o segundo detalhe, o primeiro que fecha, ficar abaixo da tela.
  useEffect(() => {
    if (aberto !== undefined) return;
    const [, segundo] = achar(lista, '.projetos-detalhe');
    const vigia = new IntersectionObserver(() => {
      // O aviso pode chegar atrasado, com a página já adiante: vale onde o detalhe está agora. E fecha
      // na hora, antes que outra rolagem entre no meio.
      const abaixo = segundo && segundo.getBoundingClientRect().top >= window.innerHeight;
      if (abaixo && !oFocoSumiria()) flushSync(() => setAberto(0));
    }, DA_TELA_PARA_CIMA);
    if (segundo) vigia.observe(segundo);
    // A exceção da tela alta. Espera a rolagem parar, porque fechar no meio dela mudaria o lugar para
    // onde o menu leva; e a seção inteira sair, porque, com o pé dela à vista, o navegador se guia por
    // ela e não compensa.
    function aoPararDeRolar(): void {
      const secao = lista.current?.closest('section');
      if (!secao || secao.getBoundingClientRect().bottom >= 0 || oFocoSumiria()) return;
      if (podeFecharAcima(medirAPagina(lista)) && oNavegadorCompensa()) setAberto(0);
    }
    document.addEventListener('scrollend', aoPararDeRolar);
    return () => {
      vigia.disconnect();
      document.removeEventListener('scrollend', aoPararDeRolar);
    };
  }, [lista, aberto]);

  // O mouse abre o nome a que chega. Quando é a página que se move, o nome passa a estar também no
  // lugar de onde o mouse veio, e nada troca. O dedo não conta: ele abre com o toque.
  // Ao abrir, o nome sobe, e um link do detalhe fica onde ele estava: o clique que já vinha para o
  // nome não sai do site.
  useEffect(() => {
    const nomeEm = (elemento: Element | null) => elemento?.closest<HTMLElement>('.projetos-nome');
    function aoMover(evento: PointerEvent): void {
      const { target, clientX: x, clientY: y, pointerType } = evento;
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
      if (projeto < 0 || projeto === aberto) return;
      abriuComOMouse.current = evento.timeStamp;
      escolher(projeto);
    }
    function aoClicar(evento: MouseEvent): void {
      const link = evento.target instanceof Element && evento.target.closest('.projetos-link');
      if (link && evento.timeStamp - abriuComOMouse.current < ESPERA) evento.preventDefault();
    }
    document.addEventListener('pointermove', aoMover);
    document.addEventListener('click', aoClicar);
    return () => {
      document.removeEventListener('pointermove', aoMover);
      document.removeEventListener('click', aoClicar);
    };
  });

  return { aberto, escolheu, escolher };
}

/** As setas levam o foco ao nome de cima ou ao de baixo, e dão a volta. */
export function andarComAsSetas(lista: Lista, evento: KeyboardEvent, deQual: number): void {
  const passo = { ArrowUp: -1, ArrowDown: 1 }[evento.key];
  // Com outra tecla junto, é um atalho do sistema, como ir ao começo da página.
  if (!passo || evento.metaKey || evento.ctrlKey || evento.altKey) return;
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
      style.setProperty('--projetos-antes', `${somarAlturas(nomes.slice(0, aberto))}px`);
      style.setProperty('--projetos-nome', `${alturaDe(nomes[aberto])}px`);
      style.setProperty('--projetos-fim', `${somarAlturas(nomes) + alturaDe(detalhe)}px`);
    };
    medir();
    const vigia = new ResizeObserver(medir);
    for (const medido of [...nomes, detalhe]) if (medido) vigia.observe(medido);
    return () => vigia.disconnect();
  }, [lista, aberto]);
}

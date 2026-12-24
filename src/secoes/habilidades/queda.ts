// O movimento das peças (R-11). Cada peça tem um lugar para onde vai, na caixa montada ou na fileira
// da categoria escolhida, ou está solta, e aí quem manda é a queda (fisica.ts). A conta é nossa; no
// HTML só muda o transform de cada item, e a ordem da lista fica como veio do build.
import { useEffect, useRef, type RefObject } from 'react';
import {
  avancar,
  criarPeca,
  ondeEsta,
  PASSOS_POR_SEGUNDO,
  type Lugar,
  type Peca,
  type Puxao,
} from './fisica';

const MS_POR_PASSO = 1000 / PASSOS_POR_SEGUNDO;
// Se um quadro atrasar, a queda fica mais lenta, em vez de fazer muitas contas de uma vez.
const PASSOS_POR_QUADRO = 4;
// A pilha descansa depois de meio segundo quase parada, ou de seis segundos, aconteça o que acontecer.
const QUASE_PARADA = 0.1;
const DESCANSO = PASSOS_POR_SEGUNDO / 2;
const LIMITE = PASSOS_POR_SEGUNDO * 6;
// O traço do chão, no Habilidades.css: as peças param em cima dele.
const CHAO = 3;
// O espaço entre as peças da categoria escolhida, e entre elas e o nome.
const VAO = 8;
// Quanto do caminho até o lugar dela a peça anda em cada passo.
const PRESSA = 0.07;

type ItemQueSeMexe = {
  readonly elemento: HTMLElement;
  /** O meio do item na caixa montada, que é onde o CSS o põe. */
  readonly casa: Lugar;
  onde: Lugar;
} & ({ readonly destino: Lugar } | { readonly peca: Peca });

const noMeio = (x: number, y: number): Lugar => ({ x, y, angulo: 0 });

function casaDe({ offsetLeft, offsetTop, offsetWidth, offsetHeight }: HTMLElement): Lugar {
  return noMeio(offsetLeft + offsetWidth / 2, offsetTop + offsetHeight / 2);
}

/** Os lugares da categoria escolhida: em fileiras, a partir do ponto dado. */
function emFileiras(
  elementos: readonly HTMLElement[],
  { x: comeco, y: topo, largura }: { x: number; y: number; largura: number },
): Lugar[] {
  let [x, y] = [comeco, topo];
  return elementos.map(({ offsetWidth, offsetHeight }) => {
    if (x > comeco && x + offsetWidth > comeco + largura) {
      x = comeco;
      y += offsetHeight + VAO;
    }
    const lugar = noMeio(x + offsetWidth / 2, y + offsetHeight / 2);
    x += offsetWidth + VAO;
    return lugar;
  });
}

/** Um passo na direção do destino. Devolve quanto falta, em px. */
function aproximar(item: ItemQueSeMexe, destino: Lugar): number {
  const falta = Math.hypot(destino.x - item.onde.x, destino.y - item.onde.y);
  const passo = falta < 0.5 ? 1 : PRESSA;
  item.onde = {
    x: item.onde.x + (destino.x - item.onde.x) * passo,
    y: item.onde.y + (destino.y - item.onde.y) * passo,
    angulo: item.onde.angulo * (1 - passo),
  };
  return falta;
}

function desenhar({ elemento, casa, onde }: ItemQueSeMexe): void {
  const [x, y] = [onde.x - casa.x, onde.y - casa.y];
  const emCasa = x === 0 && y === 0 && onde.angulo === 0;
  elemento.style.transform = emCasa
    ? ''
    : `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${onde.angulo.toFixed(3)}rad)`;
}

interface Pedido {
  /** As peças estão fora da caixa montada. */
  readonly baguncada: boolean;
  /** A posição da categoria em destaque, se houver. */
  readonly escolhida: number | undefined;
  readonly anima: boolean;
  /** A largura da janela: quando muda, os lugares mudam. */
  readonly largura: number;
}

/** De onde cada peça sai, e o que ela faz: vai para um lugar ou cai. */
function prepararItens(
  lista: HTMLElement,
  destaque: HTMLElement | null,
  lugares: ReadonlyMap<HTMLElement, Lugar>,
  { baguncada, escolhida }: Pick<Pedido, 'baguncada' | 'escolhida'>,
): ItemQueSeMexe[] {
  return [...lista.children].flatMap((categoria, posicao) => {
    const elementos = [...categoria.querySelectorAll('li')];
    const fileiras = emFileiras(elementos, {
      x: lista.offsetLeft,
      y: (destaque?.offsetTop ?? 0) + (destaque?.offsetHeight ?? 0) + VAO,
      largura: lista.offsetWidth,
    });
    return elementos.map((elemento, i): ItemQueSeMexe => {
      const casa = casaDe(elemento);
      const onde = lugares.get(elemento) ?? casa;
      if (!baguncada) return { elemento, casa, onde, destino: casa };
      if (posicao === escolhida) return { elemento, casa, onde, destino: fileiras[i] ?? casa };
      const { offsetWidth: largura, offsetHeight: altura } = elemento;
      return { elemento, casa, onde, peca: criarPeca({ ...onde, largura, altura }) };
    });
  });
}

export function useQueda(
  lista: RefObject<HTMLElement | null>,
  destaque: RefObject<HTMLElement | null>,
  { baguncada, escolhida, anima, largura }: Pedido,
): void {
  // Onde cada peça está, de um pedido para o outro: o novo começa de onde o anterior parou.
  const lugares = useRef(new Map<HTMLElement, Lugar>());

  // Com outra largura, os lugares guardados não servem mais: cada peça recomeça de onde o CSS a põe.
  // Vem antes do movimento, que parte destes lugares, e vale também com a seção fora da tela.
  useEffect(() => {
    for (const elemento of lugares.current.keys()) elemento.style.transform = '';
    lugares.current.clear();
  }, [largura]);

  useEffect(() => {
    // A caixa é a seção inteira: o chão e as paredes são as bordas dela.
    const caixa = lista.current?.offsetParent;
    if (!anima || !lista.current || !caixa) return;
    const itens = prepararItens(lista.current, destaque.current, lugares.current, {
      baguncada,
      escolhida,
    });
    const pecas = itens.flatMap((item) => ('peca' in item ? item.peca : []));
    const tamanho = { largura: caixa.clientWidth, altura: caixa.clientHeight - CHAO };
    let puxao: Puxao | undefined;
    let quadro = 0;
    let relogio = 0;
    let quietos = 0;
    let passados = 0;

    /** Um passo de todas as peças. Devolve se alguma ainda se mexe. */
    function passo(): boolean {
      const velocidade = avancar(pecas, tamanho, puxao);
      let falta = 0;
      for (const item of itens) {
        if ('peca' in item) item.onde = ondeEsta(item.peca);
        else falta = Math.max(falta, aproximar(item, item.destino));
      }
      quietos = velocidade < QUASE_PARADA ? quietos + 1 : 0;
      passados += 1;
      return falta > 0 || (pecas.length > 0 && quietos < DESCANSO && passados < LIMITE);
    }
    function mover(agora: number): void {
      const passos = Math.floor((agora - relogio) / MS_POR_PASSO);
      relogio = passos > PASSOS_POR_QUADRO ? agora : relogio + passos * MS_POR_PASSO;
      let mexendo = true;
      for (let i = 0; i < Math.min(passos, PASSOS_POR_QUADRO); i++) mexendo = passo();
      for (const item of itens) {
        desenhar(item);
        lugares.current.set(item.elemento, item.onde);
      }
      quadro = mexendo || puxao ? requestAnimationFrame(mover) : 0;
    }
    function acordar(): void {
      quietos = 0;
      passados = 0;
      if (quadro) return;
      relogio = performance.now();
      quadro = requestAnimationFrame(mover);
    }

    // Arrastar é brincadeira, só com o mouse: no toque, o dedo rola a página. Tudo o que importa se
    // faz pelos botões.
    function pegar(evento: PointerEvent): void {
      const item = itens.find(({ elemento }) => elemento === evento.target);
      if (!item || !('peca' in item) || evento.pointerType !== 'mouse' || evento.button !== 0)
        return;
      evento.preventDefault();
      puxao = { peca: item.peca, ...ondeEsta(item.peca) };
      acordar();
    }
    function levar({ clientX, clientY }: PointerEvent): void {
      if (!puxao || !caixa) return;
      const { left, top } = caixa.getBoundingClientRect();
      puxao = { ...puxao, x: clientX - left, y: clientY - top };
    }
    function largar(): void {
      if (!puxao) return;
      puxao = undefined;
      acordar();
    }

    acordar();
    const daLista = lista.current;
    daLista.addEventListener('pointerdown', pegar);
    addEventListener('pointermove', levar);
    addEventListener('pointerup', largar);
    addEventListener('pointercancel', largar);
    return () => {
      cancelAnimationFrame(quadro);
      daLista.removeEventListener('pointerdown', pegar);
      removeEventListener('pointermove', levar);
      removeEventListener('pointerup', largar);
      removeEventListener('pointercancel', largar);
    };
  }, [lista, destaque, baguncada, escolhida, anima, largura]);
}

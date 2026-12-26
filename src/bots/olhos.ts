// Os olhos de todos os bots do site (R-38, design-system.md, "O bot"). O corpo é uma esfera vista
// de frente, e cada olho é uma cápsula desenhada na superfície dela: quando a esfera vira, o olho
// vira junto e fica mais estreito perto da borda. Aqui ficam a conta e quem a repete na página.
import { useEffect, type RefObject } from 'react';

interface Ponto {
  readonly x: number;
  readonly y: number;
}

/** Quanto a esfera virou, em radianos: para a direita (giro) e para cima (inclinação). */
export interface Olhar {
  readonly giro: number;
  readonly inclinacao: number;
}
export const DE_FRENTE: Olhar = { giro: 0, inclinacao: 0 };

// O desenho tem 200 de lado. O olho vai até 96 do centro, dentro do corpo, que tem raio 97.
const CENTRO = 100;
const RAIO = 96;
// A cápsula, em radianos na esfera: a distância do meio, meia largura e o tanto que se estica.
const AFASTAMENTO = 0.28;
const MEIA_LARGURA = 0.088;
const ESTICADA = 0.15;
const PONTOS = 20;

/**
 * O contorno de um olho, como caminho de SVG. O lado é -1 (esquerdo) ou 1 (direito), e a abertura
 * vai de 1, aberto, a quase 0, fechado.
 */
export function caminhoDoOlho(lado: -1 | 1, olhar: Olhar = DE_FRENTE, abertura = 1): string {
  const pontos = Array.from({ length: PONTOS }, (_, i) => {
    // 1. Um ponto da cápsula, em longitude e latitude: um círculo esticado para cima e para baixo.
    //    O meio passo deixa metade dos pontos em cima e metade embaixo, sem nenhum na linha do meio.
    const angulo = ((i + 0.5) / PONTOS) * 2 * Math.PI;
    const longitude = lado * AFASTAMENTO + Math.cos(angulo) * MEIA_LARGURA;
    const seno = Math.sin(angulo);
    const latitude = (seno * MEIA_LARGURA + Math.sign(seno) * ESTICADA) * abertura;
    // 2. O ponto na esfera de raio 1: x para a direita, y para cima, z para quem olha.
    const x = Math.cos(latitude) * Math.sin(longitude);
    const y = Math.sin(latitude);
    const z = Math.cos(latitude) * Math.cos(longitude);
    // 3. A esfera vira: primeiro para cima ou para baixo, depois para o lado.
    const altura = y * Math.cos(olhar.inclinacao) + z * Math.sin(olhar.inclinacao);
    const frente = z * Math.cos(olhar.inclinacao) - y * Math.sin(olhar.inclinacao);
    const aoLado = x * Math.cos(olhar.giro) + frente * Math.sin(olhar.giro);
    const paraQuemOlha = frente * Math.cos(olhar.giro) - x * Math.sin(olhar.giro);
    // 4. Quem passou para trás da esfera fica na borda dela, e não aparece pelo avesso.
    const naBorda = paraQuemOlha < 0 ? Math.hypot(aoLado, altura) || 1 : 1;
    // No SVG, o y cresce para baixo.
    const noDesenho = [CENTRO + (RAIO * aoLado) / naBorda, CENTRO - (RAIO * altura) / naBorda];
    return noDesenho.map((valor) => valor.toFixed(1)).join(' ');
  });
  return `M${pontos.join('L')}Z`;
}

// Com o alvo a esta distância, em px, a esfera já virou metade do que pode.
const DISTANCIA = 260;
const GIRO = 0.52;
const INCLINACAO = 0.5;

/**
 * Quanto o bot vira para olhar para o alvo. O atan2 cresce cada vez menos: nunca vira demais. Com
 * `limiteVertical`, o alvo não conta como mais alto nem mais baixo do que isso, em px.
 */
export function olharPara(bot: Ponto, alvo: Ponto | undefined, limiteVertical = Infinity): Olhar {
  if (!alvo) return DE_FRENTE;
  const acima = Math.max(-limiteVertical, Math.min(limiteVertical, bot.y - alvo.y));
  return {
    giro: Math.atan2(alvo.x - bot.x, DISTANCIA) * GIRO,
    inclinacao: Math.atan2(acima, DISTANCIA) * INCLINACAO,
  };
}

function centroDe(elemento: Element): Ponto {
  const { x, y, width, height } = elemento.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}

// Onde a pessoa está: o ponteiro, o último toque ou quem tem o foco do teclado. É um lugar só para a
// página toda: a seção que entra na tela já sabe para onde olhar. Do foco guarda o elemento, que
// muda de lugar quando a página rola.
let pessoa: Ponto | Element | undefined;

// O último lugar do ponteiro ou do toque, também depois de o foco tomar a vez dele.
let ponteiro: Ponto | undefined;

// O último gesto foi um clique ou um toque, e não uma tecla.
let clicou = false;

function aoApontar({ type, clientX: x, clientY: y }: PointerEvent) {
  const antes = ponteiro;
  ponteiro = { x, y };
  // Quando a página rola, o Safari repete o pointermove com o ponteiro parado. Por isso ele só conta
  // se o lugar mudou. O primeiro ainda não diz se mudou: só vale se não há mais ninguém para olhar.
  const andou = antes && (antes.x !== x || antes.y !== y);
  if (type === 'pointerdown') clicou = true;
  if (type === 'pointerdown' || andou || !pessoa) pessoa = ponteiro;
}
function aoTeclar() {
  clicou = false;
}
function aoReceberOFoco({ target }: FocusEvent) {
  // O link clicado leva o foco ao título da seção, e o Safari dá :focus-visible a ele também.
  if (!clicou && target instanceof Element && target.matches(':focus-visible')) pessoa = target;
}

/**
 * Passa a guardar a última coisa que a pessoa fez. As funções são as mesmas para a página toda, e o
 * navegador registra cada uma só uma vez. Elas não saem mais: entre uma seção com bots e outra, a
 * pessoa continua a mexer o ponteiro e a usar o Tab. Só guardam o que ela fez, sem pedir quadro.
 */
function ouvirAPessoa() {
  // O foco pode ter chegado antes da primeira seção com bots, quando ainda não havia ouvinte.
  const focado = document.activeElement;
  if (!pessoa && focado?.matches(':focus-visible')) pessoa = focado;
  document.addEventListener('pointermove', aoApontar, { passive: true });
  document.addEventListener('pointerdown', aoApontar, { passive: true });
  // Na descida do evento: as setas de Projetos mudam o foco antes de a tecla voltar ao document.
  document.addEventListener('keydown', aoTeclar, { capture: true });
  document.addEventListener('focusin', aoReceberOFoco);
}

// Quanto os olhos andam por segundo até o alvo, e a piscada, em ms.
const PRESSA = 9;
const FECHA = 80;
const PISCADA = 2 * FECHA;
const ate = (minimo: number, maximo: number) => minimo + Math.random() * (maximo - minimo);

/** A abertura no meio de uma piscada: fecha e abre. O 0,08 é o traço do olho fechado. */
const abertura = (desdeOComeco: number) =>
  desdeOComeco < 0 ? 1 : Math.max(0.08, Math.abs(desdeOComeco - FECHA) / FECHA);

/**
 * Move os olhos de todos os bots dentro da cena, enquanto `ativos` (ver useMovimento). Sem ninguém
 * na página, cada bot olha para a peça da seção, se ela disser qual é, ou para o bot seguinte.
 * Parados, os olhos ficam de frente, e não há quadro pedido. O bot que entra na cena depois também
 * se mexe. O `limiteVertical` é o do olharPara.
 */
export function useOlhos(
  cena: RefObject<Element | null>,
  ativos: boolean,
  peca?: RefObject<Element | null>,
  { limiteVertical }: { limiteVertical?: number } = {},
): void {
  useEffect(() => {
    const lugar = cena.current;
    if (!ativos || !lugar) return;
    ouvirAPessoa();
    const estados = new WeakMap<Element, { olhar: Olhar; pisca: number }>();
    const osBots = () => [...lugar.querySelectorAll('[data-bot]')];
    const desenhar = (bot: Element, olhar: Olhar, aberto: number) => {
      for (const lado of [-1, 1] as const)
        bot
          .querySelector(`[data-olho="${lado}"]`)
          ?.setAttribute('d', caminhoDoOlho(lado, olhar, aberto));
    };

    let antes = performance.now();
    let quadro = requestAnimationFrame(function mover() {
      const agora = performance.now();
      const passo = 1 - Math.exp((-PRESSA * (agora - antes)) / 1000);
      antes = agora;
      const daPessoa = pessoa instanceof Element ? centroDe(pessoa) : pessoa;
      const daPeca = !daPessoa && peca?.current ? centroDe(peca.current) : undefined;
      const bots = osBots();
      const centros = bots.map(centroDe);

      for (const [i, bot] of bots.entries()) {
        const alvo = olharPara(
          centros[i] as Ponto,
          daPessoa ?? daPeca ?? centros[(i + 1) % bots.length],
          limiteVertical,
        );
        const antigo = estados.get(bot) ?? { olhar: DE_FRENTE, pisca: agora + ate(1000, 3000) };
        const olhar = {
          giro: antigo.olhar.giro + (alvo.giro - antigo.olhar.giro) * passo,
          inclinacao: antigo.olhar.inclinacao + (alvo.inclinacao - antigo.olhar.inclinacao) * passo,
        };
        const pisca = agora - antigo.pisca > PISCADA ? agora + ate(1800, 5000) : antigo.pisca;
        estados.set(bot, { olhar, pisca });
        desenhar(bot, olhar, abertura(agora - pisca));
      }
      quadro = requestAnimationFrame(mover);
    });
    return () => {
      cancelAnimationFrame(quadro);
      for (const bot of osBots()) desenhar(bot, DE_FRENTE, 1);
    };
  }, [cena, ativos, peca, limiteVertical]);
}

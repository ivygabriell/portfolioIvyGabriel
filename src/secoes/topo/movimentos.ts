// O que o topo faz e o CSS não sabe fazer sozinho: fechar a abertura no toque, escrever o prompt,
// levar a lente até o ponteiro e fazer os bots pularem. O resto do movimento está no Topo.css.
import { useEffect, useState, type RefObject } from 'react';

type Cena = RefObject<HTMLElement | null>;

const topoDe = (cena: Cena) => cena.current?.closest<HTMLElement>('.topo') ?? null;

/** Qualquer toque ou tecla fecha a abertura, que só aparece uma vez em cada visita à página. */
export function useAbertura(cena: Cena): void {
  useEffect(() => {
    const topo = topoDe(cena);
    // Com menos movimento, ou com #seção no endereço, o CSS não anima nada.
    const abertura = topo?.querySelector('.topo-abertura')?.getAnimations()[0];
    if (!topo) return;

    function fechar() {
      if (abertura?.playState !== 'running') return;
      // As letras e o prompt contam o tempo desde o começo da página: pulam a mesma espera.
      const espera = Number(abertura.effect?.getComputedTiming().delay);
      const falta = Math.max(0, espera - Number(abertura.currentTime));
      for (const animacao of topo?.getAnimations({ subtree: true }) ?? [])
        if (animacao !== abertura) animacao.currentTime = Number(animacao.currentTime) + falta;
      abertura.finish();
    }
    // Quem foi a uma seção e voltou ao endereço sem ela, ou voltou a aceitar o movimento, não vê a
    // abertura de novo.
    const marcarComoVista = () => topo.setAttribute('data-visto', '');

    if (location.hash) marcarComoVista();
    const preferencia = matchMedia('(prefers-reduced-motion: reduce)');
    preferencia.addEventListener('change', marcarComoVista);
    addEventListener('hashchange', marcarComoVista);
    document.addEventListener('pointerdown', fechar);
    document.addEventListener('keydown', fechar);
    return () => {
      preferencia.removeEventListener('change', marcarComoVista);
      removeEventListener('hashchange', marcarComoVista);
      document.removeEventListener('pointerdown', fechar);
      document.removeEventListener('keydown', fechar);
    };
  }, [cena]);
}

// O --duracao-digita-letra dos tokens.
const LETRA = 58;

/** Quantas letras do prompt já foram escritas. Sem número, a frase está inteira. */
export function useDigitacao(
  frase: RefObject<Element | null>,
  prompt: string,
  anima: boolean,
): number | undefined {
  const [letras, setLetras] = useState<number>();
  useEffect(() => {
    // O CSS esconde a frase até a hora dela. Se a hora já passou, ela fica como está.
    const espera = frase.current?.getAnimations()[0];
    if (espera?.playState !== 'running') return;
    let relogio: ReturnType<typeof setInterval> | undefined;
    void espera.ready.then(() => setLetras(0));
    espera.finished.then(
      () => {
        let escritas = 0;
        relogio = setInterval(() => {
          escritas += 1;
          setLetras(escritas);
          if (escritas >= prompt.length) clearInterval(relogio);
        }, LETRA);
      },
      // O CSS desistiu da espera: a pessoa pediu menos movimento.
      () => setLetras(undefined),
    );
    return () => clearInterval(relogio);
  }, [frase, prompt]);
  return anima ? letras : undefined;
}

/** A lente segue o ponteiro, e o bot que passa por dentro dela vira contorno, como as letras. */
export function useLente(cena: Cena, anima: boolean): void {
  useEffect(() => {
    const topo = topoDe(cena);
    const nome = topo?.querySelector<HTMLElement>('.topo-nome');
    const lente = topo?.querySelector('.topo-lente');
    if (!anima || !topo || !nome || !lente) return;

    function seguir({ clientX, clientY, pointerType }: PointerEvent) {
      if (!nome) return;
      const { left, top } = nome.getBoundingClientRect();
      // Quem mexe o ponteiro dispensa o passeio da lente.
      nome.dataset.guiada = '';
      // Junto do mouse ou da caneta, sem transição; no toque, ela vai devagar até o dedo.
      nome.toggleAttribute('data-junto', pointerType !== 'touch');
      nome.style.setProperty('--lente-x', `${clientX - left}px`);
      nome.style.setProperty('--lente-y', `${clientY - top}px`);
    }
    function voltar() {
      nome?.removeAttribute('data-junto');
      nome?.style.removeProperty('--lente-x');
      nome?.style.removeProperty('--lente-y');
    }
    function contornar() {
      if (!nome || !lente) return;
      const raio = parseFloat(getComputedStyle(nome).getPropertyValue('--lente-raio'));
      const meio = lente.getBoundingClientRect();
      for (const bot of topo?.querySelectorAll('.topo-bot') ?? []) {
        const { x, y, width, height } = bot.getBoundingClientRect();
        const longe = Math.hypot(
          x + width / 2 - meio.x - meio.width / 2,
          y + height / 2 - meio.y - meio.height / 2,
        );
        bot.toggleAttribute('data-fio', longe < raio - width / 10);
      }
    }

    // A cor do bot leva 300 ms para mudar: dez conferidas por segundo bastam.
    const relogio = setInterval(contornar, 100);
    topo.addEventListener('pointermove', seguir, { passive: true });
    topo.addEventListener('pointerleave', voltar);
    return () => {
      clearInterval(relogio);
      topo.removeEventListener('pointermove', seguir);
      topo.removeEventListener('pointerleave', voltar);
      voltar();
      for (const bot of topo.querySelectorAll('[data-fio]')) bot.removeAttribute('data-fio');
    };
  }, [cena, anima]);
}

/** O bot sobe, desce, se achata ao pousar e volta à forma. */
function pular(bot: Element, altura: number, duration: number): Animation {
  return bot.animate(
    {
      transform: [
        'none',
        `translateY(${-altura}px) scale(0.96, 1.04)`,
        'scale(1.12, 0.85)',
        'none',
      ],
      offset: [0, 0.4, 0.8, 1],
      easing: ['ease-out', 'ease-in', 'ease-out'],
    },
    // Os primeiros 80% são o voo.
    duration / 0.8,
  );
}

/** Clicar num bot, ou passar o mouse por ele, o faz pular. */
export function usePulinhos(cena: Cena, anima: boolean): void {
  useEffect(() => {
    const lugar = cena.current;
    if (!anima || !lugar) return;
    const pulos = new Map<Element, Animation>();
    function brincar({ target, relatedTarget }: PointerEvent) {
      const corpo = target instanceof Element && target.closest('.topo-bot')?.firstElementChild;
      if (!corpo) return;
      // O ponteiro que vai do corpo a um olho não entrou de novo no bot.
      const jaEstava = relatedTarget instanceof Node && corpo.contains(relatedTarget);
      if (jaEstava || pulos.get(corpo)?.playState === 'running') return;
      pulos.set(corpo, pular(corpo, 48, 560));
    }
    lugar.addEventListener('pointerdown', brincar);
    lugar.addEventListener('pointerover', brincar);
    return () => {
      lugar.removeEventListener('pointerdown', brincar);
      lugar.removeEventListener('pointerover', brincar);
    };
  }, [cena, anima]);
}

// Onde se pisa em cada letra, da esquerda (0) para a direita (1). O V e o Y não têm meio em cima.
const PONTAS: Record<string, readonly number[]> = { V: [0.17, 0.83], Y: [0.85] };
const NO_MEIO = [0.5];
// Em ms: a parada em cada letra e o descanso nas pontas do nome.
const ENTRE_LETRAS = 170;
const descanso = () => 4000 + Math.random() * 3000;

interface Parada {
  /** Em relação à primeira parada, em px. */
  x: number;
  letra: HTMLElement;
}
function paradasDe(linha: Element): Parada[] {
  const paradas = [...linha.querySelectorAll<HTMLElement>('.topo-letra')].flatMap((letra) =>
    (PONTAS[letra.textContent.toUpperCase()] ?? NO_MEIO).map((ponto) => ({
      x: letra.offsetLeft + letra.offsetWidth * ponto,
      letra,
    })),
  );
  const primeira = paradas[0]?.x ?? 0;
  return paradas.map(({ x, letra }) => ({ x: x - primeira, letra }));
}

/** O bot do nome descansa numa ponta e atravessa o primeiro nome, de letra em letra. */
export function useTravessia(cena: Cena, anima: boolean): void {
  useEffect(() => {
    const linha = cena.current?.querySelector('.topo-cheio .topo-linha-1');
    const lead = cena.current?.querySelector<HTMLElement>('.topo-bot-lead');
    const corpo = lead?.firstElementChild;
    if (!anima || !linha || !lead || !corpo) return;
    // A letra do nome, que é também a do bot: em em, o lugar dele acompanha a largura da janela.
    const emEm = (px: number) => `${px / parseFloat(getComputedStyle(lead).fontSize)}em`;
    let onde = 0;
    let sentido = 1;
    let salto: Animation | undefined;

    function saltar() {
      const paradas = paradasDe(linha as Element);
      const de = paradas[onde];
      const para = paradas[onde + sentido];
      if (!de || !para || !lead || !corpo) return;
      onde += sentido;
      const distancia = Math.abs(para.x - de.x);
      const duracao = 420 + distancia / 1.3;
      lead.style.setProperty('--topo-anda', emEm(para.x));
      salto = lead.animate({ translate: [emEm(de.x), emEm(para.x)] }, duracao);
      pular(corpo, Math.min(35, 20 + distancia * 0.22), duracao);
      salto.onfinish = () => {
        para.letra.animate({ translate: ['0', '0 0.03em', '0'] }, 320);
        const naPonta = !paradas[onde + sentido];
        if (naPonta) sentido = -sentido;
        relogio = setTimeout(saltar, naPonta ? descanso() : ENTRE_LETRAS);
      };
    }
    let relogio = setTimeout(saltar, descanso());
    return () => {
      clearTimeout(relogio);
      salto?.cancel();
      // Na volta, começa outra vez da primeira letra.
      lead.style.removeProperty('--topo-anda');
    };
  }, [cena, anima]);
}

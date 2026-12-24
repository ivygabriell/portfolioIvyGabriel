// A subida do rodapé (R-06, design-system.md, "10 · Rodapé"): a página volta ao começo em 1,3 s, e o
// bot sobe com ela. Rolar, tocar ou apertar uma tecla para tudo ali mesmo: quem visita manda na
// rolagem. Nada aqui segura o gesto (os ouvintes são passivos). Uma rolagem sem gesto, como a de um
// leitor de tela, não para a subida, que acaba em 1,5 s.

/** O tempo em que o bot se abaixa e o da subida, em ms: --duracao-toque e --duracao-rodape-subida. */
export const ABAIXA = 200;
export const SUBIDA = 1300;
const GESTOS = ['wheel', 'pointerdown', 'keydown'] as const;

// O bot chega ao meio da tela neste momento da subida e começa a sair por cima neste outro.
const NO_MEIO = 0.25;
const SAI = 0.8;

const freia = (x: number) => 1 - (1 - x) ** 2;
const aceleraEFreia = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);

/**
 * A distância, em px, do alto da tela ao alto do bot. O momento vai de 0, no chão do rodapé, a 1,
 * com a página no topo.
 */
export function alturaDoBot(momento: number, chao: number, lado: number, tela: number): number {
  const meio = (tela - lado) / 2;
  if (momento < NO_MEIO) return chao + (meio - chao) * freia(momento / NO_MEIO);
  if (momento < SAI) return meio;
  return meio - (meio + 1.3 * lado) * ((momento - SAI) / (1 - SAI)) ** 2;
}

interface Decolagem {
  /** O bot passou a voar, e depois mudou de momento (de 0 a 1). */
  aoVoar: (momento: number) => void;
  /** Acabou: a página chegou ao topo, ou um gesto parou a subida. */
  aoAcabar: (chegou: boolean) => void;
}

export function decolar(bot: HTMLElement, { aoVoar, aoAcabar }: Decolagem): void {
  const gestos = new AbortController();
  let quadro = 0;
  const espera = setTimeout(voar, ABAIXA);

  function acabar(chegou: boolean) {
    clearTimeout(espera);
    cancelAnimationFrame(quadro);
    gestos.abort();
    aoAcabar(chegou);
  }

  for (const gesto of GESTOS)
    addEventListener(
      gesto,
      (evento) => {
        // O Enter que escolheu o link e continua apertado não é um gesto novo.
        if (!(evento instanceof KeyboardEvent && evento.repeat)) acabar(false);
      },
      { passive: true, signal: gestos.signal },
    );

  function voar() {
    const comeco = performance.now();
    const pagina = scrollY;
    const { x, y: chao, width: lado } = bot.getBoundingClientRect();
    bot.style.setProperty('--rodape-x', `${x}px`);

    function subir() {
      const momento = Math.min(1, (performance.now() - comeco) / SUBIDA);
      // Na hora: a rolagem do site é suave (base.css), e uma brigaria com a outra.
      scrollTo({ top: pagina * (1 - aceleraEFreia(momento)), behavior: 'instant' });
      bot.style.setProperty('--rodape-y', `${alturaDoBot(momento, chao, lado, innerHeight)}px`);
      aoVoar(momento);
      if (momento < 1) quadro = requestAnimationFrame(subir);
      else acabar(true);
    }
    subir();
  }
}

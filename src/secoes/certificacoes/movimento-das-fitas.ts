// O movimento das fitas (R-19, design-system.md, "Certificações"): o bot é o miolo do rolo. Ele rola
// para a direita, e a fita aparece atrás dele. Tudo com a Web Animations API do navegador: quando
// uma animação acaba ou é cancelada, a fita volta sozinha ao desenho do CSS, aberta e inteira.
// https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API
import { useEffect, type RefObject } from 'react';

// Em ms, os tempos do catálogo: --duracao-fita, --duracao-fita-intervalo e
// --duracao-certificacoes-pulo (tokens.css).
const ROLA = 1500;
const ENTRE_FITAS = 230;
const ENTRE_PULOS = 1900;
// O que o catálogo não diz vem do protótipo aprovado: a fita clicada rola mais depressa.
const ROLA_DE_NOVO = 1100;
const PULO = 560;
// Sai depressa e freia até parar.
const FREANDO = 'cubic-bezier(0.33, 0.87, 0.67, 1)';

function parar(lugar: HTMLElement): void {
  for (const animacao of lugar.getAnimations({ subtree: true })) animacao.cancel();
}

/** O bot se abaixa, sobe e assenta. Quem está rolando ou já no ar não pula. */
function pular(fita: HTMLElement): void {
  if (fita.getAnimations({ subtree: true }).length > 0) return;
  fita
    .querySelector('[data-bot]')
    ?.animate(
      [
        { transform: 'none' },
        { transform: 'scale(1.1, 0.88)', offset: 0.18 },
        { transform: 'translateY(-16%) scale(0.97, 1.04)', offset: 0.5 },
        { transform: 'scale(1.08, 0.9)', offset: 0.82 },
        { transform: 'none' },
      ],
      { duration: PULO, easing: 'ease-out' },
    );
}

function desenrolar(fita: HTMLElement, duration: number, delay = 0): void {
  const tira = fita.querySelector<HTMLElement>('.certificacoes-tira');
  const bot = fita.querySelector<HTMLElement>('.certificacoes-bot');
  if (!tira || !bot) return;
  // Se ela ainda rolava, recomeça: duas ao mesmo tempo fariam o texto aparecer e sumir.
  parar(fita);
  const lado = bot.offsetWidth;
  // O bot começa fora da fita, à esquerda, e para na ponta direita, onde o CSS o põe.
  const caminho = fita.offsetWidth + 0.6 * lado;
  // Uma roda anda a própria volta (π × lado) a cada giro. Voltas inteiras: ele termina em pé.
  const voltas = Math.max(1, Math.round(caminho / (Math.PI * lado)));
  // O backwards segura o começo durante a espera: a fita da fila continua enrolada.
  const tempo = { duration, delay, easing: FREANDO, fill: 'backwards' } as const;

  // O corte da fita anda junto, sempre embaixo do meio do bot. É um retângulo, mas escrito com
  // polygon: com inset, o Chrome pinta o corte adiantado, e o texto aparece antes de o bot chegar.
  const corteFaltando = (falta: number) =>
    `polygon(0 0, calc(100% - ${falta}px) 0, calc(100% - ${falta}px) 100%, 0 100%)`;
  tira.animate({ clipPath: [corteFaltando(caminho + lado / 2), corteFaltando(lado / 2)] }, tempo);
  const rolando = bot.animate(
    { translate: [`${-caminho}px`, '0px'], rotate: [`${-voltas}turn`, '0turn'] },
    tempo,
  );
  rolando.onfinish = () => pular(fita);
}

/**
 * Move as fitas de dentro da cena enquanto `anima` (ver useMovimento). As que chegam a ser montadas
 * fora da tela se enrolam (Certificacoes.css, [data-enroladas]) e abrem em fila quando a seção
 * entra. Se alguém já as vê, ou pediu menos movimento, ficam abertas: nenhum tema some de quem lê.
 */
export function useFitas(cena: RefObject<HTMLElement | null>, anima: boolean): void {
  useEffect(() => {
    const lugar = cena.current;
    if (!lugar || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { top, bottom } = lugar.getBoundingClientRect();
    lugar.toggleAttribute('data-enroladas', top >= window.innerHeight || bottom <= 0);
  }, [cena]);

  useEffect(() => {
    const lugar = cena.current;
    if (!anima || !lugar) return;
    const fitas = [...lugar.querySelectorAll<HTMLElement>('.certificacoes-fita')];

    if (lugar.hasAttribute('data-enroladas')) {
      lugar.removeAttribute('data-enroladas');
      for (const [i, fita] of fitas.entries()) desenrolar(fita, ROLA, i * ENTRE_FITAS);
    }

    let vez = 0;
    const relogio = setInterval(() => {
      const fita = fitas[vez % fitas.length];
      vez += 1;
      if (fita) pular(fita);
    }, ENTRE_PULOS);

    // Brincadeiras do mouse e do toque. Não fazem nada além do desenho, então não são controles.
    const ouvintes = new AbortController();
    const { signal } = ouvintes;
    for (const fita of fitas)
      fita.addEventListener(
        'pointerenter',
        ({ pointerType }) => {
          if (pointerType === 'mouse') pular(fita);
        },
        { signal },
      );
    // No documento, e não na fita: há leitor de tela que diz "clicável" em cada texto de dentro de
    // quem ouve o clique.
    document.addEventListener(
      'click',
      ({ target }) => {
        const fita = fitas.find((uma) => target instanceof Node && uma.contains(target));
        // Quem arrasta para copiar um tema também termina num clique.
        if (fita && getSelection()?.type !== 'Range') desenrolar(fita, ROLA_DE_NOVO);
      },
      { signal },
    );

    return () => {
      clearInterval(relogio);
      ouvintes.abort();
      parar(lugar);
    };
  }, [cena, anima]);
}

// @vitest-environment jsdom
// A volta ao topo, montada como o carregador a monta (src/ilhas/carregador.ts). O jsdom não rola nem
// desenha: aqui, a rolagem é uma variável. No navegador, em tests/tela/rodape.spec.ts.
import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import tokens from '../../estilos/tokens.json';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { ABAIXA, alturaDoBot, SUBIDA } from './decolagem';
import { montar } from './Rodape.ilha';
import { VoltarAoTopo } from './VoltarAoTopo';

// O jsdom não tem AnimationEvent, e sem ele o React espera um nome antigo do evento. Vem antes de o
// React ser importado.
vi.hoisted(() => vi.stubGlobal('AnimationEvent', class extends Event {}));

const TEXTO = 'Voltar ao topo';
const FIM = ABAIXA + SUBIDA + 50;
let porNaTela: (naTela: boolean) => void;
// Os cliques que o navegador recebeu sem ninguém os segurar: o link faz com eles o de sempre.
let seguidos: number;
const contarOClique = (evento: Event) => {
  if (!evento.defaultPrevented) seguidos += 1;
};

const link = () => screen.getByRole('link', { name: TEXTO });
const cor = () =>
  link()
    .querySelector('[data-bot]')
    ?.getAttribute('class')
    ?.match(/bot-cor-(\w+)/)?.[1];
const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms));

function abrir({ menosMovimento = false } = {}): void {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: menosMovimento }));
  porNaPagina(
    <LugarDaIlha secao="rodape" propriedades={{ texto: TEXTO }}>
      <VoltarAoTopo texto={TEXTO} />
    </LugarDaIlha>,
  );
  const lugar = document.querySelector<HTMLElement>('[data-ilha="rodape"]');
  if (!lugar) throw new Error('sem o lugar da ilha');
  act(() => montar(lugar));
  porNaTela(true);
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
      'setTimeout',
      'clearTimeout',
    ],
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(avisar: (entradas: { isIntersecting: boolean }[]) => void) {
        porNaTela = (isIntersecting) => act(() => avisar([{ isIntersecting }]));
      }
      observe() {}
      disconnect() {}
    },
  );
  seguidos = 0;
  addEventListener('click', contarOClique);
  vi.stubGlobal('scrollY', 4000);
  vi.stubGlobal('scrollTo', ({ top }: { top: number }) => vi.stubGlobal('scrollY', top));
});

afterEach(() => {
  document.body.replaceChildren();
  removeEventListener('click', contarOClique);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Sem ninguém para olhar, o bot olha para o céu, acima dele. O tempo é menor que o da primeira
// piscada, que também mudaria o olho.
describe('os olhos', () => {
  const olho = () => link().querySelector('[data-olho]')?.getAttribute('d');
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return new DOMRect(0, this.matches('.rodape-ceu') ? 0 : 500, 0, 0);
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('olham para cima', () => {
    abrir();
    const deFrente = olho();

    passar(800);

    expect(olho()).not.toBe(deFrente);
  });

  it('com movimento reduzido, ficam de frente', () => {
    abrir({ menosMovimento: true });
    const deFrente = olho();

    passar(800);

    expect(olho()).toBe(deFrente);
  });
});

describe('os pulinhos', () => {
  it('só com o rodapé na tela', () => {
    abrir();
    expect(link().dataset.pulando).toBe('true');

    porNaTela(false);
    expect(link().dataset.pulando).toBe('false');
  });

  it('com movimento reduzido, o bot fica parado', () => {
    abrir({ menosMovimento: true });

    expect(link().dataset.pulando).toBe('false');
  });

  it('a cada pulinho, a cor é a próxima das quatro, e depois da última volta a primeira', () => {
    abrir();
    const bot = link().querySelector('[data-bot]') as Element;
    const cores = [cor()];

    fireEvent.animationStart(bot);
    cores.push(cor());
    for (let pulinho = 0; pulinho < 3; pulinho += 1) {
      fireEvent.animationIteration(bot);
      cores.push(cor());
    }

    expect(cores).toEqual(['topo', 'designer', 'builder', 'revisao', 'topo']);
  });
});

describe('a decolagem', () => {
  it('o bot se abaixa, voa enquanto a página sobe, e no fim a página está no topo', () => {
    abrir();

    fireEvent.click(link());
    expect(link().dataset.fase).toBe('abaixa');
    expect(link().dataset.pulando).toBe('false');
    expect(scrollY).toBe(4000);

    passar(ABAIXA + SUBIDA / 2);
    expect(link().dataset.fase).toBe('voa');
    expect(scrollY).toBeGreaterThan(0);
    expect(scrollY).toBeLessThan(4000);

    passar(SUBIDA);
    expect(scrollY).toBe(0);
    expect(link().dataset.fase).toBeUndefined();
    expect(link().dataset.pulando).toBe('true');
  });

  // Quem leva o foco ao nome é o link de sempre: a decolagem só vem antes dele.
  it('só no fim o link faz o que faz sem JavaScript', () => {
    abrir();
    fireEvent.click(link());
    passar(ABAIXA + SUBIDA / 2);
    expect(seguidos).toBe(0);

    passar(SUBIDA);

    expect(seguidos).toBe(1);
  });

  it('passa pelas quatro cores', () => {
    abrir();
    fireEvent.click(link());
    const cores = new Set([cor()]);

    for (let ms = 0; ms < FIM; ms += 50) {
      passar(50);
      cores.add(cor());
    }

    expect([...cores].sort()).toEqual(['builder', 'designer', 'revisao', 'topo']);
  });

  it.each([
    ['rolar', () => fireEvent.wheel(document.body)],
    ['tocar', () => fireEvent.pointerDown(document.body)],
    ['apertar uma tecla', () => fireEvent.keyDown(document.body, { key: 'ArrowDown' })],
  ])('%s no meio para a subida ali mesmo, e o bot volta ao lugar', (_gesto, fazer) => {
    abrir();
    fireEvent.click(link());
    passar(ABAIXA + SUBIDA / 2);
    const onde = scrollY;

    act(() => void fazer());
    passar(FIM);

    expect(scrollY).toBe(onde);
    expect(link().dataset.fase).toBeUndefined();
    expect(link().dataset.pulando).toBe('true');
    expect(seguidos).toBe(0);
  });

  it('rolar enquanto o bot ainda se abaixa também cancela', () => {
    abrir();
    fireEvent.click(link());

    act(() => void fireEvent.wheel(document.body));
    passar(FIM);

    expect(scrollY).toBe(4000);
  });

  // Quem demora a soltar o Enter não cancela o que acabou de pedir.
  it('o Enter que continua apertado não cancela nem recomeça a subida', () => {
    abrir();
    fireEvent.click(link());
    passar(ABAIXA + SUBIDA / 2);

    fireEvent.keyDown(link(), { key: 'Enter', repeat: true });
    fireEvent.click(link());
    passar(SUBIDA / 2 + 50);

    expect(scrollY).toBe(0);
  });

  // Um Enter novo no link é um pedido novo: para a subida e começa outra, de onde a página está.
  it('outro Enter no link recomeça a subida', () => {
    abrir();
    fireEvent.click(link());
    passar(ABAIXA + SUBIDA / 2);

    fireEvent.keyDown(link(), { key: 'Enter' });
    fireEvent.click(link());

    expect(link().dataset.fase).toBe('abaixa');
    passar(FIM);
    expect(scrollY).toBe(0);
    expect(seguidos).toBe(1);
  });

  it('depois de cancelada, dá para subir de novo', () => {
    abrir();
    fireEvent.click(link());
    act(() => void fireEvent.wheel(document.body));

    fireEvent.click(link());
    passar(FIM);

    expect(scrollY).toBe(0);
  });
});

describe('o link faz o que sempre faz, sem decolagem', () => {
  it('com movimento reduzido', () => {
    abrir({ menosMovimento: true });

    fireEvent.click(link());

    expect(seguidos).toBe(1);
    expect(link().dataset.fase).toBeUndefined();
  });

  it.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])(
    'com %s, que abre em outro lugar',
    (tecla) => {
      abrir();

      fireEvent.click(link(), { [tecla]: true });

      expect(seguidos).toBe(1);
      expect(link().dataset.fase).toBeUndefined();
    },
  );
});

describe('onde o bot está na tela durante a subida', () => {
  // A tela tem 800 px de altura, e o bot, de 200, sai de 500.
  const altura = (momento: number) => alturaDoBot(momento, 500, 200, 800);

  it('começa no lugar dele, fica no meio da tela e sai inteiro por cima', () => {
    expect(altura(0)).toBe(500);
    expect(altura(0.25)).toBe(300);
    expect(altura(0.5)).toBe(300);
    expect(altura(0.8)).toBeCloseTo(300);
    expect(altura(1)).toBeLessThan(-200);
  });
});

it('as durações são as do desenho', () => {
  expect(tokens.duracao['rodape-subida'].$value).toBe(`${SUBIDA}ms`);
  expect(tokens.duracao.toque.$value).toBe(`${ABAIXA}ms`);
});

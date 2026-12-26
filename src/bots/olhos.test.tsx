// @vitest-environment jsdom
// Os olhos (R-38): a conta, que é pura, e quem os move na página. No navegador, quem os confere é o
// teste de tela de cada seção com bots.
import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bot } from './Bot';
import { caminhoDoOlho, DE_FRENTE, olharPara, type Olhar } from './olhos';

/** Os pontos do contorno de um olho, tirados do caminho do SVG. */
function pontos(caminho: string) {
  return [...caminho.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({
    x: Number(x),
    y: Number(y),
  }));
}
function meio(caminho: string) {
  const lista = pontos(caminho);
  const media = (valores: number[]) => valores.reduce((a, b) => a + b, 0) / valores.length;
  return { x: media(lista.map(({ x }) => x)), y: media(lista.map(({ y }) => y)) };
}
const altura = (caminho: string) => {
  const ys = pontos(caminho).map(({ y }) => y);
  return Math.max(...ys) - Math.min(...ys);
};

describe('o desenho de um olho na esfera', () => {
  it('de frente, os dois são iguais, um de cada lado do centro', () => {
    const [esquerdo, direito] = [meio(caminhoDoOlho(-1)), meio(caminhoDoOlho(1))];

    expect(esquerdo.x).toBeLessThan(100);
    expect(direito.x).toBeCloseTo(200 - esquerdo.x, 0);
    expect(esquerdo.y).toBeCloseTo(100, 0);
    expect(direito.y).toBeCloseTo(100, 0);
  });

  it.each<[string, Olhar, (olho: { x: number; y: number }) => boolean]>([
    ['direita', { giro: 0.5, inclinacao: 0 }, ({ x }) => x > meio(caminhoDoOlho(1)).x],
    ['esquerda', { giro: -0.5, inclinacao: 0 }, ({ x }) => x < meio(caminhoDoOlho(1)).x],
    ['cima', { giro: 0, inclinacao: 0.5 }, ({ y }) => y < 100],
    ['baixo', { giro: 0, inclinacao: -0.5 }, ({ y }) => y > 100],
  ])('vira para a %s', (_lado, olhar, foiParaLa) => {
    expect(foiParaLa(meio(caminhoDoOlho(1, olhar)))).toBe(true);
  });

  it('nenhum ponto sai do corpo, nem quando a esfera vira até o olho passar para trás', () => {
    for (const giro of [-1.6, -0.8, 0, 0.8, 1.6])
      for (const inclinacao of [-0.8, 0, 0.8])
        for (const { x, y } of pontos(caminhoDoOlho(1, { giro, inclinacao })))
          expect(Math.hypot(x - 100, y - 100)).toBeLessThanOrEqual(96.2);
  });

  it('fechado, fica um traço no mesmo lugar', () => {
    const fechado = caminhoDoOlho(1, DE_FRENTE, 0.08);

    expect(altura(fechado)).toBeLessThan(altura(caminhoDoOlho(1)) / 8);
    expect(Math.abs(meio(fechado).x - meio(caminhoDoOlho(1)).x)).toBeLessThan(1);
  });
});

describe('para onde o bot olha', () => {
  const bot = { x: 500, y: 500 };

  it('sem alvo, ou com o alvo em cima dele, olha para a frente', () => {
    expect(olharPara(bot, undefined)).toEqual(DE_FRENTE);
    expect(olharPara(bot, bot)).toEqual(DE_FRENTE);
  });

  it('vira para o lado do alvo, e quanto mais longe, mais vira, até um limite', () => {
    const perto = olharPara(bot, { x: 550, y: 450 });
    const longe = olharPara(bot, { x: 5000, y: -4000 });

    expect(perto.giro).toBeGreaterThan(0);
    expect(perto.inclinacao).toBeGreaterThan(0);
    expect(longe.giro).toBeGreaterThan(perto.giro);
    expect(longe.inclinacao).toBeGreaterThan(perto.inclinacao);
    expect(longe.giro).toBeLessThan(0.9);
    expect(longe.inclinacao).toBeLessThan(0.9);
  });
});

describe('os olhos na página', () => {
  // O bot fica em (100, 100), e a peça, em (900, 100): o jsdom não desenha nada.
  const caixas = new Map<string, DOMRect>([
    ['bot', new DOMRect(50, 50, 100, 100)],
    ['peca', new DOMRect(850, 50, 100, 100)],
    ['link', new DOMRect(50, 850, 100, 100)],
  ]);

  // O módulo guarda onde a pessoa está. Cada teste o importa de novo, para não valer o que o teste
  // anterior fez.
  let useOlhos: (typeof import('./olhos'))['useOlhos'];

  interface Propriedades {
    ativos: boolean;
    comPeca?: boolean;
    trocado?: boolean;
    limiteVertical?: number;
  }
  function Cena({ ativos, comPeca = false, trocado = false, limiteVertical }: Propriedades) {
    const cena = useRef<HTMLDivElement>(null);
    const peca = useRef<HTMLParagraphElement>(null);
    useOlhos(cena, ativos, comPeca ? peca : undefined, { limiteVertical });
    return (
      <div>
        <div ref={cena}>
          <Bot key={String(trocado)} cor="builder" tamanho="projetos" />
          <p ref={peca} data-caixa="peca" />
        </div>
        <a href="#x" data-caixa="link">
          link
        </a>
      </div>
    );
  }

  const olhos = () =>
    [...document.querySelectorAll('[data-olho]')].map((olho) => olho.getAttribute('d') ?? '');
  const DE_FRENTE_NOS_DOIS = [caminhoDoOlho(-1), caminhoDoOlho(1)];
  const direito = () => meio(olhos()[1] ?? '');
  // O jsdom não sabe se o foco veio do teclado.
  const focoDoTeclado = (veio: boolean) => {
    vi.spyOn(HTMLAnchorElement.prototype, 'matches').mockImplementation(
      (seletor) => veio && seletor === ':focus-visible',
    );
  };
  const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const teclar = (key: string) =>
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  const apontar = (tipo: string, x: number, y: number) =>
    document.dispatchEvent(new MouseEvent(tipo, { clientX: x, clientY: y }));

  beforeEach(async () => {
    vi.resetModules();
    ({ useOlhos } = await import('./olhos'));
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout'],
    });
    // Metade do sorteio: a primeira piscada vem depois do que estes testes medem.
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const nome = this.getAttribute('data-caixa') ?? (this.matches('[data-bot]') ? 'bot' : '');
      return caixas.get(nome) ?? new DOMRect();
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('seguem o ponteiro, aos poucos', () => {
    render(<Cena ativos />);
    apontar('pointermove', 1000, 100);

    passar(50);
    const noComeco = direito().x;
    passar(1000);

    expect(noComeco).toBeGreaterThan(meio(caminhoDoOlho(1)).x);
    expect(direito().x).toBeGreaterThan(noComeco);
  });

  it('no toque, olham para o último ponto tocado', () => {
    render(<Cena ativos />);
    apontar('pointerdown', 100, 1000);

    passar(1000);

    expect(direito().y).toBeGreaterThan(110);
  });

  it('no teclado, olham para quem tem o foco, também quando a página rola', () => {
    render(<Cena ativos />);
    const link = document.querySelector('a');
    focoDoTeclado(true);
    act(() => link?.focus());
    passar(1000);
    expect(direito().y).toBeGreaterThan(110);

    caixas.set('link', new DOMRect(50, -950, 100, 100));
    passar(1000);

    expect(direito().y).toBeLessThan(90);
    caixas.set('link', new DOMRect(50, 850, 100, 100));
  });

  it('o foco que não veio do teclado não conta', () => {
    render(<Cena ativos />);
    apontar('pointermove', 1000, 100);
    focoDoTeclado(false);
    act(() => document.querySelector('a')?.focus());

    passar(1000);

    expect(direito().y).toBeCloseTo(100, 0);
  });

  it('o bot que entra depois também segue o ponteiro', () => {
    const { rerender } = render(<Cena ativos />);
    apontar('pointermove', 1000, 100);
    passar(100);
    rerender(<Cena ativos trocado />);
    expect(olhos()).toEqual(DE_FRENTE_NOS_DOIS);

    passar(1000);

    expect(direito().x).toBeGreaterThan(meio(caminhoDoOlho(1)).x + 5);
  });

  it('com o limite vertical, um alvo longe embaixo conta como perto', () => {
    const { rerender } = render(<Cena ativos />);
    apontar('pointermove', 100, 1000);
    passar(1000);
    const semLimite = direito().y;

    rerender(<Cena ativos limiteVertical={60} />);
    passar(2000);

    expect(direito().y).toBeGreaterThan(101);
    expect(direito().y).toBeLessThan((100 + semLimite) / 2);
  });

  it('piscam, e abrem de novo', () => {
    render(<Cena ativos />);
    apontar('pointermove', 100, 100);
    const alturas: number[] = [];

    for (let quadro = 0; quadro < 400; quadro += 1) {
      passar(16);
      alturas.push(altura(olhos()[1] ?? ''));
    }

    const aberto = altura(caminhoDoOlho(1));
    expect(Math.min(...alturas)).toBeLessThan(aberto / 4);
    expect(alturas.at(-1)).toBeCloseTo(aberto, 0);
  });

  it('parados, não se mexem com nada e não pedem nenhum quadro', () => {
    render(<Cena ativos={false} />);
    apontar('pointermove', 1000, 1000);
    apontar('pointerdown', 1000, 1000);

    expect(vi.getTimerCount()).toBe(0);
    passar(6000);

    expect(olhos()).toEqual(DE_FRENTE_NOS_DOIS);
  });

  it('quando param no meio do caminho, voltam para a frente', () => {
    const { rerender } = render(<Cena ativos />);
    apontar('pointermove', 1000, 1000);
    passar(1000);
    expect(olhos()).not.toEqual(DE_FRENTE_NOS_DOIS);

    rerender(<Cena ativos={false} />);
    passar(1000);

    expect(olhos()).toEqual(DE_FRENTE_NOS_DOIS);
    expect(vi.getTimerCount()).toBe(0);
  });

  // Duas seções na tela, e uma sai antes da outra (#233).
  describe('com duas cenas', () => {
    function DuasCenas({ primeira, segunda }: { primeira: boolean; segunda: boolean }) {
      return (
        <>
          <Cena ativos={primeira} />
          <Cena ativos={segunda} />
        </>
      );
    }
    const direitoDaSegunda = () => meio(olhos()[3] ?? '');
    const focarNoLink = () => {
      focoDoTeclado(true);
      act(() => document.querySelector('a')?.focus());
    };

    it('quando uma sai, a outra continua a seguir o ponteiro', () => {
      const { rerender } = render(<DuasCenas primeira segunda />);
      apontar('pointermove', -1000, 100);
      rerender(<DuasCenas primeira={false} segunda />);

      apontar('pointermove', 1000, 100);
      passar(1000);

      expect(direitoDaSegunda().x).toBeGreaterThan(meio(caminhoDoOlho(1)).x + 5);
    });

    it('quando sai a que entrou por último, a primeira continua a seguir o ponteiro', () => {
      const { rerender } = render(<DuasCenas primeira segunda />);
      apontar('pointermove', -1000, 100);
      rerender(<DuasCenas primeira segunda={false} />);

      apontar('pointermove', 1000, 100);
      passar(1000);

      expect(direito().x).toBeGreaterThan(meio(caminhoDoOlho(1)).x + 5);
    });

    it('quando uma sai, a outra continua a seguir o toque', () => {
      const { rerender } = render(<DuasCenas primeira segunda />);
      apontar('pointermove', 100, -1000);
      rerender(<DuasCenas primeira={false} segunda />);

      apontar('pointerdown', 100, 1000);
      passar(1000);

      expect(direitoDaSegunda().y).toBeGreaterThan(110);
    });

    it('quando uma sai, a outra continua a seguir o foco do teclado', () => {
      const { rerender } = render(<DuasCenas primeira segunda />);
      apontar('pointermove', 100, -1000);
      rerender(<DuasCenas primeira={false} segunda />);

      focarNoLink();
      passar(1000);

      expect(direitoDaSegunda().y).toBeGreaterThan(110);
    });

    it.each([
      ['o ponteiro', () => apontar('pointermove', 100, 1000)],
      ['o toque', () => apontar('pointerdown', 100, 1000)],
      ['o foco', focarNoLink],
    ])('sem nenhuma na tela, a que volta olha para %s que veio depois', (_nome, mexer) => {
      const { rerender } = render(<DuasCenas primeira segunda />);
      apontar('pointermove', 100, -1000);
      rerender(<DuasCenas primeira={false} segunda />);
      rerender(<DuasCenas primeira={false} segunda={false} />);

      mexer();
      rerender(<DuasCenas primeira={false} segunda />);
      passar(1000);

      expect(direitoDaSegunda().y).toBeGreaterThan(110);
    });

    // O link fica embaixo dos bots, e o ponteiro, em cima (#240).
    describe('num trecho sem nenhuma na tela', () => {
      it('a que entra pelo Tab olha para o foco, e não para o ponteiro antigo', () => {
        const { rerender } = render(<DuasCenas primeira segunda={false} />);
        apontar('pointerdown', 100, -1000);
        rerender(<DuasCenas primeira={false} segunda={false} />);

        teclar('Tab');
        focarNoLink();
        rerender(<DuasCenas primeira={false} segunda />);
        passar(1000);

        expect(direitoDaSegunda().y).toBeGreaterThan(110);
      });

      it('o ponteiro que se mexe depois do foco ganha dele', () => {
        const { rerender } = render(<DuasCenas primeira segunda={false} />);
        rerender(<DuasCenas primeira={false} segunda={false} />);

        focarNoLink();
        apontar('pointermove', 100, -990);
        apontar('pointermove', 100, -1000);
        rerender(<DuasCenas primeira={false} segunda />);
        passar(1000);

        expect(direitoDaSegunda().y).toBeLessThan(90);
      });

      it('um link clicado não ganha do ponteiro', () => {
        const { rerender } = render(<DuasCenas primeira segunda={false} />);
        apontar('pointermove', 100, -1000);
        rerender(<DuasCenas primeira={false} segunda={false} />);

        focoDoTeclado(false);
        act(() => document.querySelector('a')?.focus());
        rerender(<DuasCenas primeira={false} segunda />);
        passar(1000);

        expect(direitoDaSegunda().y).toBeLessThan(90);
      });

      it('nada do que a pessoa faz pede um quadro', () => {
        const { rerender } = render(<DuasCenas primeira segunda={false} />);
        expect(vi.getTimerCount(), 'controle: com uma na tela, há quadro pedido').toBe(1);
        rerender(<DuasCenas primeira={false} segunda={false} />);

        apontar('pointermove', 100, -1000);
        apontar('pointerdown', 100, -1000);
        teclar('Tab');
        focarNoLink();

        expect(vi.getTimerCount()).toBe(0);
      });
    });
  });

  // Quando a página rola, o WebKit repete o pointermove com o ponteiro parado (#240).
  it('o pointermove no mesmo lugar não ganha do foco', () => {
    render(<Cena ativos />);
    apontar('pointermove', 100, -1000);
    focoDoTeclado(true);
    act(() => document.querySelector('a')?.focus());

    apontar('pointermove', 100, -1000);
    passar(1000);

    expect(direito().y).toBeGreaterThan(110);
  });

  // O ponteiro pode ter se mexido antes de haver ouvinte: o primeiro aviso não diz se ele andou agora.
  it('o primeiro pointermove não ganha do foco, e o seguinte, em outro lugar, ganha', () => {
    render(<Cena ativos />);
    focoDoTeclado(true);
    act(() => document.querySelector('a')?.focus());

    apontar('pointermove', 100, -1000);
    passar(1000);
    expect(direito().y).toBeGreaterThan(110);

    apontar('pointermove', 100, -990);
    passar(1000);
    expect(direito().y).toBeLessThan(90);
  });

  it('o pointermove no lugar do último toque também não ganha do foco', () => {
    render(<Cena ativos />);
    apontar('pointermove', 100, 0);
    apontar('pointerdown', 100, -1000);
    teclar('Enter');
    focoDoTeclado(true);
    act(() => document.querySelector('a')?.focus());

    apontar('pointermove', 100, -1000);
    passar(1000);

    expect(direito().y).toBeGreaterThan(110);
  });

  // No Safari, o título para onde um link clicado leva fica com :focus-visible (#240).
  it('o foco que vem de um clique não ganha do ponteiro, nem com :focus-visible', () => {
    render(<Cena ativos />);
    apontar('pointerdown', 100, -1000);
    // A mão mexe um pouco antes de soltar o botão.
    apontar('pointermove', 100, -999);
    focoDoTeclado(true);
    act(() => document.querySelector('a')?.focus());
    act(() => document.querySelector('a')?.blur());
    act(() => document.querySelector('a')?.focus());

    passar(1000);

    expect(direito().y).toBeLessThan(90);
  });

  // As setas de Projetos mudam o foco antes de a tecla chegar ao document (#240).
  it('a tecla que muda o foco no caminho já tira a vez do clique', () => {
    render(<Cena ativos />);
    apontar('pointerdown', 100, -1000);
    focoDoTeclado(true);
    document.body.addEventListener('keydown', () => document.querySelector('a')?.focus(), {
      once: true,
    });

    teclar('ArrowDown');
    passar(1000);

    expect(direito().y).toBeGreaterThan(110);
  });

  it('antes da primeira seção com bots, ninguém ouve o ponteiro', () => {
    const { rerender } = render(<Cena ativos={false} />);
    apontar('pointermove', 1000, 1000);

    rerender(<Cena ativos />);
    passar(1000);

    expect(olhos()).toEqual(DE_FRENTE_NOS_DOIS);
  });

  // Como os ouvintes não saem, um novo a cada entrada se acumularia.
  it.each(['pointermove', 'pointerdown', 'keydown', 'focusin'])(
    'a seção que entra de novo não acrescenta ouvinte de %s',
    (evento) => {
      const ouvir = vi.spyOn(document, 'addEventListener');
      const { rerender } = render(<Cena ativos />);
      rerender(<Cena ativos={false} />);
      rerender(<Cena ativos />);

      const ligados = ouvir.mock.calls.filter(([tipo]) => tipo === evento);
      expect(ligados, 'controle: ligou nas duas entradas').toHaveLength(2);
      expect(new Set(ligados.map(([, funcao]) => funcao)).size).toBe(1);
    },
  );

  it('o clique sem mexer o ponteiro ganha do foco', () => {
    render(<Cena ativos />);
    apontar('pointermove', 100, -1000);
    focoDoTeclado(true);
    act(() => document.querySelector('a')?.focus());

    apontar('pointerdown', 100, -1000);
    passar(1000);

    expect(direito().y).toBeLessThan(90);
  });
});

// Cada teste daqui importa o módulo de novo: sem isso, valeria o ponteiro do teste anterior.
describe('sem ninguém para olhar', () => {
  beforeEach(() => vi.resetModules());

  async function abrir(quantos: number, comPeca: boolean, focado?: HTMLElement) {
    const { useOlhos: useOlhosNovo } = await import('./olhos');
    const { Bot: BotNovo } = await import('./Bot');
    function Cena() {
      const cena = useRef<HTMLDivElement>(null);
      const peca = useRef<HTMLParagraphElement>(null);
      useOlhosNovo(cena, true, comPeca ? peca : undefined);
      return (
        <div ref={cena}>
          {Array.from({ length: quantos }, (_, i) => (
            <BotNovo key={i} cor="lead" tamanho="topo" />
          ))}
          <p ref={peca} />
        </div>
      );
    }
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout'],
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    // Os bots ficam em fila, da esquerda para a direita, e a peça, embaixo.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this === focado) return new DOMRect(0, 900, 100, 100);
      const fila = [...document.querySelectorAll('[data-bot]')].indexOf(this);
      return fila < 0 ? new DOMRect(0, 900, 100, 100) : new DOMRect(fila * 400, 0, 100, 100);
    });
    render(<Cena />);
    act(() => vi.advanceTimersByTime(1000));
    return [...document.querySelectorAll('[data-olho="1"]')].map((olho) =>
      meio(olho.getAttribute('d') ?? ''),
    );
  }

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('um bot olha para o outro', async () => {
    const [primeiro, segundo] = await abrir(2, false);

    expect(primeiro?.x).toBeGreaterThan(meio(caminhoDoOlho(1)).x);
    expect(segundo?.x).toBeLessThan(meio(caminhoDoOlho(1)).x);
  });

  it('com a peça da seção, olha para ela', async () => {
    const [bot] = await abrir(1, true);

    expect(bot?.y).toBeGreaterThan(110);
  });

  // Pelo Tab, o foco chega antes de a seção aparecer, quando ainda não há ouvinte.
  it('com o foco do teclado já num link, olha para ele', async () => {
    const link = document.body.appendChild(document.createElement('a'));
    link.href = '#x';
    link.focus();
    vi.spyOn(link, 'matches').mockImplementation((seletor) => seletor === ':focus-visible');

    const [bot] = await abrir(1, false, link);
    link.remove();

    expect(bot?.y).toBeGreaterThan(110);
  });

  it('sozinho, olha para a frente', async () => {
    const [bot] = await abrir(1, false);

    expect(bot).toEqual(meio(caminhoDoOlho(1)));
  });
});

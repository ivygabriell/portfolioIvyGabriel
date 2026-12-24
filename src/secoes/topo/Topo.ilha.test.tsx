// @vitest-environment jsdom
// O movimento do topo, montado como o carregador o monta (src/ilhas/carregador.ts). O jsdom não tem
// animação nem desenho: aqui estão as decisões, e o que se vê está em tests/tela/topo.spec.ts.
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { montar } from './Topo.ilha';
import { Topo } from './Topo';

const PROMPT = 'construo com Java';
const topo = {
  nome: 'Ivo Teste',
  titulo: { pt: 'Título', en: 'Title' },
  nivel: { pt: 'júnior', en: 'junior' },
  modalidade: { pt: 'remoto', en: 'remote' },
  frase: { pt: 'com foco.', en: 'with focus.' },
  foco: { pt: 'foco', en: 'focus' },
  prompt: { pt: PROMPT, en: PROMPT },
};

/** Uma animação do CSS, no que a ilha usa dela. */
class Animacao {
  currentTime = 0;
  playState = 'running';
  terminar = () => {};
  desistir: (motivo: Error) => void = () => {};
  ready = Promise.resolve();
  finished = new Promise<void>((resolve, reject) => {
    this.terminar = resolve;
    this.desistir = reject;
  });
  effect = { getComputedTiming: () => ({ delay: 650 }) };
  finish = vi.fn(() => (this.playState = 'finished'));
}

let menosMovimento = false;
let abertura: Animacao | undefined;
let doPrompt: Animacao | undefined;
let animados: { quem: Element; quadros: PropertyIndexedKeyframes; fim: () => void }[];

const parte = <T extends HTMLElement = HTMLElement>(seletor: string) => {
  const achada = document.querySelector<T>(seletor);
  if (!achada) throw new Error(`a página não tem ${seletor}`);
  return achada;
};
const digitado = () => parte('.topo-digitado').textContent;
const passar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

async function abrir(): Promise<void> {
  porNaPagina(<Topo idioma="pt" topo={topo} contato={{ email: 'a@exemplo.test' }} />);
  await act(async () => {
    montar(parte('[data-ilha="topo"]'));
    await vi.advanceTimersByTimeAsync(50);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  menosMovimento = false;
  abertura = new Animacao();
  doPrompt = new Animacao();
  animados = [];
  vi.stubGlobal('matchMedia', () => ({
    matches: menosMovimento,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private readonly avisar: (entradas: { isIntersecting: boolean }[]) => void) {}
      observe() {
        this.avisar([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
  // O CSS só anima com movimento; sem ele, não há animação nenhuma.
  Element.prototype.getAnimations = function (this: Element) {
    const suas = this.matches('.topo-abertura')
      ? [abertura]
      : this.matches('.topo-prompt-visto')
        ? [doPrompt]
        : this.matches('.topo')
          ? [abertura, doPrompt]
          : [];
    return suas.filter(Boolean) as unknown as Animation[];
  };
  Element.prototype.animate = function (this: Element, quadros) {
    const animacao = { onfinish: () => {}, cancel: () => {} };
    animados.push({
      quem: this,
      quadros: quadros as PropertyIndexedKeyframes,
      fim: () => animacao.onfinish(),
    });
    return animacao as unknown as Animation;
  };
});

afterEach(() => {
  // A ilha de um teste continua ouvindo o documento: com a abertura terminada, ela não faz nada.
  if (abertura) abertura.playState = 'finished';
  document.body.replaceChildren();
  history.replaceState(null, '', '/');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, 'getAnimations');
  Reflect.deleteProperty(Element.prototype, 'animate');
});

describe('quando se mexe (R-36)', () => {
  it('na tela, diz ao CSS que pode', async () => {
    porNaPagina(<Topo idioma="pt" topo={topo} contato={{ email: 'a@exemplo.test' }} />);
    expect(document.querySelector('[data-anima]')).toBeNull();
    document.body.replaceChildren();

    await abrir();

    expect(parte('.topo-cena').hasAttribute('data-anima')).toBe(true);
  });

  it('com o pedido de menos movimento, fica como saiu do build', async () => {
    menosMovimento = true;
    abertura = undefined;
    doPrompt = undefined;
    await abrir();
    const antes = parte('.topo').cloneNode(true);

    parte('.topo').dispatchEvent(new MouseEvent('pointermove', { clientX: 50, clientY: 60 }));
    await passar(20_000);

    expect(parte('.topo-cena').hasAttribute('data-anima')).toBe(false);
    expect(parte('.topo').isEqualNode(antes)).toBe(true);
    expect(animados).toEqual([]);
  });
});

describe('abertura (R-01)', () => {
  it.each([
    ['um toque', () => new MouseEvent('pointerdown', { bubbles: true })],
    ['uma tecla', () => new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })],
  ])('%s a fecha, e o resto não espera mais por ela', async (_nome, evento) => {
    await abrir();
    if (abertura) abertura.currentTime = 200;
    if (doPrompt) doPrompt.currentTime = 200;

    document.body.dispatchEvent(evento());

    expect(abertura?.finish).toHaveBeenCalledOnce();
    expect(doPrompt?.currentTime).toBe(650);
  });

  it('no meio do círculo, fecha sem adiantar o resto', async () => {
    await abrir();
    if (abertura) abertura.currentTime = 900;
    if (doPrompt) doPrompt.currentTime = 900;

    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));

    expect(abertura?.finish).toHaveBeenCalledOnce();
    expect(doPrompt?.currentTime).toBe(900);
  });

  // Sem isso, voltar a um endereço sem âncora faria o CSS mostrar a abertura de novo.
  it('não volta depois que a pessoa vai a uma seção', async () => {
    await abrir();
    expect(parte('.topo').hasAttribute('data-visto')).toBe(false);

    dispatchEvent(new HashChangeEvent('hashchange'));

    expect(parte('.topo').hasAttribute('data-visto')).toBe(true);
  });

  it('com #seção no endereço, já começa vista', async () => {
    history.replaceState(null, '', '/pt/#projetos');
    await abrir();

    expect(parte('.topo').hasAttribute('data-visto')).toBe(true);
  });
});

describe('prompt (R-01)', () => {
  it('escreve uma letra a cada 58 ms, com o lugar do texto inteiro guardado', async () => {
    await abrir();
    expect(digitado()).toBe('');

    doPrompt?.terminar();
    await passar(0);
    await passar(58 * 3);

    expect(digitado()).toBe('con');
    expect(parte('.topo-falta').textContent).toBe(PROMPT.slice(3));
    await passar(58 * PROMPT.length);
    expect(digitado()).toBe(PROMPT);
  });

  it('quem lê com leitor de tela tem a frase inteira desde o começo', async () => {
    await abrir();

    expect(parte('.topo-prompt .so-leitor').textContent).toBe(PROMPT);
  });

  it('se a ilha chega depois de a frase aparecer, ela não é apagada', async () => {
    if (doPrompt) doPrompt.playState = 'finished';
    await abrir();

    expect(digitado()).toBe(PROMPT);
  });

  it('se a animação é cancelada, a frase aparece inteira', async () => {
    await abrir();

    doPrompt?.desistir(new DOMException('cancelada', 'AbortError'));
    await passar(0);

    expect(digitado()).toBe(PROMPT);
  });
});

describe('lente (R-01)', () => {
  const lugarDaLente = () => {
    const { style } = parte('.topo-nome');
    return [style.getPropertyValue('--lente-x'), style.getPropertyValue('--lente-y')];
  };

  it('segue o ponteiro e volta ao lugar quando ele sai', async () => {
    await abrir();
    vi.spyOn(parte('.topo-nome'), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 100, 300, 200),
    );

    parte('.topo').dispatchEvent(new MouseEvent('pointermove', { clientX: 70, clientY: 160 }));
    expect(lugarDaLente()).toEqual(['50px', '60px']);

    parte('.topo').dispatchEvent(new MouseEvent('pointerleave'));
    expect(lugarDaLente()).toEqual(['', '']);
  });

  it('o bot dentro dela vira contorno, e o de fora, não', async () => {
    await abrir();
    parte('.topo-nome').style.setProperty('--lente-raio', '100px');
    vi.spyOn(parte('.topo-lente'), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 100, 0, 0),
    );
    for (const [bot, x] of [
      ['.topo-bot-designer', 150],
      ['.topo-bot-builder', 400],
    ] as const)
      vi.spyOn(parte(bot), 'getBoundingClientRect').mockReturnValue(new DOMRect(x, 80, 40, 40));

    await passar(200);

    expect(parte('.topo-bot-designer').hasAttribute('data-fio')).toBe(true);
    expect(parte('.topo-bot-builder').hasAttribute('data-fio')).toBe(false);
  });
});

describe('bots (R-38)', () => {
  const saltos = () => animados.filter(({ quem }) => quem.closest('.topo-bot-lead'));

  it('o bot do nome descansa, atravessa de letra em letra e descansa na outra ponta', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    await abrir();
    await passar(3900);
    expect(saltos()).toHaveLength(0);

    await passar(100);
    // I, as duas pontas do V e o O: três saltos, com 170 ms entre eles.
    for (let feitos = 1; feitos <= 3; feitos += 1) {
      expect(saltos().filter(({ quadros }) => quadros.translate)).toHaveLength(feitos);
      act(() =>
        saltos()
          .findLast(({ quadros }) => quadros.translate)
          ?.fim(),
      );
      await passar(170);
    }

    expect(saltos().filter(({ quadros }) => quadros.translate)).toHaveLength(3);
    await passar(4000);
    expect(saltos().filter(({ quadros }) => quadros.translate)).toHaveLength(4);
  });

  it('clicar num bot o faz pular, e o clique ao lado, não', async () => {
    await abrir();
    parte('.topo-retrato').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(animados).toHaveLength(0);

    parte('.topo-bot-builder svg').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));

    expect(animados.map(({ quem }) => quem)).toEqual([parte('.topo-bot-builder svg')]);
  });
});

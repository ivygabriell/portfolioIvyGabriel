// @vitest-environment jsdom
// As fitas montadas como o carregador as monta (src/ilhas/carregador.ts). O jsdom não anima nem
// mede: aqui se confere quem se mexe e quando. O desenho do movimento, no navegador, está em
// tests/tela/certificacoes.spec.ts.
import { act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carregarConteudo } from '../../conteudo/ler';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { Certificacoes } from './Certificacoes';
import { montar } from './Certificacoes.ilha';

/** Uma animação pedida: em qual fita, a espera, a duração, e se rola (o bot gira) ou só pula. */
interface Pedida {
  fita: number;
  espera: number;
  dura: number;
  rola: boolean;
}

let pedidas: Pedida[];
let correndo: Map<Animation, Element>;
let porNaTela: (naTela: boolean) => void;
let menosMovimento: boolean;
let topoDasFitas: number;

const cena = () => document.querySelector<HTMLElement>('.certificacoes') as HTMLElement;
const fitas = () => [...document.querySelectorAll<HTMLElement>('.certificacoes-fita')];
const enroladas = () => cena().dataset.enroladas !== undefined;
const roladas = () =>
  pedidas.filter(({ rola }) => rola).map(({ fita, espera, dura }) => [fita, espera, dura]);
const pulos = () => pedidas.filter(({ rola }) => !rola).map(({ fita }) => fita);

/** Todas as animações chegam ao fim, inclusive as que uma delas começa ao terminar. */
function terminarTudo(): void {
  while (correndo.size > 0)
    for (const animacao of [...correndo.keys()]) {
      correndo.delete(animacao);
      animacao.onfinish?.(new Event('finish') as AnimationPlaybackEvent);
    }
}

beforeEach(async () => {
  pedidas = [];
  correndo = new Map();
  menosMovimento = false;
  topoDasFitas = 2000;
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: menosMovimento }));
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
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, topoDasFitas, 300, 400),
  );
  // O que as fitas usam da Web Animations API, que o jsdom não tem.
  Element.prototype.animate = function (quadros, tempo) {
    const animacao: Animation = {
      onfinish: null,
      cancel: () => correndo.delete(animacao),
    } as unknown as Animation;
    correndo.set(animacao, this);
    // A tira se abre junto com o bot: conta só o bot.
    const { delay = 0, duration } = tempo as KeyframeAnimationOptions;
    if (!this.matches('.certificacoes-tira'))
      pedidas.push({
        fita: fitas().findIndex((fita) => fita.contains(this)),
        espera: delay,
        dura: Number(duration),
        rola: 'rotate' in (quadros ?? {}),
      });
    return animacao;
  };
  // Como no navegador: sem o subtree, só as animações do próprio elemento.
  Element.prototype.getAnimations = function (opcoes) {
    return [...correndo]
      .filter(([, dono]) => (opcoes?.subtree ? this.contains(dono) : dono === this))
      .map(([animacao]) => animacao);
  };

  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  porNaPagina(<Certificacoes idioma="pt" conteudo={conteudo.valor} />);
});

afterEach(() => {
  document.body.replaceChildren();
  Reflect.deleteProperty(Element.prototype, 'animate');
  Reflect.deleteProperty(Element.prototype, 'getAnimations');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const montarAsFitas = () =>
  act(() => montar(document.querySelector('[data-ilha="certificacoes"]') as HTMLElement));

describe('ilha das certificações (R-19)', () => {
  // Se o HTML da ilha não fosse o do build, o React avisaria, e jogaria fora os elementos.
  it('monta sobre o HTML do build: sem avisos, e com os mesmos elementos', () => {
    const avisos = vi.spyOn(console, 'error');
    const doBuild = fitas();

    montarAsFitas();
    porNaTela(true);

    expect(cena().dataset.anima).toBe('true');
    expect(fitas().map((fita, i) => fita === doBuild[i])).toEqual([true, true, true, true]);
    expect(avisos).not.toHaveBeenCalled();
  });

  it('montadas fora da tela, as fitas se enrolam e abrem em fila quando a seção entra', () => {
    montarAsFitas();
    expect(enroladas()).toBe(true);
    expect(roladas()).toEqual([]);

    porNaTela(true);

    expect(enroladas()).toBe(false);
    expect(roladas()).toEqual([
      [0, 0, 1500],
      [1, 230, 1500],
      [2, 460, 1500],
      [3, 690, 1500],
    ]);
  });

  it('montadas já na tela, não se enrolam: nenhum tema some de quem está lendo', () => {
    topoDasFitas = 100;

    montarAsFitas();
    porNaTela(true);

    expect(enroladas()).toBe(false);
    expect(roladas()).toEqual([]);
  });

  // A caixa das fitas do teste tem 400 px de altura.
  it.each([
    ['logo abaixo da tela', () => innerHeight, true],
    ['com a primeira linha à vista', () => innerHeight - 1, false],
    ['com a última linha à vista', () => -399, false],
    ['logo acima da tela', () => -400, true],
  ])('montadas %s, as fitas só se enrolam se ninguém as vê', (_onde, topo, esperado) => {
    topoDasFitas = topo();

    montarAsFitas();

    expect(enroladas()).toBe(esperado);
  });

  it('o primeiro pulo vem em 1,9 s, e não antes', () => {
    topoDasFitas = 100;
    montarAsFitas();
    porNaTela(true);

    vi.advanceTimersByTime(1899);
    expect(pulos()).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(pulos()).toEqual([0]);
  });

  it('montada e em movimento, nada recebe foco nem vira controle', () => {
    montarAsFitas();
    porNaTela(true);
    const todos = [cena(), ...cena().querySelectorAll<HTMLElement>('*')];

    expect(todos.filter(({ tabIndex }) => tabIndex >= 0)).toEqual([]);
    expect(todos.filter((elemento) => elemento.hasAttribute('role'))).toEqual([]);
  });

  it('cada bot pula ao chegar; depois, um por vez, a cada 1,9 s', () => {
    montarAsFitas();
    porNaTela(true);
    terminarTudo();
    expect(pulos()).toEqual([0, 1, 2, 3]);

    pedidas = [];
    for (let vez = 0; vez < 5; vez += 1) {
      vi.advanceTimersByTime(1900);
      terminarTudo();
    }

    expect(pulos()).toEqual([0, 1, 2, 3, 0]);
  });

  it('o bot que ainda rola não pula', () => {
    montarAsFitas();
    porNaTela(true);

    vi.advanceTimersByTime(1900);

    expect(pulos()).toEqual([]);
  });

  it('com o mouse em cima, o bot da fita pula; com o toque, não', () => {
    topoDasFitas = 100;
    montarAsFitas();
    porNaTela(true);

    fireEvent.pointerEnter(fitas()[2] as HTMLElement, { pointerType: 'touch' });
    expect(pulos()).toEqual([]);

    fireEvent.pointerEnter(fitas()[2] as HTMLElement, { pointerType: 'mouse' });
    expect(pulos()).toEqual([2]);
  });

  it('o clique desenrola só aquela fita de novo, e não quem seleciona o texto dela', () => {
    topoDasFitas = 100;
    montarAsFitas();
    porNaTela(true);
    const fita = fitas()[1] as HTMLElement;

    getSelection()?.selectAllChildren(fita);
    fireEvent.click(fita);
    expect(roladas()).toEqual([]);

    getSelection()?.removeAllRanges();
    fireEvent.click(fita);
    expect(roladas()).toEqual([[1, 0, 1100]]);
  });

  it('o clique na fita que ainda rola recomeça a dela, sem deixar a de antes por baixo', () => {
    montarAsFitas();
    porNaTela(true);
    const daTiraEDoBot = 2 * fitas().length;
    expect(correndo.size).toBe(daTiraEDoBot);

    fireEvent.click(fitas()[3] as HTMLElement);

    expect(correndo.size).toBe(daTiraEDoBot);
    expect(roladas().at(-1)).toEqual([3, 0, 1100]);
  });

  // O NVDA diz "clicável" em cada texto de dentro de um elemento com ouvinte de clique.
  it('nenhum elemento da seção ouve o clique: quem ouve é o documento', () => {
    const ouvir = vi.spyOn(EventTarget.prototype, 'addEventListener');
    topoDasFitas = 100;
    montarAsFitas();
    porNaTela(true);

    const quemOuve = ouvir.mock.calls.flatMap(([evento], i) =>
      evento === 'click' ? [ouvir.mock.contexts[i]] : [],
    );
    expect(quemOuve).toContain(document);
    expect(quemOuve.filter((alvo) => alvo instanceof Element && cena().contains(alvo))).toEqual([]);
  });

  it('fora da tela, tudo para, e as fitas ficam abertas', () => {
    montarAsFitas();
    porNaTela(true);
    porNaTela(false);
    expect(correndo.size).toBe(0);
    expect(enroladas()).toBe(false);

    pedidas = [];
    vi.advanceTimersByTime(19_000);
    fireEvent.click(fitas()[0] as HTMLElement);

    expect(pedidas).toEqual([]);
  });

  it('com movimento reduzido, nada se move, nem com o clique', () => {
    menosMovimento = true;
    montarAsFitas();
    porNaTela(true);

    vi.advanceTimersByTime(19_000);
    fireEvent.click(fitas()[0] as HTMLElement);

    expect(pedidas).toEqual([]);
  });

  it('com movimento reduzido, as fitas nem se marcam como enroladas', () => {
    menosMovimento = true;

    montarAsFitas();

    expect(enroladas()).toBe(false);
  });
});

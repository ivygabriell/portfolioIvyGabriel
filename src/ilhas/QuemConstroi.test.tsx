// @vitest-environment jsdom
// A ilha "Quem constrói" (R-38) sobre o HTML do build. O desenho, o movimento e o que o balão cobre
// são conferidos no navegador, em tests/tela/quem-constroi.spec.ts.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import type { Site } from '../conteudo/esquemas';
import { LugarDeQuemConstroi } from '../secoes/projetos/LugarDeQuemConstroi';

const FALAS: NonNullable<Site['falasDosBots']> = {
  builder: { pt: 'Essa é pesada!', en: 'This one is heavy!' },
  designer: { pt: 'Mais para a esquerda…', en: 'More to the left…' },
  revisao: { pt: 'Aprovado!', en: 'Approved!' },
  lead: { pt: 'Liga!', en: 'Switch it on!' },
};

// O jsdom não tem IntersectionObserver nem matchMedia: estes respondem quando o teste pede.
interface Observador {
  readonly margem: string | undefined;
  readonly alvos: Set<Element>;
  avisar(...cruza: boolean[]): void;
}
let observadores: Observador[];
let menosMovimento: EventTarget & { matches: boolean };

function simularONavegador(): void {
  observadores = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      readonly alvos = new Set<Element>();
      readonly margem: string | undefined;
      constructor(
        readonly aoCruzar: IntersectionObserverCallback,
        opcoes?: IntersectionObserverInit,
      ) {
        this.margem = opcoes?.rootMargin;
        observadores.push(this);
      }
      observe(alvo: Element) {
        this.alvos.add(alvo);
      }
      unobserve(alvo: Element) {
        this.alvos.delete(alvo);
      }
      disconnect() {
        this.alvos.clear();
      }
      avisar(...cruza: boolean[]) {
        const entradas = cruza.flatMap((isIntersecting) =>
          [...this.alvos].map((target) => ({ target, isIntersecting })),
        );
        act(() =>
          this.aoCruzar(
            entradas as unknown as IntersectionObserverEntry[],
            this as unknown as IntersectionObserver,
          ),
        );
      }
    },
  );
  menosMovimento = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', (consulta: string) => {
    expect(consulta).toBe('(prefers-reduced-motion: reduce)');
    return menosMovimento;
  });
}

/** Quem avisa que a faixa está a uma tela de entrar, e quem avisa que ela está na tela. */
const daCarga = () => observadores.find(({ margem }) => margem !== undefined);
const daTela = () => observadores.find(({ margem }) => margem === undefined);

// O HTML do build é lido em outro documento e refeito neste, como em ilhas.test.tsx.
function copiar(original: Node): Node {
  if (original.nodeType === 3 /* Node.TEXT_NODE */)
    return document.createTextNode(original.textContent ?? '');
  // O React separa dois textos vizinhos com um comentário vazio, e a hidratação conta com ele.
  if (original.nodeType === 8 /* Node.COMMENT_NODE */)
    return document.createComment(original.textContent ?? '');
  const elemento = original as Element;
  const copia = document.createElementNS(elemento.namespaceURI, elemento.localName);
  for (const { name, value } of elemento.attributes) copia.setAttribute(name, value);
  copia.append(...[...elemento.childNodes].map(copiar));
  return copia;
}

function abrirAPagina(falas: Site['falasDosBots'] = FALAS): void {
  const pagina = document.createElement('main');
  const html = renderToString(<LugarDeQuemConstroi idioma="pt" falas={falas} />);
  pagina.append(...[...lerHtml(html).body.childNodes].map(copiar));
  const fora = document.createElement('button');
  fora.textContent = 'Fora';
  document.body.append(pagina, fora);
}

const faixa = () => screen.getByRole('figure', { name: 'Quem constrói' });
const bot = (nome: string) => screen.getByRole('button', { name: `Bot ${nome}` });
const balao = () => screen.getByRole('status');
const abertos = () =>
  screen
    .getAllByRole('button', { expanded: true })
    .map((botao) => botao.getAttribute('aria-label'));

/** A faixa montada e na tela. */
async function montar(falas?: Site['falasDosBots']): Promise<void> {
  abrirAPagina(falas);
  await import('./ilhas');
  daCarga()?.avisar(true);
  await waitFor(() => expect(faixa().dataset.laco).toBeDefined());
  daTela()?.avisar(true);
}

// Cada teste monta a própria página: o que ela escuta no documento sai com ela.
let ouvintes: AbortController;
function soltarOsOuvintesNoFim(): void {
  ouvintes = new AbortController();
  const escutar = document.addEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation(
    (tipo: string, ouvinte: EventListenerOrEventListenerObject, opcoes?: unknown) => {
      const resto = typeof opcoes === 'object' ? opcoes : { capture: opcoes === true };
      escutar(tipo, ouvinte, { ...resto, signal: ouvintes.signal });
    },
  );
}

let erros: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.resetModules();
  simularONavegador();
  soltarOsOuvintesNoFim();
  // O jsdom não rola a página.
  Element.prototype.scrollIntoView = () => {};
  erros = vi.spyOn(console, 'error');
});

afterEach(() => {
  // Um HTML diferente do da ilha faria o React avisar e montar tudo de novo.
  const avisos = erros.mock.calls.map(String);
  vi.restoreAllMocks();
  ouvintes.abort();
  if (avisos.length > 0) throw new Error(avisos.join('\n'));
  document.body.replaceChildren();
  vi.doUnmock('./QuemConstroi');
  vi.unstubAllGlobals();
});

describe('a carga (R-38)', () => {
  it('a ilha só monta quando a faixa está a uma tela de entrar', async () => {
    abrirAPagina();
    await import('./ilhas');
    expect(daCarga()?.margem).toBe('100% 0px');
    daCarga()?.avisar(false);
    expect(faixa().dataset.laco).toBeUndefined();
    expect(screen.getAllByRole('button')).toHaveLength(1);

    daCarga()?.avisar(true);

    await waitFor(() => expect(bot('Lead')).toBeTruthy());
    expect(daCarga()?.alvos.size).toBe(0);
  });

  it('se o arquivo não chega, a faixa continua parada, com as falas, e sem erro', async () => {
    const tentativa = vi.fn(() => {
      throw new Error('a rede caiu');
    });
    vi.doMock('./QuemConstroi', tentativa);
    const semDono = vi.fn();
    process.on('unhandledRejection', semDono);
    abrirAPagina();
    await import('./ilhas');

    daCarga()?.avisar(true);
    await waitFor(() => expect(tentativa).toHaveBeenCalled());
    await new Promise((pronto) => setTimeout(pronto, 50));

    process.off('unhandledRejection', semDono);
    expect(semDono).not.toHaveBeenCalled();
    expect(faixa().dataset.laco).toBeUndefined();
    expect(faixa().querySelectorAll('figcaption p')).toHaveLength(4);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('o balão (R-38)', () => {
  it('cada bot abre a própria fala, uma de cada vez', async () => {
    await montar();
    expect(balao().textContent).toBe('');

    for (const [nome, fala] of [
      ['Builder', 'Essa é pesada!'],
      ['Designer', 'Mais para a esquerda…'],
      ['Revisão', 'Aprovado!'],
      ['Lead', 'Liga!'],
    ] as const) {
      await userEvent.click(bot(nome));

      expect(balao().textContent).toContain(fala);
      expect(balao().textContent).toContain(nome);
      expect(abertos()).toEqual([`Bot ${nome}`]);
    }
  });

  it('escolher o mesmo bot de novo fecha, também com Enter e espaço', async () => {
    await montar();
    bot('Lead').focus();

    await userEvent.keyboard('{Enter}');
    expect(abertos()).toEqual(['Bot Lead']);
    await userEvent.keyboard(' ');

    expect(balao().textContent).toBe('');
    expect(bot('Lead').getAttribute('aria-expanded')).toBe('false');
  });

  it('o segundo clique do mouse no mesmo bot fecha', async () => {
    await montar();

    await userEvent.click(bot('Lead'));
    expect(abertos()).toEqual(['Bot Lead']);
    await userEvent.click(bot('Lead'));

    expect(balao().textContent).toBe('');
  });

  // O gesto que rola a página termina em pointercancel, e o Safari do iPhone não avisa o clique fora
  // de um controle: só o pointerup fecha.
  it('rolar com o dedo não fecha, nem o botão direito; soltar o toque fora fecha', async () => {
    await montar();
    await userEvent.click(bot('Lead'));
    const titulo = screen.getByRole('heading');

    fireEvent.pointerDown(titulo);
    fireEvent.pointerCancel(titulo);
    fireEvent.pointerUp(titulo, { button: 2 });
    expect(abertos()).toEqual(['Bot Lead']);

    fireEvent.pointerUp(titulo);
    expect(balao().textContent).toBe('');
  });

  it('o balão que abre rola a página só o bastante para aparecer', async () => {
    await montar();
    const rolar = vi.spyOn(Element.prototype, 'scrollIntoView');

    await userEvent.click(bot('Lead'));

    // Antes, o foco do botão pode ter rolado a página até ele (ilhas.tsx).
    expect(rolar.mock.contexts.at(-1)).toBe(balao().firstElementChild);
    expect(rolar).toHaveBeenLastCalledWith({ block: 'nearest' });
  });

  it('Esc fecha, e o foco fica no bot; outra tecla não fecha', async () => {
    await montar();
    await userEvent.click(bot('Revisão'));

    await userEvent.keyboard('a');
    expect(abertos()).toEqual(['Bot Revisão']);
    await userEvent.keyboard('{Escape}');

    expect(balao().textContent).toBe('');
    expect(document.activeElement).toBe(bot('Revisão'));
  });

  it('o toque fora e no próprio balão fecham, sem levar o foco de volta ao bot', async () => {
    await montar();
    const fora = screen.getByRole('button', { name: 'Fora' });
    await userEvent.click(bot('Lead'));
    await userEvent.click(fora);
    expect(balao().textContent).toBe('');
    expect(document.activeElement).toBe(fora);

    await userEvent.click(bot('Lead'));
    await userEvent.click(screen.getByText('fechar'));
    expect(balao().textContent).toBe('');
  });

  it('o "fechar Esc" é só para quem vê', async () => {
    await montar();
    await userEvent.click(bot('Lead'));

    expect(screen.getByText('fechar').closest('[aria-hidden="true"]')).not.toBeNull();
    expect(within(balao()).getByText('Liga!').closest('[aria-hidden="true"]')).toBeNull();
  });

  it('o bot sem fala não é botão', async () => {
    await montar({ lead: FALAS.lead, builder: FALAS.builder });

    expect(
      screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent),
    ).toEqual(['Bot Builder', 'Bot Lead', 'Fora']);
    expect(faixa().querySelectorAll('[data-bot]')).toHaveLength(4);
  });
});

describe('o laço (R-38)', () => {
  it('roda com a faixa na tela e para quando ela sai', async () => {
    await montar();
    expect(faixa().dataset.laco).toBe('rodando');

    daTela()?.avisar(false);
    expect(faixa().dataset.laco).toBe('parado');

    daTela()?.avisar(true);
    expect(faixa().dataset.laco).toBe('rodando');
  });

  it('com vários avisos juntos, vale o último', async () => {
    await montar();

    daTela()?.avisar(true, false);
    expect(faixa().dataset.laco).toBe('parado');

    daTela()?.avisar(false, true);
    expect(faixa().dataset.laco).toBe('rodando');
  });

  it('para com a aba escondida e volta com ela', async () => {
    await montar();
    const escondida = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(faixa().dataset.laco).toBe('parado');

    escondida.mockReturnValue(false);
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(faixa().dataset.laco).toBe('rodando');
    escondida.mockRestore();
  });
});

describe('os olhos (R-38)', () => {
  const olhar = (nome: string) =>
    faixa().querySelector<SVGElement>(`[data-bot="${nome}"]`)?.style.getPropertyValue('--olhar-x');
  const mover = (x: number) =>
    act(() => document.dispatchEvent(new MouseEvent('pointermove', { clientX: x, bubbles: true })));
  const umQuadro = () => act(() => new Promise((pronto) => requestAnimationFrame(pronto)));

  it('seguem o ponteiro', async () => {
    await montar();

    mover(900);
    await umQuadro();
    expect(parseFloat(olhar('lead') ?? '')).toBeGreaterThan(0);

    mover(-900);
    await umQuadro();
    expect(parseFloat(olhar('lead') ?? '')).toBeLessThan(0);
  });

  it('seguem o toque e o foco do teclado', async () => {
    await montar();
    const fora = screen.getByRole('button', { name: 'Fora' });
    fora.getBoundingClientRect = () => new DOMRect(-900, 0, 10, 10);

    act(() =>
      document.dispatchEvent(new MouseEvent('pointerdown', { clientX: 900, bubbles: true })),
    );
    await umQuadro();
    expect(parseFloat(olhar('lead') ?? '')).toBeGreaterThan(0);

    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(fora);
    await umQuadro();
    expect(parseFloat(olhar('lead') ?? '')).toBeLessThan(0);
  });

  it('quem chega pelo Tab, com a faixa ainda fora da tela, já é visto quando ela entra', async () => {
    await montar();
    daTela()?.avisar(false);
    const fora = screen.getByRole('button', { name: 'Fora' });
    fora.getBoundingClientRect = () => new DOMRect(-900, 0, 10, 10);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(fora);

    daTela()?.avisar(true);
    await umQuadro();

    expect(parseFloat(olhar('lead') ?? '')).toBeLessThan(0);
  });

  it('a faixa que volta à tela não troca o ponteiro por um foco mais antigo', async () => {
    await montar();
    const fora = screen.getByRole('button', { name: 'Fora' });
    fora.getBoundingClientRect = () => new DOMRect(-900, 0, 10, 10);
    await userEvent.tab({ shift: true });
    mover(900);

    daTela()?.avisar(false);
    daTela()?.avisar(true);
    await umQuadro();

    expect(document.activeElement).toBe(fora);
    expect(parseFloat(olhar('lead') ?? '')).toBeGreaterThan(0);
  });

  it('continuam no ponteiro e no foco quando a página rola', async () => {
    await montar();
    const lead = faixa().querySelector('[data-bot="lead"]') as SVGElement;
    mover(100);
    await umQuadro();
    expect(parseFloat(olhar('lead') ?? '')).toBeGreaterThan(0);

    // A rolagem leva o bot para o outro lado do ponteiro, que está parado.
    lead.getBoundingClientRect = () => new DOMRect(900, 0, 10, 10);
    act(() => document.dispatchEvent(new Event('scroll')));
    await umQuadro();
    expect(parseFloat(olhar('lead') ?? '')).toBeLessThan(0);

    const fora = screen.getByRole('button', { name: 'Fora' });
    fora.getBoundingClientRect = () => new DOMRect(-900, 0, 10, 10);
    await userEvent.tab({ shift: true });
    fora.getBoundingClientRect = () => new DOMRect(1900, 0, 10, 10);
    act(() => document.dispatchEvent(new Event('scroll')));
    await umQuadro();
    expect(parseFloat(olhar('lead') ?? '')).toBeGreaterThan(0);
  });

  it('quem fala continua olhando para a pessoa, e os outros voltam a ela quando ele se cala', async () => {
    await montar();
    const lead = faixa().querySelector('[data-bot="lead"]') as SVGElement;
    lead.getBoundingClientRect = () => new DOMRect(900, 0, 10, 10);
    mover(-900);

    await userEvent.click(bot('Lead'));
    mover(-900);
    await umQuadro();
    expect(parseFloat(olhar('lead') ?? '')).toBeLessThan(0);
    expect(parseFloat(olhar('builder') ?? '')).toBeGreaterThan(0);

    await userEvent.keyboard('{Escape}');
    await umQuadro();
    expect(parseFloat(olhar('builder') ?? '')).toBeLessThan(0);
  });

  it('com um bot falando, os outros olham para ele', async () => {
    await montar();
    const lead = faixa().querySelector('[data-bot="lead"]') as SVGElement;
    lead.getBoundingClientRect = () => new DOMRect(900, 0, 10, 10);
    mover(-900);

    await userEvent.click(bot('Lead'));
    await umQuadro();

    expect(parseFloat(olhar('builder') ?? '')).toBeGreaterThan(0);
  });

  it.each([
    ['com a faixa fora da tela', () => daTela()?.avisar(false)],
    [
      'com menos movimento, mesmo ligado depois',
      () => {
        menosMovimento.matches = true;
        act(() => menosMovimento.dispatchEvent(new Event('change')));
      },
    ],
  ])('%s, não há trabalho nenhum', async (_caso, parar) => {
    await montar();
    await umQuadro();
    parar();
    const quadros = vi.spyOn(globalThis, 'requestAnimationFrame');

    mover(900);
    act(() => document.dispatchEvent(new Event('scroll')));

    expect(quadros).not.toHaveBeenCalled();
    quadros.mockRestore();
  });

  it('vários avisos do ponteiro no mesmo quadro contam como um', async () => {
    await montar();
    await umQuadro();
    const quadros = vi.spyOn(globalThis, 'requestAnimationFrame');

    mover(100);
    mover(200);
    mover(300);

    expect(quadros).toHaveBeenCalledTimes(1);
    quadros.mockRestore();
  });
});

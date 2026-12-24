// @vitest-environment jsdom
// A caixa das habilidades (R-11), montada como o carregador a monta: o botão, as categorias, o bot e
// as peças que caem. O jsdom não desenha: a posição e o tamanho das peças vêm dos dublês, e a tela de
// verdade é conferida em tests/tela/habilidades.spec.ts.
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carregarConteudo } from '../../conteudo/ler';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { Habilidades } from './Habilidades';
import { montar } from './Habilidades.ilha';

let porNaTela: (naTela: boolean) => void;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const vigias: ((entradas: { isIntersecting: boolean }[]) => void)[] = [];
  porNaTela = (isIntersecting) =>
    act(() => {
      for (const avisar of vigias) avisar([{ isIntersecting }]);
    });
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(avisar: (entradas: { isIntersecting: boolean }[]) => void) {
        vigias.push(avisar);
      }
      observe() {}
      disconnect() {}
    },
  );
  Element.prototype.animate = vi.fn<Element['animate']>();
  Element.prototype.scrollTo = vi.fn();
  // Uma peça de 80 × 30 a 100 px do alto, numa seção de 360 × 600.
  const medidas = { offsetWidth: 80, offsetHeight: 30, offsetLeft: 100, offsetTop: 100 };
  for (const [nome, valor] of Object.entries(medidas))
    vi.spyOn(HTMLElement.prototype, nome as keyof typeof medidas, 'get').mockReturnValue(valor);
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(360);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function abrir() {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  porNaPagina(<Habilidades idioma="pt" conteudo={conteudo.valor} />);
  const lugar = document.querySelector<HTMLElement>('[data-ilha="habilidades"]');
  if (!lugar) throw new Error('a seção não tem o lugar da ilha');
  act(() => montar(lugar));
  return userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
}

const botao = (nome: string) => screen.getByRole('button', { name: nome });
const categorias = () => within(screen.getByRole('group', { name: 'Categorias' }));
const ligadas = () =>
  categorias()
    .getAllByRole('button', { pressed: true })
    .map(({ textContent }) => textContent);
const itens = () => screen.getAllByRole('listitem').map(({ textContent }) => textContent);
const item = (nome: string) => screen.getByText(nome, { selector: 'li' });
const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const destaque = () => document.querySelector('.habilidades-destaque')?.textContent;

/** Quanto a peça desceu do lugar dela, em px; undefined com ela no lugar. */
function descida(nome: string): number | undefined {
  const achado = /translate\([^,]+, (-?[\d.]+)px\)/.exec(item(nome).style.transform);
  return achado ? Number(achado[1]) : undefined;
}

describe('ao abrir', () => {
  it('a ilha acrescenta o botão, as categorias na ordem do conteúdo e o bot, sem mexer na lista', async () => {
    await abrir();

    expect(botao('Bagunçar')).toBeDefined();
    expect(
      categorias()
        .getAllByRole('button')
        .map(({ textContent }) => textContent),
    ).toEqual(screen.getAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent));
    expect(categorias().queryAllByRole('button', { pressed: true })).toEqual([]);
    expect(document.querySelectorAll('[data-bot]')).toHaveLength(1);
    expect(itens()).toHaveLength(27);
    expect(descida('Java')).toBeUndefined();
  });
});

describe('bagunçar e montar', () => {
  it('o botão solta as peças, que caem até o chão, e vira "Montar tudo"', async () => {
    const usuario = await abrir();
    porNaTela(true);

    await usuario.click(botao('Bagunçar'));
    passar(5000);

    expect(botao('Montar tudo')).toBeDefined();
    expect(descida('Java')).toBeGreaterThan(200);
    expect(descida('Scrum')).toBeGreaterThan(200);
  });

  it('o mesmo botão devolve cada peça ao lugar dela', async () => {
    const usuario = await abrir();
    porNaTela(true);
    await usuario.click(botao('Bagunçar'));
    passar(3000);

    await usuario.click(botao('Montar tudo'));
    passar(3000);

    expect(botao('Bagunçar')).toBeDefined();
    expect(descida('Java')).toBeUndefined();
  });

  it('a ordem para o leitor de tela é a mesma com tudo no chão', async () => {
    const usuario = await abrir();
    porNaTela(true);
    const [ordem, nomes] = [itens(), screen.getAllByRole('heading', { level: 3 }).length];

    await usuario.click(botao('Bagunçar'));
    passar(3000);

    expect(itens()).toEqual(ordem);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(nomes);
  });

  it('fora da tela a queda para, e continua quando a seção volta', async () => {
    const usuario = await abrir();
    porNaTela(true);
    await usuario.click(botao('Bagunçar'));
    passar(100);

    porNaTela(false);
    const parada = descida('Java');
    passar(2000);
    expect(descida('Java')).toBe(parada);

    porNaTela(true);
    passar(3000);
    expect(descida('Java')).toBeGreaterThan(200);
  });
});

describe('quando a largura da janela muda', () => {
  const mudarALargura = () =>
    act(() => {
      vi.stubGlobal('innerWidth', innerWidth - 100);
      dispatchEvent(new Event('resize'));
    });

  // O deslocamento é contado do lugar da peça na caixa montada, e esse lugar mudou com a largura.
  it('fora da tela, as peças voltam ao lugar, e caem de novo quando a seção aparece', async () => {
    const usuario = await abrir();
    porNaTela(true);
    await usuario.click(botao('Bagunçar'));
    passar(4000);

    porNaTela(false);
    mudarALargura();
    expect(descida('Java')).toBeUndefined();

    porNaTela(true);
    passar(4000);
    expect(descida('Java')).toBeGreaterThan(200);
  });

  it('na tela, as peças caem outra vez a partir do lugar de cada uma', async () => {
    const usuario = await abrir();
    porNaTela(true);
    await usuario.click(botao('Bagunçar'));
    passar(4000);

    mudarALargura();
    passar(50);

    expect(descida('Java')).toBeLessThan(50);
  });
});

describe('escolher uma categoria', () => {
  it('liga o botão dela, põe o nome em destaque e solta só as peças das outras', async () => {
    const usuario = await abrir();
    porNaTela(true);

    await usuario.click(botao('Frameworks'));
    passar(4000);

    expect(ligadas()).toEqual(['Frameworks']);
    expect(destaque()).toBe('Frameworks');
    expect(botao('Montar tudo')).toBeDefined();
    expect(descida('Java')).toBeGreaterThan(200);
    expect(descida('React')).toBeLessThan(100);
  });

  it('escolher outra troca o destaque', async () => {
    const usuario = await abrir();
    porNaTela(true);
    await usuario.click(botao('Frameworks'));
    passar(2000);

    await usuario.click(botao('Linguagens'));
    passar(4000);

    expect(ligadas()).toEqual(['Linguagens']);
    expect(destaque()).toBe('Linguagens');
    expect(descida('React')).toBeGreaterThan(200);
    expect(descida('Java')).toBeLessThan(100);
  });

  it('escolher a mesma de novo monta tudo', async () => {
    const usuario = await abrir();
    porNaTela(true);
    await usuario.click(botao('Frameworks'));
    passar(2000);

    await usuario.click(botao('Frameworks'));
    passar(3000);

    expect(categorias().queryAllByRole('button', { pressed: true })).toEqual([]);
    expect(destaque()).toBeUndefined();
    expect(botao('Bagunçar')).toBeDefined();
    expect(descida('Java')).toBeUndefined();
  });

  it('funciona só com o teclado: Tab, Enter e Espaço', async () => {
    const usuario = await abrir();
    porNaTela(true);

    await usuario.tab();
    await usuario.keyboard('{Enter}');
    expect(document.activeElement?.textContent).toBe('Montar tudo');

    await usuario.tab();
    await usuario.keyboard(' ');
    expect(ligadas()).toEqual(['Linguagens']);
  });
});

describe('o bot', () => {
  const corDoBot = () =>
    /bot-cor-(\w+)/.exec(document.querySelector('[data-bot]')?.getAttribute('class') ?? '')?.[1];

  it('passeia de categoria em categoria enquanto ninguém mexe, sem mudar os itens', async () => {
    await abrir();
    porNaTela(true);
    expect(corDoBot()).toBe('builder');

    passar(1700);
    expect(corDoBot()).toBe('designer');
    passar(1700);
    expect(corDoBot()).toBe('revisao');

    expect(categorias().queryAllByRole('button', { pressed: true })).toEqual([]);
    expect(descida('Java')).toBeUndefined();
  });

  it('no fim da faixa, volta pelo mesmo caminho', async () => {
    await abrir();
    porNaTela(true);

    for (let i = 0; i < 7; i++) passar(1700);
    expect(corDoBot()).toBe('idiomas');
    passar(1700);
    expect(corDoBot()).toBe('lead');
  });

  it('vai para a categoria escolhida, na cor dela, e fica ali', async () => {
    const usuario = await abrir();
    porNaTela(true);

    await usuario.click(botao('IA Aplicada'));
    expect(corDoBot()).toBe('lead');

    passar(6000);
    expect(corDoBot()).toBe('lead');
  });

  it('não passeia com o foco do teclado numa categoria, nem fora da tela', async () => {
    const usuario = await abrir();
    passar(4000);
    expect(corDoBot()).toBe('builder');

    porNaTela(true);
    await usuario.tab();
    await usuario.tab();
    passar(4000);
    expect(corDoBot()).toBe('builder');
  });
});

describe('o passeio e quem está mexendo', () => {
  it('com o foco numa categoria, o mouse que sai da faixa não faz o bot andar', async () => {
    const usuario = await abrir();
    porNaTela(true);
    await usuario.tab();
    await usuario.tab();

    await usuario.hover(botao('Frameworks'));
    await usuario.unhover(botao('Frameworks'));
    passar(4000);

    expect(document.querySelector('[data-bot]')?.getAttribute('class')).toContain(
      'bot-cor-builder',
    );
  });
});

describe('arrastar uma peça', () => {
  it('com o mouse, a peça solta vai atrás do ponteiro e cai quando é largada', async () => {
    const usuario = await abrir();
    porNaTela(true);
    await usuario.click(botao('Bagunçar'));
    passar(4000);
    const noChao = descida('Java') ?? 0;

    fireEvent.pointerDown(item('Java'), {
      pointerType: 'mouse',
      button: 0,
      clientX: 140,
      clientY: 580,
    });
    fireEvent.pointerMove(window, { clientX: 140, clientY: 150 });
    passar(1000);
    expect(descida('Java')).toBeLessThan(noChao - 100);

    fireEvent.pointerUp(window);
    passar(4000);
    expect(descida('Java')).toBeGreaterThan(200);
  });

  it('com tudo montado, a peça não sai do lugar', async () => {
    await abrir();
    porNaTela(true);

    fireEvent.pointerDown(item('Java'), {
      pointerType: 'mouse',
      button: 0,
      clientX: 140,
      clientY: 110,
    });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 400 });
    passar(1000);

    expect(descida('Java')).toBeUndefined();
  });
});

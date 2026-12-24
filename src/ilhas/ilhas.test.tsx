// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LugarDoMenu } from '../paginas/LugarDoMenu';
import { porNaPagina } from './apoio-dos-testes';

// A página como o build a gera: o cabeçalho com o lugar do menu e, depois dele, um link.
function abrirAPagina(): void {
  const cabecalho = document.createElement('header');
  porNaPagina(
    <LugarDoMenu idioma="pt" secoes={['projetos', 'contato']} marca="Pessoa" />,
    cabecalho,
  );
  const depois = document.createElement('a');
  depois.href = '/en/';
  depois.textContent = 'EN';
  cabecalho.append(depois);
  document.body.append(cabecalho);
}

const botao = (nome: string) => screen.findByRole('button', { name: nome });
const estado = () => screen.getByRole('navigation').dataset.estado;

// O jsdom não tem matchMedia. Este começa no celular e muda de largura quando o teste pede.
function simularALargura() {
  const tela = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', (consulta: string) => {
    expect(consulta).toBe('(width >= 1000px)');
    return tela;
  });
  return (larga: boolean) => {
    tela.matches = larga;
    act(() => tela.dispatchEvent(new Event('change')));
  };
}
let mudarALargura: (larga: boolean) => void;

// Nem document.fonts. As letras ficam prontas quando o teste pede.
function simularAsLetras() {
  let aprontar = () => {};
  const ready = new Promise<void>((pronto) => (aprontar = pronto));
  Object.defineProperty(document, 'fonts', { configurable: true, value: { ready } });
  return async () => {
    aprontar();
    await ready;
  };
}
let aprontarAsLetras: () => Promise<void>;

// Cada teste importa a ilha de novo na mesma janela: os ouvintes do anterior saem com ele.
const ouvir = vi.spyOn(window, 'addEventListener');

beforeEach(() => {
  vi.resetModules();
  mudarALargura = simularALargura();
  aprontarAsLetras = simularAsLetras();
  // O jsdom não rola nem tem medidas: o foco no cabeçalho pede a rolagem (ilhas.tsx).
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  for (const [tipo, ouvinte, opcoes] of ouvir.mock.calls)
    window.removeEventListener(tipo, ouvinte, opcoes);
  ouvir.mockClear();
  delete document.documentElement.dataset.carregada;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('não faz nada numa página sem ilha', async () => {
  await import('./ilhas');
  expect(document.body.childNodes).toHaveLength(0);
});

it('a página só é marcada como carregada depois da carga e das letras do site', async () => {
  await import('./ilhas');
  await aprontarAsLetras();
  expect(document.documentElement.dataset.carregada).toBeUndefined();

  window.dispatchEvent(new Event('load'));

  await waitFor(() => expect(document.documentElement.dataset.carregada).toBe(''));
});

// O jsdom não rola: aqui se vê quando a ilha pede a rolagem. A seção no lugar, no navegador, está
// em tests/tela/idiomas.spec.ts.
describe('a seção da âncora quando as letras do site ficam prontas (#168)', () => {
  const rolar = vi.fn();
  const abrir = async (type: string) => {
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type } as never]);
    await import('./ilhas');
    window.dispatchEvent(new Event('load'));
  };
  const terminar = async () => {
    await aprontarAsLetras();
    await waitFor(() => expect(document.documentElement.dataset.carregada).toBe(''));
  };

  beforeEach(() => {
    const secao = document.createElement('h2');
    secao.id = 'contato';
    secao.scrollIntoView = rolar;
    document.body.append(secao);
    // Só depois da seção: o jsdom não marca como alvo quem chega mais tarde.
    location.hash = '#contato';
  });

  afterEach(() => {
    vi.mocked(performance.getEntriesByType).mockRestore();
    rolar.mockReset();
    location.hash = '';
  });

  it('volta à seção uma vez, só com as letras prontas e antes de a rolagem ficar suave', async () => {
    const suaveAoRolar: unknown[] = [];
    rolar.mockImplementation(() => suaveAoRolar.push(document.documentElement.dataset.carregada));
    await abrir('navigate');
    expect(rolar).not.toHaveBeenCalled();

    await terminar();

    expect(suaveAoRolar).toEqual([undefined]);
  });

  it.each(['wheel', 'touchmove', 'pointerdown', 'keydown'])(
    'não se mexe depois de um gesto da pessoa: %s',
    async (gesto) => {
      await abrir('navigate');
      window.dispatchEvent(new Event(gesto));

      await terminar();

      expect(rolar).not.toHaveBeenCalled();
    },
  );

  it('não se mexe depois de um gesto feito antes da carga', async () => {
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'navigate' } as never]);
    await import('./ilhas');
    window.dispatchEvent(new Event('wheel'));
    window.dispatchEvent(new Event('load'));

    await terminar();

    expect(rolar).not.toHaveBeenCalled();
  });

  it('não volta ao título do topo: nada acima dele muda de altura', async () => {
    const topo = document.createElement('h1');
    topo.id = 'topo';
    topo.scrollIntoView = rolar;
    document.body.prepend(topo);
    location.hash = '#topo';
    expect(document.querySelector(':target')).toBe(topo);
    await abrir('navigate');

    await terminar();

    expect(rolar).not.toHaveBeenCalled();
  });

  it.each(['reload', 'back_forward'])('não mexe na rolagem devolvida: %s', async (tipo) => {
    await abrir(tipo);

    await terminar();

    expect(rolar).not.toHaveBeenCalled();
  });
});

describe('ilha do menu', () => {
  it('os links já estão na página, e o botão aparece quando a ilha monta', async () => {
    const erros = vi.spyOn(console, 'error');
    abrirAPagina();
    expect(screen.queryByRole('button')).toBeNull();
    expect(estado()).toBeUndefined();

    await import('./ilhas');

    expect((await botao('Menu')).getAttribute('aria-expanded')).toBe('false');
    expect(estado()).toBe('fechado');
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Projetos',
      'Contato',
      'EN',
    ]);
    // Um HTML diferente do da ilha faria o React avisar e montar tudo de novo.
    expect(erros).not.toHaveBeenCalled();
    erros.mockRestore();
  });

  it('o botão abre e fecha a lista que ele controla', async () => {
    abrirAPagina();
    await import('./ilhas');
    const menu = await botao('Menu');
    expect(document.getElementById(menu.getAttribute('aria-controls') ?? '')?.tagName).toBe('UL');

    await userEvent.click(menu);
    expect((await botao('Fechar')).getAttribute('aria-expanded')).toBe('true');
    expect(estado()).toBe('aberto');

    await userEvent.click(await botao('Fechar'));
    expect((await botao('Menu')).getAttribute('aria-expanded')).toBe('false');
    expect(estado()).toBe('fechado');
  });

  it('Esc fecha e devolve o foco ao botão, de onde quer que o foco esteja', async () => {
    abrirAPagina();
    await import('./ilhas');
    await userEvent.click(await botao('Menu'));
    screen.getByRole('link', { name: 'Contato' }).focus();

    await userEvent.keyboard('{Escape}');

    expect(estado()).toBe('fechado');
    expect(document.activeElement).toBe(await botao('Menu'));
  });

  it('com o menu fechado, Esc não mexe no foco; aberto, outra tecla não fecha', async () => {
    abrirAPagina();
    await import('./ilhas');
    const menu = await botao('Menu');
    const depois = screen.getByRole('link', { name: 'EN' });
    depois.focus();

    await userEvent.keyboard('{Escape}');
    expect(document.activeElement).toBe(depois);

    await userEvent.click(menu);
    await userEvent.keyboard('a');
    expect(estado()).toBe('aberto');

    // Fechado de novo, o menu para de ouvir o teclado.
    await userEvent.click(await botao('Fechar'));
    depois.focus();
    await userEvent.keyboard('{Escape}');
    expect(document.activeElement).toBe(depois);
  });

  it('escolher uma seção fecha a lista', async () => {
    abrirAPagina();
    await import('./ilhas');
    await userEvent.click(await botao('Menu'));

    await userEvent.click(screen.getByRole('link', { name: 'Projetos' }));

    expect(estado()).toBe('fechado');
  });

  // Aberta, a lista cobre o começo da página: o foco que seguisse em frente podia ficar escondido
  // atrás dela (2.4.11).
  it('fecha quando o foco sai do menu, e não quando anda dentro dele', async () => {
    abrirAPagina();
    await import('./ilhas');
    await userEvent.click(await botao('Menu'));

    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('Contato');
    expect(estado()).toBe('aberto');

    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('EN');
    expect(estado()).toBe('fechado');
  });

  it('um toque ou clique fora do menu fecha; dentro, não', async () => {
    abrirAPagina();
    await import('./ilhas');
    await userEvent.click(await botao('Menu'));

    fireEvent.pointerDown(screen.getByRole('list'));
    expect(estado()).toBe('aberto');

    fireEvent.pointerDown(document.body);
    expect(estado()).toBe('fechado');
  });

  it('não fecha quando o foco some sem destino, como quando a janela sai da frente', async () => {
    abrirAPagina();
    await import('./ilhas');
    await userEvent.click(await botao('Menu'));

    fireEvent.blur(screen.getByRole('link', { name: 'Projetos' }), { relatedTarget: null });

    expect(estado()).toBe('aberto');
  });

  // Com Shift+Tab, o foco sai pelo começo do documento e volta pelo fim dele.
  it('fecha quando o foco volta à página fora do menu, depois de sumir', async () => {
    abrirAPagina();
    await import('./ilhas');
    const menu = await botao('Menu');
    await userEvent.click(menu);
    act(() => menu.blur());
    expect(estado()).toBe('aberto');

    act(() => screen.getByRole('link', { name: 'EN' }).focus());

    expect(estado()).toBe('fechado');
  });

  it('fecha quando a tela muda de largura, para não reabrir por cima da página', async () => {
    abrirAPagina();
    await import('./ilhas');
    await userEvent.click(await botao('Menu'));

    mudarALargura(true);

    expect(estado()).toBe('fechado');
  });

  it('quando a lista some com o foco num link, o foco vai para o botão', async () => {
    abrirAPagina();
    const link = screen.getByRole('link', { name: 'Projetos' });
    link.focus();

    await import('./ilhas');
    const menu = await botao('Menu');
    expect(document.activeElement).toBe(menu);

    // De 1000 px para cima a lista não some, e o foco fica onde está.
    mudarALargura(true);
    act(() => link.focus());
    mudarALargura(true);
    expect(document.activeElement).toBe(link);

    mudarALargura(false);
    expect(document.activeElement).toBe(menu);
  });

  it('quando a tela alarga com o foco no botão, que some, o foco vai para o primeiro link', async () => {
    abrirAPagina();
    await import('./ilhas');
    const menu = await botao('Menu');
    menu.focus();

    mudarALargura(true);

    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Projetos' }));
  });

  // No desktop, o contato sai da lista: fica no botão ao lado do idioma.
  it('quando a tela alarga com o foco no contato, que some, o foco vai para o primeiro link', async () => {
    abrirAPagina();
    await import('./ilhas');
    await userEvent.click(await botao('Menu'));
    act(() => screen.getByRole('link', { name: 'Contato' }).focus());

    mudarALargura(true);

    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Projetos' }));
  });

  // O Chromium tira o foco do link escondido antes de avisar que a tela mudou: quando o aviso
  // chega, o foco já está no corpo da página. O jsdom não desenha nada, e todo elemento fica
  // sem caixa, como um escondido.
  it('o link que some e perde o foco sem destino devolve o foco ao botão', async () => {
    abrirAPagina();
    await import('./ilhas');
    const menu = await botao('Menu');
    const link = screen.getByRole('link', { name: 'Contato' });
    act(() => link.focus());

    act(() => link.blur());
    expect(document.activeElement).toBe(document.body);
    await act(() => new Promise((pronto) => setTimeout(pronto, 0)));

    expect(document.activeElement).toBe(menu);
  });

  it('o link à vista que perde o foco sem destino não mexe em nada', async () => {
    abrirAPagina();
    await import('./ilhas');
    await botao('Menu');
    const link = screen.getByRole('link', { name: 'Contato' });
    vi.spyOn(link, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 10, 10),
    ] as unknown as DOMRectList);
    act(() => link.focus());

    act(() => link.blur());
    await act(() => new Promise((pronto) => setTimeout(pronto, 0)));

    expect(document.activeElement).toBe(document.body);
  });

  it('o foco que já foi para outro lugar não volta ao menu', async () => {
    abrirAPagina();
    await import('./ilhas');
    await botao('Menu');
    const link = screen.getByRole('link', { name: 'Contato' });
    const depois = screen.getByRole('link', { name: 'EN' });
    act(() => link.focus());

    act(() => link.blur());
    act(() => depois.focus());
    await act(() => new Promise((pronto) => setTimeout(pronto, 0)));

    expect(document.activeElement).toBe(depois);
  });

  it('sem o foco na lista, montar a ilha não o tira de onde está', async () => {
    abrirAPagina();
    const depois = screen.getByRole('link', { name: 'EN' });
    depois.focus();

    await import('./ilhas');
    await botao('Menu');

    expect(document.activeElement).toBe(depois);
  });
});

describe('o link que faz as vezes do botão enquanto a ilha não monta', () => {
  const link = () => screen.getByRole('link', { name: 'Menu' });
  afterEach(() => history.replaceState(null, '', '/'));

  it('leva à lista, sai quando o botão entra, e passa o foco para ele', async () => {
    abrirAPagina();
    expect(document.querySelector(link().getAttribute('href') ?? '')?.tagName).toBe('UL');
    link().focus();

    await act(() => import('./ilhas'));

    expect(await botao('Menu')).toBe(document.activeElement);
    expect(screen.queryByRole('link', { name: 'Menu' })).toBeNull();
  });

  it('a lista que ele abriu continua aberta, com o foco onde estava, e o botão a fecha', async () => {
    abrirAPagina();
    history.replaceState(null, '', '#menu-lista');
    const projetos = screen.getByRole('link', { name: 'Projetos' });
    projetos.focus();

    await act(() => import('./ilhas'));

    expect(estado()).toBe('aberto');
    expect(document.activeElement).toBe(projetos);
    await userEvent.click(await botao('Fechar'));
    expect(estado()).toBe('fechado');
  });
});

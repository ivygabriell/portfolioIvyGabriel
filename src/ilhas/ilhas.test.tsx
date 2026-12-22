// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { LugarDoMenu } from '../paginas/LugarDoMenu';

// O HTML do build é lido em outro documento (lerHtml): cada elemento é refeito neste, sem
// nada do React, como o navegador faz com o arquivo.
function copiar(original: Node): Node {
  if (original.nodeType === 3 /* Node.TEXT_NODE */)
    return document.createTextNode(original.textContent ?? '');
  const elemento = original as Element;
  const copia = document.createElement(elemento.localName);
  for (const { name, value } of elemento.attributes) copia.setAttribute(name, value);
  copia.append(...[...elemento.childNodes].map(copiar));
  return copia;
}

// A página como o build a gera: o cabeçalho com o lugar do menu e, depois dele, um link.
function abrirAPagina(): void {
  const html = renderToString(<LugarDoMenu idioma="pt" secoes={['projetos', 'contato']} />);
  const cabecalho = document.createElement('header');
  const depois = document.createElement('a');
  depois.href = '/en/';
  depois.textContent = 'EN';
  cabecalho.append(...[...lerHtml(html).body.childNodes].map(copiar), depois);
  document.body.append(cabecalho);
}

const botao = (nome: string) => screen.findByRole('button', { name: nome });
const estado = () => screen.getByRole('navigation').dataset.estado;

// O jsdom não tem matchMedia. Este começa no celular e muda de largura quando o teste pede.
function simularALargura() {
  const tela = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', (consulta: string) => {
    expect(consulta).toBe('(width >= 1024px)');
    return tela;
  });
  return (larga: boolean) => {
    tela.matches = larga;
    act(() => tela.dispatchEvent(new Event('change')));
  };
}
let mudarALargura: (larga: boolean) => void;

beforeEach(() => {
  vi.resetModules();
  mudarALargura = simularALargura();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('não faz nada numa página sem ilha', async () => {
  await import('./ilhas');
  expect(document.body.childNodes).toHaveLength(0);
});

it('a página só é marcada como carregada depois da carga', async () => {
  await import('./ilhas');
  expect(document.documentElement.dataset.carregada).toBeUndefined();

  window.dispatchEvent(new Event('load'));

  expect(document.documentElement.dataset.carregada).toBe('');
  delete document.documentElement.dataset.carregada;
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

  // Aberta, a lista cobre a página: o foco que seguisse em frente ficaria escondido (2.4.11).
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

  it('não fecha quando o foco some sem destino, como num toque fora de um link', async () => {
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
    const link = screen.getByRole('link', { name: 'Contato' });
    link.focus();

    await import('./ilhas');
    const menu = await botao('Menu');
    expect(document.activeElement).toBe(menu);

    // De 1024 px para cima a lista não some, e o foco fica onde está.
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

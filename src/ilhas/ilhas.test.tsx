// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import type { Curriculo } from '../conteudo/curriculo';
import { carregarConteudo } from '../conteudo/ler';
import { LugarDoMenu } from '../paginas/LugarDoMenu';
import { Contato } from '../secoes/contato/Contato';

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
function abrirAPagina(curriculo?: Curriculo): void {
  const html = renderToString(
    <LugarDoMenu idioma="pt" secoes={['projetos', 'contato']} curriculo={curriculo} />,
  );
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

// Nem ResizeObserver. Este avisa da mudança de altura quando o teste pede.
function simularAAltura() {
  let avisar = () => {};
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(aoMudar: () => void) {
        avisar = aoMudar;
      }
      observe = vi.fn();
    },
  );
  return () => avisar();
}
let mudarAAltura: () => void;

beforeEach(() => {
  vi.resetModules();
  mudarALargura = simularALargura();
  mudarAAltura = simularAAltura();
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

// O jsdom não mede nem rola: o teste diz onde a seção está. No navegador, o caso está em
// tests/tela/idiomas.spec.ts.
describe('a seção da âncora quando a página muda de altura (#168)', () => {
  const rolar = vi.fn();
  // A distância da seção até o alto da página. O lugar dela na tela é 96 px abaixo do alto.
  let distancia: number;
  const rolarAte = (y: number) => {
    vi.stubGlobal('scrollY', y);
    window.dispatchEvent(new Event('scroll'));
  };
  const abrir = async (type: string) => {
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type } as never]);
    await import('./ilhas');
  };

  beforeEach(() => {
    vi.stubGlobal('scrollY', 0);
    vi.stubGlobal('innerHeight', 300);
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000);
    vi.stubGlobal('getComputedStyle', () => ({
      scrollMarginTop: '32px',
      scrollPaddingTop: '64px',
    }));
    const secao = document.createElement('h2');
    secao.id = 'contato';
    secao.getBoundingClientRect = () => ({ top: distancia - scrollY }) as DOMRect;
    secao.scrollIntoView = rolar;
    document.body.append(secao);
    // Só depois da seção: o jsdom não marca como alvo quem chega mais tarde.
    location.hash = '#contato';
    distancia = 596;
  });

  afterEach(() => {
    rolar.mockReset();
    location.hash = '';
  });

  it('volta à seção a cada mudança de altura', async () => {
    await abrir('navigate');
    rolarAte(500);
    distancia = 415;
    mudarAAltura();
    rolarAte(319);
    distancia = 446;
    mudarAAltura();

    expect(rolar).toHaveBeenCalledTimes(2);
    expect(rolar).toHaveBeenCalledWith({ behavior: 'instant' });
  });

  it('volta mesmo quando a letra troca antes do aviso da rolagem', async () => {
    await abrir('navigate');
    distancia = 415;
    rolarAte(500);
    mudarAAltura();

    expect(rolar).toHaveBeenCalledOnce();
  });

  // Rolar de novo levaria ao título quem ampliou a tela com os dedos: ampliar não muda o scrollY.
  it('não se mexe se a seção continua no lugar', async () => {
    await abrir('navigate');
    rolarAte(500);
    mudarAAltura();

    expect(rolar).not.toHaveBeenCalled();
  });

  it.each(['wheel', 'touchmove', 'pointerdown', 'keydown'])(
    'não se mexe depois de um gesto da pessoa: %s',
    async (gesto) => {
      await abrir('navigate');
      rolarAte(500);
      window.dispatchEvent(new Event(gesto));
      distancia = 415;
      mudarAAltura();

      expect(rolar).not.toHaveBeenCalled();
    },
  );

  it('não se mexe se a pessoa rolou pouco, sem gesto (barra de rolagem)', async () => {
    await abrir('navigate');
    rolarAte(500);
    rolarAte(540);
    distancia = 415;
    mudarAAltura();

    expect(rolar).not.toHaveBeenCalled();
  });

  it('âncora no alto da página: não puxa de volta quem rolou sem gesto', async () => {
    distancia = 20;
    await abrir('navigate');
    mudarAAltura();
    rolarAte(300);
    mudarAAltura();

    expect(rolar).not.toHaveBeenCalled();
  });

  it('âncora perto do fim, onde a página para antes: não puxa quem rolou sem gesto', async () => {
    distancia = 4900;
    await abrir('navigate');
    rolarAte(4700);
    rolarAte(4600);
    mudarAAltura();

    expect(rolar).not.toHaveBeenCalled();
  });

  it('não se mexe se a pessoa rolou antes de o script começar', async () => {
    vi.stubGlobal('scrollY', 200);
    await abrir('navigate');
    distancia = 415;
    mudarAAltura();

    expect(rolar).not.toHaveBeenCalled();
  });

  it.each(['reload', 'back_forward'])('não mexe na rolagem devolvida: %s', async (tipo) => {
    await abrir(tipo);
    rolarAte(800);
    mudarAAltura();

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

  it('com o PDF, o currículo é o último item, e a ilha monta por cima do mesmo HTML', async () => {
    const erros = vi.spyOn(console, 'error');
    abrirAPagina({ endereco: '/curriculo/pt.pdf', arquivo: 'nome-legivel' });

    await import('./ilhas');
    await botao('Menu');

    const links = screen.getAllByRole('link').map((link) => link.textContent);
    expect(links).toEqual(['Projetos', 'Contato', 'Currículo (PDF)', 'EN']);
    const curriculo = screen.getByRole('link', { name: 'Currículo (PDF)' });
    expect(curriculo.getAttribute('href')).toBe('/curriculo/pt.pdf');
    expect(curriculo.getAttribute('download')).toBe('nome-legivel');
    expect(erros).not.toHaveBeenCalled();
    erros.mockRestore();
  });

  it('baixar o currículo fecha o menu e devolve o foco ao botão', async () => {
    abrirAPagina({ endereco: '#arquivo', arquivo: 'nome-legivel' });
    await import('./ilhas');
    await userEvent.click(await botao('Menu'));

    await userEvent.click(screen.getByRole('link', { name: 'Currículo (PDF)' }));

    expect(estado()).toBe('fechado');
    expect(document.activeElement).toBe(await botao('Menu'));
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

  it('quando a tela alarga com o foco no currículo, que some, o foco vai para o primeiro link', async () => {
    abrirAPagina({ endereco: '/curriculo/pt.pdf', arquivo: 'nome-legivel' });
    await import('./ilhas');
    await userEvent.click(await botao('Menu'));
    act(() => screen.getByRole('link', { name: 'Currículo (PDF)' }).focus());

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

describe('ilha do copiar e-mail (R-06)', () => {
  const COPIADO = 'E-mail copiado.';
  const NAO_COPIADO = 'Não deu para copiar. Copie manualmente: o e-mail já está selecionado.';

  async function abrirOContato(): Promise<HTMLElement> {
    const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
    if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
    const html = renderToString(<Contato idioma="pt" conteudo={conteudo.valor} />);
    document.body.append(...[...lerHtml(html).body.childNodes].map(copiar));
    const lugar = document.querySelector<HTMLElement>('[data-ilha="copiar-email"]');
    if (!lugar) throw new Error('a seção não tem o lugar da ilha');
    return lugar;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    getSelection()?.removeAllRanges();
  });

  it('no HTML do build não há botão nem mensagem; com a ilha, o botão aparece, e a região vazia', async () => {
    const lugar = await abrirOContato();
    expect(lugar.childNodes).toHaveLength(0);
    // O e-mail não vai junto com os textos da ilha: ela o lê do link.
    expect(lugar.dataset.propriedades).not.toContain('@');

    await import('./ilhas');

    expect(await botao('Copiar e-mail')).toBeDefined();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('copia o e-mail que está no link da página e avisa', async () => {
    await abrirOContato();
    const link = document.querySelector('a[href^="mailto:"]');
    if (link) link.textContent = 'outro@exemplo.test';
    const usuario = userEvent.setup();
    await import('./ilhas');
    await botao('Copiar e-mail');
    const regiao = screen.getByRole('status');

    await usuario.click(await botao('Copiar e-mail'));

    // A mensagem entra na região que já estava na página: numa nova, o leitor de tela se calaria.
    expect(await screen.findByText(COPIADO)).toBe(regiao);
    // O clipboard do user-event guarda o texto de verdade, em memória.
    expect(await navigator.clipboard.readText()).toBe('outro@exemplo.test');
    expect(getSelection()?.toString()).toBe('');
  });

  it('sem permissão, seleciona o e-mail e diz como copiar', async () => {
    await abrirOContato();
    const usuario = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new DOMException('negado', 'NotAllowedError'),
    );
    await import('./ilhas');

    await usuario.click(await botao('Copiar e-mail'));

    expect(await screen.findByText(NAO_COPIADO)).toBe(screen.getByRole('status'));
    expect(getSelection()?.toString()).toBe('contato@exemplo.test');
  });

  it('num navegador sem clipboard, a alternativa é a mesma', async () => {
    await abrirOContato();
    const usuario = userEvent.setup();
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard);
    await import('./ilhas');

    await usuario.click(await botao('Copiar e-mail'));

    expect(await screen.findByText(NAO_COPIADO)).toBeDefined();
    expect(getSelection()?.toString()).toBe('contato@exemplo.test');
  });

  // Sem isso, o leitor de tela não anunciaria de novo: a região não teria mudado.
  it('na segunda vez, a mensagem antiga sai antes de a nova entrar', async () => {
    await abrirOContato();
    const usuario = userEvent.setup();
    await import('./ilhas');
    await usuario.click(await botao('Copiar e-mail'));
    await screen.findByText(COPIADO);
    let terminar = () => {};
    vi.spyOn(navigator.clipboard, 'writeText').mockReturnValue(
      new Promise((pronto) => (terminar = pronto)),
    );

    await usuario.click(await botao('Copiar e-mail'));
    expect(screen.getByRole('status').textContent).toBe('');

    terminar();
    expect(await screen.findByText(COPIADO)).toBeDefined();
  });

  it('sem clipboard, a segunda vez também esvazia a região antes de a mensagem voltar', async () => {
    await abrirOContato();
    const usuario = userEvent.setup();
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard);
    await import('./ilhas');
    await usuario.click(await botao('Copiar e-mail'));
    await screen.findByText(NAO_COPIADO);
    const textos: (string | null)[] = [];
    const regiao = screen.getByRole('status');
    const vigia = new MutationObserver(() => textos.push(regiao.textContent));
    vigia.observe(regiao, { childList: true, characterData: true, subtree: true });

    await usuario.click(await botao('Copiar e-mail'));

    await waitFor(() => expect(textos).toEqual(['', NAO_COPIADO]));
    vigia.disconnect();
  });

  it('a resposta atrasada de um clique antigo não troca a mensagem do novo', async () => {
    await abrirOContato();
    const usuario = userEvent.setup();
    let recusarOPrimeiro: (motivo: Error) => void = () => {};
    vi.spyOn(navigator.clipboard, 'writeText').mockReturnValueOnce(
      new Promise((_pronto, recusar) => (recusarOPrimeiro = recusar)),
    );
    await import('./ilhas');
    await usuario.click(await botao('Copiar e-mail'));
    await usuario.click(await botao('Copiar e-mail'));
    await screen.findByText(COPIADO);

    recusarOPrimeiro(new DOMException('negado', 'NotAllowedError'));
    await new Promise((pronto) => setTimeout(pronto, 20));

    expect(screen.getByRole('status').textContent).toBe(COPIADO);
    expect(getSelection()?.toString()).toBe('');
  });
});

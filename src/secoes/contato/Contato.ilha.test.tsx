// @vitest-environment jsdom
// O rosto do contato, montado como o carregador o monta (src/ilhas/carregador.ts): o copiar, a opção
// ligada e o passeio. As cores e os olhos na tela são de tests/tela/contato.spec.ts.
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carregarConteudo } from '../../conteudo/ler';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { Contato } from './Contato';
import { montar } from './Contato.ilha';

const botao = (nome: string) => screen.findByRole('button', { name: nome });

// O jsdom não tem o IntersectionObserver nem o matchMedia: o teste diz se a seção está na tela, e se
// a pessoa pediu menos movimento.
let menosMovimento = false;
let porNaTela: (naTela: boolean) => void = () => {};

beforeEach(() => {
  menosMovimento = false;
  const vigias: ((entradas: { isIntersecting: boolean }[]) => void)[] = [];
  porNaTela = (naTela) =>
    act(() => {
      for (const avisar of vigias) avisar([{ isIntersecting: naTela }]);
    });
  vi.stubGlobal('matchMedia', () => ({
    matches: menosMovimento,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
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
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  getSelection()?.removeAllRanges();
});

const CURRICULO = { endereco: '/curriculo/pt.pdf', arquivo: 'nome-legivel' };

async function abrirOContato(): Promise<HTMLElement> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  porNaPagina(<Contato idioma="pt" conteudo={conteudo.valor} curriculo={CURRICULO} />);
  const lugar = document.querySelector<HTMLElement>('[data-ilha="contato"]');
  if (!lugar) throw new Error('a seção não tem o lugar da ilha');
  return lugar;
}

describe('ilha do copiar e-mail (R-06)', () => {
  const COPIADO = 'E-mail copiado.';
  const NAO_COPIADO = 'Não deu para copiar. Copie manualmente: o e-mail já está selecionado.';

  it('no HTML do build não há botão nem mensagem; com a ilha, o botão aparece, e a região vazia', async () => {
    const lugar = await abrirOContato();
    expect(lugar.querySelector('button, [role="status"]')).toBeNull();
    // O e-mail não vai junto com os textos da ilha: ela o lê do link.
    expect(lugar.dataset.propriedades).not.toContain('@');

    montar(lugar);

    expect(await botao('Copiar e-mail')).toBeDefined();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('copia o e-mail que está no link da página e avisa', async () => {
    const lugar = await abrirOContato();
    const link = document.querySelector('a[href^="mailto:"]');
    if (link) link.textContent = 'outro@exemplo.test';
    const usuario = userEvent.setup();
    montar(lugar);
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
    const lugar = await abrirOContato();
    const usuario = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new DOMException('negado', 'NotAllowedError'),
    );
    montar(lugar);

    await usuario.click(await botao('Copiar e-mail'));

    expect(await screen.findByText(NAO_COPIADO)).toBe(screen.getByRole('status'));
    expect(getSelection()?.toString()).toBe('contato@exemplo.test');
  });

  it('num navegador sem clipboard, a alternativa é a mesma', async () => {
    const lugar = await abrirOContato();
    const usuario = userEvent.setup();
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard);
    montar(lugar);

    await usuario.click(await botao('Copiar e-mail'));

    expect(await screen.findByText(NAO_COPIADO)).toBeDefined();
    expect(getSelection()?.toString()).toBe('contato@exemplo.test');
  });

  // Sem isso, o leitor de tela não anunciaria de novo: a região não teria mudado.
  it('na segunda vez, a mensagem antiga sai antes de a nova entrar', async () => {
    const lugar = await abrirOContato();
    const usuario = userEvent.setup();
    montar(lugar);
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
    const lugar = await abrirOContato();
    const usuario = userEvent.setup();
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard);
    montar(lugar);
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
    const lugar = await abrirOContato();
    const usuario = userEvent.setup();
    let recusarOPrimeiro: (motivo: Error) => void = () => {};
    vi.spyOn(navigator.clipboard, 'writeText').mockReturnValueOnce(
      new Promise((_pronto, recusar) => (recusarOPrimeiro = recusar)),
    );
    montar(lugar);
    await usuario.click(await botao('Copiar e-mail'));
    await usuario.click(await botao('Copiar e-mail'));
    await screen.findByText(COPIADO);

    recusarOPrimeiro(new DOMException('negado', 'NotAllowedError'));
    await new Promise((pronto) => setTimeout(pronto, 20));

    expect(screen.getByRole('status').textContent).toBe(COPIADO);
    expect(getSelection()?.toString()).toBe('');
  });

  it('o aviso sai da tela sozinho', async () => {
    const lugar = await abrirOContato();
    const usuario = userEvent.setup();
    montar(lugar);
    await usuario.click(await botao('Copiar e-mail'));
    await screen.findByText(COPIADO);

    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(''), { timeout: 4000 });
  });
});

/** O texto da opção ligada: tem de haver uma só. */
function ligada(): string {
  const ligadas = [...document.querySelectorAll('[data-ligada="true"]')];
  expect(ligadas).toHaveLength(1);
  return ligadas[0]?.textContent ?? '';
}

describe('a opção ligada (R-06)', () => {
  async function montarOContato(): Promise<void> {
    montar(await abrirOContato());
    await botao('Copiar e-mail');
  }

  it('começa no copiar', async () => {
    await montarOContato();

    expect(ligada()).toBe('Copiar e-mail');
  });

  it('segue o ponteiro, e a última olhada fica ligada quando ele sai', async () => {
    await montarOContato();
    const usuario = userEvent.setup();

    await usuario.hover(screen.getByRole('link', { name: 'LinkedIn' }));
    expect(ligada()).toBe('LinkedIn');

    await usuario.unhover(screen.getByRole('link', { name: 'LinkedIn' }));
    expect(ligada()).toBe('LinkedIn');
  });

  it('segue o foco do teclado', async () => {
    await montarOContato();

    act(() => screen.getByRole('link', { name: 'GitHub' }).focus());

    expect(ligada()).toBe('GitHub');
  });

  it('quem já estava numa opção quando a ilha chega continua nela', async () => {
    const lugar = await abrirOContato();
    screen.getByRole('link', { name: /LinkedIn/ }).focus();

    montar(lugar);
    await botao('Copiar e-mail');

    expect(ligada()).toBe('LinkedIn');
  });

  it('com menos movimento, continua respondendo', async () => {
    menosMovimento = true;
    await montarOContato();

    act(() => screen.getByRole('link', { name: 'Currículo (PDF)' }).focus());

    expect(ligada()).toBe('Currículo (PDF)');
  });
});

describe('o passeio pelas opções', () => {
  const PASSO = 2600;
  const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  async function montarNaTela(): Promise<void> {
    const lugar = await abrirOContato();
    vi.useFakeTimers();
    act(() => montar(lugar));
    porNaTela(true);
  }

  it('passa pelas quatro, uma vez, e para no copiar', async () => {
    await montarNaTela();
    const vistas = [ligada()];
    passar(PASSO);
    vistas.push(ligada());
    passar(PASSO);
    vistas.push(ligada());
    passar(PASSO);
    vistas.push(ligada());
    passar(PASSO);
    vistas.push(ligada());

    expect(vistas).toEqual([
      'Copiar e-mail',
      'Currículo (PDF)',
      'LinkedIn',
      'GitHub',
      'Copiar e-mail',
    ]);
    passar(10 * PASSO);
    expect(ligada()).toBe('Copiar e-mail');
  });

  it('não começa fora da tela', async () => {
    await montarNaTela();
    porNaTela(false);

    passar(3 * PASSO);

    expect(ligada()).toBe('Copiar e-mail');
  });

  it('não começa com o pedido de menos movimento', async () => {
    menosMovimento = true;
    await montarNaTela();

    passar(3 * PASSO);

    expect(ligada()).toBe('Copiar e-mail');
  });

  it.each([
    ['ponteiro', () => fireEvent.pointerMove(screen.getByRole('heading', { name: 'Contato' }))],
    ['toque', () => fireEvent.pointerDown(screen.getByRole('heading', { name: 'Contato' }))],
    ['foco', () => screen.getByRole('heading', { name: 'Contato' }).focus()],
  ])('para de vez no primeiro %s na seção', async (_gesto, fazer) => {
    await montarNaTela();
    passar(PASSO);

    act(fazer);
    passar(10 * PASSO);

    expect(ligada()).toBe('Currículo (PDF)');
  });

  it('não começa se o foco já estava na seção', async () => {
    const lugar = await abrirOContato();
    screen.getByRole('heading', { name: 'Contato' }).focus();
    vi.useFakeTimers();
    act(() => montar(lugar));
    porNaTela(true);

    passar(3 * PASSO);

    expect(ligada()).toBe('Copiar e-mail');
  });

  it('o leitor de tela não ouve as trocas', async () => {
    await montarNaTela();

    passar(2 * PASSO);

    expect(screen.getByRole('status').textContent).toBe('');
  });
});

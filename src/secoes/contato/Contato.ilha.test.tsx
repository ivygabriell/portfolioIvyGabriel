// @vitest-environment jsdom
// O botão de copiar o e-mail, montado como o carregador o monta (src/ilhas/carregador.ts).
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { carregarConteudo } from '../../conteudo/ler';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { Contato } from './Contato';
import { montar } from './Contato.ilha';

const botao = (nome: string) => screen.findByRole('button', { name: nome });

describe('ilha do copiar e-mail (R-06)', () => {
  const COPIADO = 'E-mail copiado.';
  const NAO_COPIADO = 'Não deu para copiar. Copie manualmente: o e-mail já está selecionado.';

  async function abrirOContato(): Promise<HTMLElement> {
    const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
    if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
    porNaPagina(<Contato idioma="pt" conteudo={conteudo.valor} />);
    const lugar = document.querySelector<HTMLElement>('[data-ilha="contato"]');
    if (!lugar) throw new Error('a seção não tem o lugar da ilha');
    return lugar;
  }

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    getSelection()?.removeAllRanges();
  });

  it('no HTML do build não há botão nem mensagem; com a ilha, o botão aparece, e a região vazia', async () => {
    const lugar = await abrirOContato();
    expect(lugar.childNodes).toHaveLength(0);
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
});

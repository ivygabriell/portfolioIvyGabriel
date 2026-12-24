// @vitest-environment jsdom
// A queda e o conserto das letras, montados como o carregador os monta (src/ilhas/carregador.ts). O
// jsdom não desenha: as contas estão em conserto.test.ts, e o que se vê, em
// tests/tela/quem-constroi.spec.ts.
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carregarConteudo } from '../../conteudo/ler';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { fimDoConserto } from './conserto';
import { QuemConstroi } from './QuemConstroi';
import { montar } from './QuemConstroi.ilha';

// O que o navegador diria: se a obra e a seção estão na tela, e se a pessoa pediu menos movimento.
let vigias: { alvo?: Element; avisar: (naTela: boolean) => void }[];
const naTela = (visivel: boolean, quem = '*') =>
  act(() =>
    vigias.filter(({ alvo }) => alvo?.matches(quem)).forEach(({ avisar }) => avisar(visivel)),
  );
const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms));
/** Da entrada na tela até o último bot voltar ao posto, com folga. */
const ATE_O_FIM = 450 + 300 + fimDoConserto(3) + 200;

async function montarASecao({ menosMovimento = false } = {}): Promise<void> {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: menosMovimento }));
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  porNaPagina(<QuemConstroi idioma="pt" conteudo={conteudo.valor} />);
  const lugar = document.querySelector<HTMLElement>('[data-ilha="quem-constroi"]');
  if (!lugar) throw new Error('a seção não tem o lugar da ilha');
  await act(async () => montar(lugar));
}

/** As letras fora do lugar, na ordem do título. */
const caidas = () =>
  [...document.querySelectorAll<HTMLElement>('[data-letra]')]
    .filter((letra) => letra.style.transform !== '')
    .map((letra) => letra.dataset.letra)
    .join('');
const bot = (cor: string) => {
  const achado = document.querySelector<HTMLElement>(`[data-bot-da-obra="${cor}"]`);
  if (!achado) throw new Error(`sem o bot ${cor}`);
  return achado;
};
const botao = () => screen.getByRole('button', { name: 'Derrubar letras' });

beforeEach(() => {
  vigias = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private readonly vigia: (typeof vigias)[number];
      constructor(avisar: (entradas: { isIntersecting: boolean }[]) => void) {
        this.vigia = { avisar: (isIntersecting) => avisar([{ isIntersecting }]) };
        vigias.push(this.vigia);
      }
      observe(alvo: Element) {
        this.vigia.alvo = alvo;
      }
      disconnect() {
        vigias = vigias.filter((outro) => outro !== this.vigia);
      }
    },
  );
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
  // O jsdom não tem canvas: a beirada da letra não importa aqui.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a queda, na entrada', () => {
  it('espera a obra chegar à tela, derruba as quatro letras e as põe de volta', async () => {
    await montarASecao();
    naTela(true, 'section');
    passar(2000);
    expect(caidas()).toBe('');

    naTela(true);
    passar(450 + 300 + 100);
    expect(caidas()).toBe('OSRI');

    passar(ATE_O_FIM);
    expect(caidas()).toBe('');
  });

  it('acontece uma vez: sair e voltar não derruba de novo', async () => {
    await montarASecao();
    naTela(true);
    passar(ATE_O_FIM);

    naTela(false);
    naTela(true);
    passar(1500);

    expect(caidas()).toBe('');
  });

  it('fora da tela, para onde está, e continua na volta', async () => {
    await montarASecao();
    naTela(true);
    passar(1000);
    naTela(false);
    const letra = document.querySelector<HTMLElement>('[data-conserta="lead"]');
    const onde = letra?.style.transform;
    expect(onde).not.toBe('');

    passar(ATE_O_FIM);
    expect(letra?.style.transform).toBe(onde);

    naTela(true);
    passar(ATE_O_FIM);
    expect(caidas()).toBe('');
  });

  it('o leitor de tela lê o título inteiro com as letras no chão', async () => {
    await montarASecao();
    naTela(true);
    passar(1000);

    expect(caidas()).not.toBe('');
    expect(screen.getByRole('heading', { level: 2, name: 'Quem constrói' })).toBeDefined();
  });

  it('com movimento reduzido, nada cai', async () => {
    await montarASecao({ menosMovimento: true });
    naTela(true);

    passar(ATE_O_FIM);

    expect(caidas()).toBe('');
  });
});

describe('"Derrubar letras"', () => {
  it.each([
    ['com um clique', () => userEvent.click(botao())],
    [
      'com o teclado',
      async () => {
        botao().focus();
        await userEvent.keyboard('{Enter}');
      },
    ],
  ])('%s, derruba as mesmas quatro, sem esperar', async (_como, apertar) => {
    await montarASecao();
    naTela(true);
    passar(ATE_O_FIM);

    await apertar();
    passar(400);
    expect(caidas()).toBe('OSRI');

    passar(ATE_O_FIM);
    expect(caidas()).toBe('');
  });

  it('no meio do conserto, só derruba a letra do bot que já terminou', async () => {
    await montarASecao();
    naTela(true);
    // O Lead já está no posto; a Revisão ainda trabalha.
    passar(450 + fimDoConserto(0) + 50);
    expect(caidas()).not.toContain('O');
    const daRevisao = document.querySelector<HTMLElement>('[data-conserta="revisao"]');
    const antes = daRevisao?.style.transform;

    await userEvent.click(botao());
    passar(16);

    expect(caidas()).toContain('O');
    expect(daRevisao?.style.transform).not.toBe(antes);
    passar(ATE_O_FIM);
    expect(caidas()).toBe('');
  });
});

describe('o clique no bot', () => {
  it('faz pular quem está no posto, e ele volta ao chão', async () => {
    await montarASecao();
    naTela(true);
    passar(ATE_O_FIM);

    await userEvent.click(bot('builder'));
    passar(200);
    expect(bot('builder').style.transform).not.toBe('');
    expect(bot('lead').style.transform).toBe('');

    passar(2000);
    expect(bot('builder').style.transform).toBe('');
  });

  it('é só enfeite: não tem foco nem papel de controle', async () => {
    await montarASecao();

    expect(screen.getAllByRole('button')).toEqual([botao()]);
    expect(bot('lead').tabIndex).toBe(-1);
  });
});
